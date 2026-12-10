import { ConvexError, v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { userRole } from "./schema";
import { currentUser, requireAdmin } from "./lib/auth";

/** The signed-in user's own profile. No email is exposed to anonymous callers. */
export const current = query({
  args: {},
  handler: async (ctx) => {
    const user = await currentUser(ctx);
    if (!user) return null;
    return {
      _id: user._id,
      name: user.name ?? null,
      email: user.email ?? null,
      role: user.role,
    };
  },
});

/**
 * Create the local user record on first sign-in. The initial admin is chosen
 * by an explicit Clerk id in the deployment environment, never by email.
 */
export const ensure = mutation({
  args: {
    name: v.optional(v.string()),
    email: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) {
      throw new ConvexError("Sign in required.");
    }
    const existing = await ctx.db
      .query("users")
      .withIndex("by_clerkId", (q) => q.eq("clerkId", identity.subject))
      .unique();
    if (existing) return existing._id;

    const initialAdmin = process.env.LENDLOOP_INITIAL_ADMIN_CLERK_ID;
    const role = initialAdmin && identity.subject === initialAdmin ? "admin" : "user";

    return ctx.db.insert("users", {
      clerkId: identity.subject,
      name: args.name ?? identity.name ?? undefined,
      email: args.email ?? identity.email ?? undefined,
      role,
      createdAt: Date.now(),
    });
  },
});

/** Admin-only role change. Server-side RBAC; the UI is not trusted. */
export const setRole = mutation({
  args: { userId: v.id("users"), role: userRole },
  handler: async (ctx, args) => {
    const admin = await requireAdmin(ctx);
    if (admin._id === args.userId && args.role !== "admin") {
      throw new ConvexError("An admin cannot demote themselves.");
    }
    await ctx.db.patch(args.userId, { role: args.role });
  },
});

/** Admin-only listing of local profiles. */
export const list = query({
  args: {},
  handler: async (ctx) => {
    await requireAdmin(ctx);
    return ctx.db.query("users").collect();
  },
});
