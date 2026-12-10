import assert from "node:assert/strict";
import test from "node:test";
import { currentUser, requireAdmin, requireUser } from "../convex/lib/auth.ts";
import type { Doc } from "../convex/_generated/dataModel";
import type { QueryCtx } from "../convex/_generated/server";

type EqQuery = { eq: (field: string, value: string) => { value: string } };

function makeUser(role: "admin" | "user"): Doc<"users"> {
  return {
    _id: "user_1" as Doc<"users">["_id"],
    _creationTime: 1,
    clerkId: "user_clerk_1",
    role,
    name: "Test Member",
    createdAt: 1,
  };
}

function ctxFor(user: Doc<"users"> | null): QueryCtx {
  return {
    auth: { getUserIdentity: async () => (user ? { subject: user.clerkId } : null) },
    db: {
      query: () => ({
        withIndex: (_name: string, fn: (q: EqQuery) => { value: string }) => {
          const predicate = fn({ eq: (_field, value) => ({ value }) });
          return {
            unique: async () =>
              predicate.value === user?.clerkId ? user : null,
          };
        },
      }),
    },
  } as unknown as QueryCtx;
}

test("anonymous callers have no local user", async () => {
  const ctx = ctxFor(null);
  assert.equal(await currentUser(ctx), null);
  await assert.rejects(() => requireUser(ctx), /Sign in required/);
});

test("ordinary users cannot pass the admin check", async () => {
  const ctx = ctxFor(makeUser("user"));
  assert.equal((await requireUser(ctx)).role, "user");
  await assert.rejects(() => requireAdmin(ctx), /Admin access required/);
});

test("admins pass both server-side checks", async () => {
  const ctx = ctxFor(makeUser("admin"));
  assert.equal((await requireUser(ctx)).role, "admin");
  assert.equal((await requireAdmin(ctx)).role, "admin");
});
