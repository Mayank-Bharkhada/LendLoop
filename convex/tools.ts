import { ConvexError, v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { toPublicTool } from "./lib/public-tool";
import { requireUser } from "./lib/auth";

/**
 * Public, read-only catalogue.
 *
 * The projection is explicit: ownerId, description and any user data never
 * leave the server on this path. Do not add fields here without a deliberate
 * privacy review.
 */
export const publicList = query({
  args: { category: v.optional(v.string()) },
  handler: async (ctx, args) => {
    const tools = args.category
      ? await ctx.db
          .query("tools")
          .withIndex("by_category", (q) => q.eq("category", args.category!))
          .collect()
      : await ctx.db.query("tools").order("desc").collect();

    return tools.map(toPublicTool);
  },
});

/** Create a tool and its first available listing atomically. */
export const createListing = mutation({
  args: {
    name: v.string(),
    category: v.string(),
    description: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const name = args.name.trim();
    const category = args.category.trim();
    if (!name || !category) {
      throw new ConvexError("Name and category are required.");
    }
    const createdAt = Date.now();
    const toolId = await ctx.db.insert("tools", {
      name,
      category,
      description: args.description?.trim() || undefined,
      ownerId: user._id,
      createdAt,
    });
    const listingId = await ctx.db.insert("listings", {
      toolId,
      ownerId: user._id,
      status: "available",
      createdAt,
    });
    return { toolId, listingId };
  },
});

/** The signed-in user's own tools and listing status. */
export const listMine = query({
  args: {},
  handler: async (ctx) => {
    const user = await requireUser(ctx);
    const tools = await ctx.db
      .query("tools")
      .withIndex("by_owner", (q) => q.eq("ownerId", user._id))
      .order("desc")
      .collect();
    return Promise.all(
      tools.map(async (tool) => {
        const listing = await ctx.db
          .query("listings")
          .withIndex("by_tool", (q) => q.eq("toolId", tool._id))
          .first();
        return {
          _id: tool._id,
          name: tool.name,
          category: tool.category,
          description: tool.description ?? null,
          listingId: listing?._id ?? null,
          status: listing?.status ?? null,
        };
      }),
    );
  },
});
