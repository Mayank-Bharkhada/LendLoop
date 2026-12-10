import { httpRouter } from "convex/server";
import { internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { httpAction } from "./_generated/server";

const http = httpRouter();

function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let difference = 0;
  for (let index = 0; index < a.length; index += 1) {
    difference |= a.charCodeAt(index) ^ b.charCodeAt(index);
  }
  return difference === 0;
}

function isAuthorised(request: Request): boolean {
  const expected = process.env.N8N_CONVEX_API_KEY;
  const provided = request.headers
    .get("authorization")
    ?.replace(/^Bearer\s+/i, "");
  return Boolean(expected && provided && constantTimeEqual(provided, expected));
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

http.route({
  path: "/n8n/overdue",
  method: "GET",
  handler: httpAction(async (ctx, request) => {
    if (!isAuthorised(request)) return json({ error: "Unauthorized" }, 401);
    const overdue = await ctx.runQuery(internal.borrowRequests.listOverdue);
    return json({ overdue });
  }),
});

http.route({
  path: "/n8n/overdue-writeback",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    if (!isAuthorised(request)) return json({ error: "Unauthorized" }, 401);
    let payload: { requestId?: string; reminderKey?: string };
    try {
      payload = await request.json();
    } catch {
      return json({ error: "Invalid JSON" }, 400);
    }
    const { requestId, reminderKey } = payload;
    if (
      !requestId ||
      !reminderKey ||
      typeof requestId !== "string" ||
      typeof reminderKey !== "string"
    ) {
      return json({ error: "requestId and reminderKey are required" }, 400);
    }
    const result = await ctx.runMutation(internal.notifications.recordReminder, {
      requestId: requestId as Id<"borrowRequests">,
      reminderKey,
    });
    return json(result);
  }),
});

export default http;
