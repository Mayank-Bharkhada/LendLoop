import { ConvexError, v } from "convex/values";
import { internal } from "./_generated/api";
import type { Doc, Id } from "./_generated/dataModel";
import {
  internalQuery,
  mutation,
  query,
  type MutationCtx,
  type QueryCtx,
} from "./_generated/server";
import { requireUser } from "./lib/auth";
import { isValidDate, rangesOverlap, todayISO } from "./lib/dates";

async function clerkIdFor(ctx: QueryCtx | MutationCtx, userId: Id<"users">) {
  const user = await ctx.db.get(userId);
  return user?.clerkId;
}

async function notify(
  ctx: MutationCtx,
  args: {
    requestId: Id<"borrowRequests">;
    eventType: string;
    status: string;
    recipientClerkId: string;
    occurredAt: number;
  },
) {
  await ctx.scheduler.runAfter(0, internal.notifications.sendRequestEvent, args);
}

function validateRange(startDate: string, endDate: string) {
  if (!isValidDate(startDate) || !isValidDate(endDate)) {
    throw new ConvexError("Dates must be valid YYYY-MM-DD values.");
  }
  if (startDate > endDate) {
    throw new ConvexError("Start date must not be after end date.");
  }
}

export const create = mutation({
  args: {
    listingId: v.id("listings"),
    startDate: v.string(),
    endDate: v.string(),
  },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    validateRange(args.startDate, args.endDate);

    const listing = await ctx.db.get(args.listingId);
    if (!listing) throw new ConvexError("Listing not found.");
    if (listing.ownerId === user._id) {
      throw new ConvexError("You cannot borrow your own tool.");
    }
    if (listing.status !== "available") {
      throw new ConvexError("This listing is not available.");
    }

    const existing = await ctx.db
      .query("borrowRequests")
      .withIndex("by_listing", (q) => q.eq("listingId", args.listingId))
      .collect();
    const clashes = existing.some(
      (request) =>
        (request.status === "pending" || request.status === "approved") &&
        rangesOverlap(
          args.startDate,
          args.endDate,
          request.startDate,
          request.endDate,
        ),
    );
    if (clashes) {
      throw new ConvexError("This tool is already requested for those dates.");
    }

    const now = Date.now();
    const requestId = await ctx.db.insert("borrowRequests", {
      listingId: args.listingId,
      toolId: listing.toolId,
      ownerId: listing.ownerId,
      borrowerId: user._id,
      startDate: args.startDate,
      endDate: args.endDate,
      status: "pending",
      createdAt: now,
      updatedAt: now,
    });
    const recipient = await clerkIdFor(ctx, listing.ownerId);
    if (recipient) {
      await notify(ctx, {
        requestId,
        eventType: "borrow_request.created",
        status: "pending",
        recipientClerkId: recipient,
        occurredAt: now,
      });
    }
    return requestId;
  },
});

async function decide(
  ctx: MutationCtx,
  requestId: Id<"borrowRequests">,
  decision: "approved" | "declined",
) {
  const user = await requireUser(ctx);
  const request = await ctx.db.get(requestId);
  if (!request) throw new ConvexError("Request not found.");
  if (request.ownerId !== user._id && user.role !== "admin") {
    throw new ConvexError("Only the owner or an admin can decide this request.");
  }
  if (request.status !== "pending") {
    throw new ConvexError("Only a pending request can be decided.");
  }

  const now = Date.now();
  await ctx.db.patch(requestId, {
    status: decision,
    decidedAt: now,
    updatedAt: now,
  });
  if (decision === "approved") {
    await ctx.db.patch(request.listingId, { status: "borrowed" });
  }
  const recipient = await clerkIdFor(ctx, request.borrowerId);
  if (recipient) {
    await notify(ctx, {
      requestId,
      eventType: `borrow_request.${decision}`,
      status: decision,
      recipientClerkId: recipient,
      occurredAt: now,
    });
  }
  return requestId;
}

export const approve = mutation({
  args: { requestId: v.id("borrowRequests") },
  handler: async (ctx, args) => decide(ctx, args.requestId, "approved"),
});

export const decline = mutation({
  args: { requestId: v.id("borrowRequests") },
  handler: async (ctx, args) => decide(ctx, args.requestId, "declined"),
});

export const markReturned = mutation({
  args: { requestId: v.id("borrowRequests") },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const request = await ctx.db.get(args.requestId);
    if (!request) throw new ConvexError("Request not found.");
    if (request.ownerId !== user._id && user.role !== "admin") {
      throw new ConvexError("Only the owner or an admin can mark a return.");
    }
    if (request.status !== "approved") {
      throw new ConvexError("Only an approved request can be returned.");
    }
    const now = Date.now();
    await ctx.db.patch(args.requestId, {
      status: "returned",
      returnedAt: now,
      updatedAt: now,
    });
    await ctx.db.patch(request.listingId, { status: "available" });
    const recipient = await clerkIdFor(ctx, request.borrowerId);
    if (recipient) {
      await notify(ctx, {
        requestId: args.requestId,
        eventType: "borrow_request.returned",
        status: "returned",
        recipientClerkId: recipient,
        occurredAt: now,
      });
    }
    return args.requestId;
  },
});

async function decorate(
  ctx: QueryCtx,
  request: Doc<"borrowRequests">,
  viewerId: Id<"users">,
) {
  const tool = await ctx.db.get(request.toolId);
  const counterpartId =
    request.borrowerId === viewerId ? request.ownerId : request.borrowerId;
  const counterpart = await ctx.db.get(counterpartId);
  return {
    _id: request._id,
    listingId: request.listingId,
    toolName: tool?.name ?? "Unknown tool",
    startDate: request.startDate,
    endDate: request.endDate,
    status: request.status,
    counterpartName: counterpart?.name ?? "Unknown member",
  };
}

export const listMine = query({
  args: {},
  handler: async (ctx) => {
    const user = await requireUser(ctx);
    const requests = await ctx.db
      .query("borrowRequests")
      .withIndex("by_borrower", (q) => q.eq("borrowerId", user._id))
      .order("desc")
      .collect();
    return Promise.all(requests.map((r) => decorate(ctx, r, user._id)));
  },
});

export const listIncoming = query({
  args: {},
  handler: async (ctx) => {
    const user = await requireUser(ctx);
    const requests = await ctx.db
      .query("borrowRequests")
      .withIndex("by_owner", (q) => q.eq("ownerId", user._id))
      .order("desc")
      .collect();
    return Promise.all(requests.map((r) => decorate(ctx, r, user._id)));
  },
});

/** Internal only: the daily n8n workflow reaches this through an authenticated HTTP action. */
export const listOverdue = internalQuery({
  args: {},
  handler: async (ctx) => {
    const requests = await ctx.db
      .query("borrowRequests")
      .withIndex("by_status", (q) => q.eq("status", "approved"))
      .filter((q) => q.lt(q.field("endDate"), todayISO()))
      .collect();
    return Promise.all(
      requests.map(async (request) => {
        const borrower = await ctx.db.get(request.borrowerId);
        const tool = await ctx.db.get(request.toolId);
        return {
          requestId: request._id,
          toolName: tool?.name ?? "Unknown tool",
          endDate: request.endDate,
          borrowerClerkId: borrower?.clerkId ?? "",
        };
      }),
    );
  },
});
