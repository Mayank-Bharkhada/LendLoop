import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export const userRole = v.union(v.literal("admin"), v.literal("user"));
export const listingStatus = v.union(
  v.literal("available"),
  v.literal("borrowed"),
  v.literal("unavailable"),
);
export const requestStatus = v.union(
  v.literal("pending"),
  v.literal("approved"),
  v.literal("declined"),
  v.literal("returned"),
);

export default defineSchema({
  // Role is keyed by Clerk user id and is only trusted on the server.
  users: defineTable({
    clerkId: v.string(),
    name: v.optional(v.string()),
    email: v.optional(v.string()),
    role: userRole,
    createdAt: v.number(),
  }).index("by_clerkId", ["clerkId"]),

  // A tool catalogue entry. ownerId is intentionally never returned by the
  // anonymous public query (see tools.ts).
  tools: defineTable({
    name: v.string(),
    category: v.string(),
    description: v.optional(v.string()),
    ownerId: v.id("users"),
    createdAt: v.number(),
  })
    .index("by_category", ["category"])
    .index("by_owner", ["ownerId"]),

  listings: defineTable({
    toolId: v.id("tools"),
    ownerId: v.id("users"),
    status: listingStatus,
    createdAt: v.number(),
  })
    .index("by_owner", ["ownerId"])
    .index("by_tool", ["toolId"])
    .index("by_status", ["status"]),

  borrowRequests: defineTable({
    listingId: v.id("listings"),
    toolId: v.id("tools"),
    ownerId: v.id("users"),
    borrowerId: v.id("users"),
    startDate: v.string(), // YYYY-MM-DD, inclusive
    endDate: v.string(), // YYYY-MM-DD, inclusive
    status: requestStatus,
    createdAt: v.number(),
    updatedAt: v.number(),
    decidedAt: v.optional(v.number()),
    returnedAt: v.optional(v.number()),
  })
    .index("by_borrower", ["borrowerId"])
    .index("by_owner", ["ownerId"])
    .index("by_listing", ["listingId"])
    .index("by_status", ["status"])
    .index("by_status_and_endDate", ["status", "endDate"]),

  // Idempotency ledger for n8n write-backs and webhook deliveries.
  eventDeliveries: defineTable({
    eventKey: v.string(),
    requestId: v.optional(v.id("borrowRequests")),
    eventType: v.string(),
    status: v.union(
      v.literal("pending"),
      v.literal("sent"),
      v.literal("failed"),
      v.literal("skipped"),
    ),
    createdAt: v.number(),
  }).index("by_eventKey", ["eventKey"]),
});
