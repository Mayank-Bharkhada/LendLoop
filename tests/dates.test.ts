import assert from "node:assert/strict";
import test from "node:test";
import {
  isValidDate,
  rangesOverlap,
  todayISO,
} from "../convex/lib/dates.ts";

test("accepts real ISO dates and rejects malformed or impossible ones", () => {
  assert.equal(isValidDate("2026-12-10"), true);
  assert.equal(isValidDate("2026-02-29"), false);
  assert.equal(isValidDate("2026-13-01"), false);
  assert.equal(isValidDate("10/12/2026"), false);
});

test("date ranges overlap inclusively", () => {
  assert.equal(rangesOverlap("2026-12-10", "2026-12-12", "2026-12-12", "2026-12-14"), true);
  assert.equal(rangesOverlap("2026-12-10", "2026-12-11", "2026-12-12", "2026-12-14"), false);
});

test("today is UTC YYYY-MM-DD", () => {
  assert.match(todayISO(new Date("2026-12-10T23:59:00Z")), /^2026-12-10$/);
});
