import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import test from "node:test";

const workflow = JSON.parse(
  readFileSync(
    new URL("../n8n/workflows/01-signed-request-notifications.json", import.meta.url),
    "utf8",
  ),
);
const verifyCode: string = workflow.nodes.find(
  (node: { name: string }) => node.name === "Verify signature",
).parameters.jsCode;

const secret = "test-signing-secret";
const body = {
  requestId: "request_1",
  eventType: "borrow_request.created",
  status: "pending",
  recipientClerkId: "user_clerk_1",
  occurredAt: 1765400000000,
};
const canonical = `${body.eventType}.${body.requestId}.${body.status}.${body.occurredAt}`;
const goodSignature =
  "sha256=" + createHmac("sha256", secret).update(canonical).digest("hex");

function runNode(signature: string, envSecret = secret): boolean {
  const verify = new Function(
    "require",
    "Buffer",
    "$env",
    "$input",
    verifyCode,
  ) as (
    require: unknown,
    buffer: unknown,
    env: unknown,
    input: unknown,
  ) => Array<{ json: { valid: boolean } }>;
  const result = verify(
    createRequire(import.meta.url),
    Buffer,
    { LENDLOOP_WEBHOOK_SIGNING_SECRET: envSecret },
    {
      first: () => ({
        json: {
          headers: signature ? { "x-lendloop-signature": signature } : {},
          body,
        },
      }),
    },
  );
  return result[0].json.valid;
}

test("workflow accepts a correctly signed canonical payload", () => {
  assert.equal(runNode(goodSignature), true);
});

test("workflow rejects tampered signatures and missing secrets", () => {
  assert.equal(runNode("sha256=" + "0".repeat(64)), false);
  assert.equal(runNode(goodSignature.replace(/.$/, "0")), false);
  assert.equal(runNode(""), false);
  assert.equal(runNode(goodSignature, ""), false);
});
