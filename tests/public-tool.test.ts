import assert from "node:assert/strict";
import test from "node:test";
import type { Doc } from "../convex/_generated/dataModel";
import { toPublicTool } from "../convex/lib/public-tool.ts";

test("public tool projection contains only id, name and category", () => {
  const tool: Doc<"tools"> = {
    _id: "tool_123" as Doc<"tools">["_id"],
    _creationTime: 1,
    name: "Cordless drill",
    category: "tools",
    description: "Owner note: flat 4, gate code 1234",
    ownerId: "user_999" as Doc<"tools">["ownerId"],
    createdAt: 1,
  };

  const result = toPublicTool(tool);

  assert.deepEqual(Object.keys(result).sort(), ["_id", "category", "name"]);
  const serialised = JSON.stringify(result);
  assert.ok(!serialised.includes("user_999"));
  assert.ok(!serialised.includes("gate code"));
});
