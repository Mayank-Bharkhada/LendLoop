import { ConvexError, v } from "convex/values";
import { internal } from "./_generated/api";
import { shouldRecordReminder } from "./lib/idempotency";
import {
  internalAction,
  internalMutation,
} from "./_generated/server";

/**
 * Claim an event key before doing any external work. If two function runs
 * race, only the first one sends the webhook.
 */
export const claimDelivery = internalMutation({
  args: {
    eventKey: v.string(),
    requestId: v.id("borrowRequests"),
    eventType: v.string(),
  },
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query("eventDeliveries")
      .withIndex("by_eventKey", (q) => q.eq("eventKey", args.eventKey))
      .unique();
    if (existing) return false;
    await ctx.db.insert("eventDeliveries", {
      eventKey: args.eventKey,
      requestId: args.requestId,
      eventType: args.eventType,
      status: "pending",
      createdAt: Date.now(),
    });
    return true;
  },
});

export const markDelivery = internalMutation({
  args: {
    eventKey: v.string(),
    status: v.union(v.literal("sent"), v.literal("failed")),
  },
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query("eventDeliveries")
      .withIndex("by_eventKey", (q) => q.eq("eventKey", args.eventKey))
      .unique();
    if (existing) {
      await ctx.db.patch(existing._id, { status: args.status });
    }
  },
});

/**
 * Send a signed event to n8n. The signature covers a canonical string rather
 * than raw bytes, so proxies that re-serialise JSON cannot break verification.
 */
export const sendRequestEvent = internalAction({
  args: {
    requestId: v.id("borrowRequests"),
    eventType: v.string(),
    status: v.string(),
    recipientClerkId: v.string(),
    occurredAt: v.number(),
  },
  handler: async (ctx, args) => {
    const eventKey = `${args.eventType}:${args.requestId}`;
    const claimed = await ctx.runMutation(
      internal.notifications.claimDelivery,
      {
        eventKey,
        requestId: args.requestId,
        eventType: args.eventType,
      },
    );
    if (!claimed) return;

    const secret = process.env.LENDLOOP_WEBHOOK_SIGNING_SECRET;
    const url = process.env.LENDLOOP_WEBHOOK_URL;
    if (!secret || !url) {
      await ctx.runMutation(internal.notifications.markDelivery, {
        eventKey,
        status: "failed",
      });
      throw new ConvexError("Webhook secret or URL is not configured.");
    }

    const body = JSON.stringify({
      requestId: args.requestId,
      eventType: args.eventType,
      status: args.status,
      recipientClerkId: args.recipientClerkId,
      occurredAt: args.occurredAt,
    });
    const canonical = `${args.eventType}.${args.requestId}.${args.status}.${args.occurredAt}`;
    const key = await crypto.subtle.importKey(
      "raw",
      new TextEncoder().encode(secret),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign"],
    );
    const signature = await crypto.subtle.sign(
      "HMAC",
      key,
      new TextEncoder().encode(canonical),
    );
    const signatureHex = Array.from(new Uint8Array(signature))
      .map((byte) => byte.toString(16).padStart(2, "0"))
      .join("");

    try {
      const response = await fetch(url, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-lendloop-signature": `sha256=${signatureHex}`,
          "x-lendloop-event": args.eventType,
        },
        body,
      });
      if (!response.ok) {
        throw new Error(`Webhook responded ${response.status}`);
      }
      await ctx.runMutation(internal.notifications.markDelivery, {
        eventKey,
        status: "sent",
      });
    } catch (error) {
      await ctx.runMutation(internal.notifications.markDelivery, {
        eventKey,
        status: "failed",
      });
      throw error;
    }
  },
});


/** Idempotent reminder ledger: one write-back per request per UTC day. */
export const recordReminder = internalMutation({
  args: {
    requestId: v.id("borrowRequests"),
    reminderKey: v.string(),
  },
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query("eventDeliveries")
      .withIndex("by_eventKey", (q) => q.eq("eventKey", args.reminderKey))
      .unique();
    if (!shouldRecordReminder(existing)) return { recorded: false };
    await ctx.db.insert("eventDeliveries", {
      eventKey: args.reminderKey,
      requestId: args.requestId,
      eventType: "overdue_reminder",
      status: "sent",
      createdAt: Date.now(),
    });
    return { recorded: true };
  },
});
