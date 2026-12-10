import { ConvexError, v } from "convex/values";
import { query } from "./_generated/server";
import { isValidDate, rangesOverlap } from "./lib/dates";

/**
 * Public availability search. Like the catalogue, this projects only the
 * tool name and category — never owner details.
 */
export const listAvailable = query({
  args: {
    startDate: v.optional(v.string()),
    endDate: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    if (Boolean(args.startDate) !== Boolean(args.endDate)) {
      throw new ConvexError("Provide both start and end date, or neither.");
    }
    if (
      args.startDate &&
      args.endDate &&
      (!isValidDate(args.startDate) || !isValidDate(args.endDate))
    ) {
      throw new ConvexError("Dates must be valid YYYY-MM-DD values.");
    }
    if (args.startDate && args.endDate && args.startDate > args.endDate) {
      throw new ConvexError("Start date must not be after end date.");
    }

    const listings = await ctx.db
      .query("listings")
      .withIndex("by_status", (q) => q.eq("status", "available"))
      .collect();
    const approved = await ctx.db
      .query("borrowRequests")
      .withIndex("by_status", (q) => q.eq("status", "approved"))
      .collect();

    const results = [];
    for (const listing of listings) {
      const conflicting = approved.some(
        (request) =>
          request.listingId === listing._id &&
          args.startDate &&
          args.endDate &&
          rangesOverlap(
            args.startDate,
            args.endDate,
            request.startDate,
            request.endDate,
          ),
      );
      if (conflicting) continue;

      const tool = await ctx.db.get(listing.toolId);
      if (!tool) continue;
      results.push({
        _id: listing._id,
        name: tool.name,
        category: tool.category,
      });
    }
    return results;
  },
});
