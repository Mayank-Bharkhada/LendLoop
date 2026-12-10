import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  reminderKey,
  shouldRecordReminder,
} from "../convex/lib/idempotency.ts";

type WorkflowNode = {
  id?: string;
  name: string;
  type: string;
  parameters: { jsCode?: string };
  retryOnFail?: boolean;
  maxTries?: number;
  waitBetweenTries?: number;
};

type Workflow = {
  id?: string;
  nodes: WorkflowNode[];
  settings: { errorWorkflow?: string };
};

function loadWorkflow(name: string): Workflow {
  return JSON.parse(
    readFileSync(new URL(`../n8n/workflows/${name}`, import.meta.url), "utf8"),
  ) as Workflow;
}

const workflow = loadWorkflow("02-daily-overdue-reminders.json");
const errorWorkflow = loadWorkflow("99-error-handler.json");
const buildCode: string = workflow.nodes.find(
  (node) => node.name === "Build reminders",
)!.parameters.jsCode!;

const overdue = [
  {
    requestId: "request_1",
    toolName: "Drill",
    endDate: "2026-12-08",
    borrowerClerkId: "user_clerk_1",
  },
  {
    requestId: "request_2",
    toolName: "Ladder",
    endDate: "2026-12-07",
    borrowerClerkId: "user_clerk_2",
  },
];

function buildReminders() {
  const run = new Function("$input", buildCode) as (input: unknown) => Array<{
    json: { requestId: string; reminderKey: string };
  }>;
  return run({ all: () => [{ json: { overdue } }] });
}

test("reminder items use one stable key per request per UTC day", () => {
  const reminders = buildReminders();
  assert.equal(reminders.length, 2);
  const date = new Date().toISOString().slice(0, 10);
  assert.equal(reminders[0].json.reminderKey, reminderKey("request_1", date));
  assert.equal(reminders[1].json.reminderKey, reminderKey("request_2", date));
});

test("a repeated run produces no second ledger record", () => {
  const key = reminderKey("request_1", "2026-12-10");
  assert.equal(shouldRecordReminder(null), true);
  assert.equal(shouldRecordReminder({ status: "sent" }), false);
  assert.equal(key, "overdue:request_1:2026-12-10");
});

test("both HTTP nodes retry and the error workflow is linked", () => {
  const httpNodes = workflow.nodes.filter(
    (node) => node.type === "n8n-nodes-base.httpRequest",
  );
  assert.equal(httpNodes.length, 2);
  for (const node of httpNodes) {
    assert.equal(node.retryOnFail, true);
    assert.equal(node.maxTries, 3);
    assert.equal(node.waitBetweenTries, 5000);
  }
  assert.equal(workflow.settings.errorWorkflow, errorWorkflow.id);
});
