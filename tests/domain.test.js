import test from "node:test";
import assert from "node:assert/strict";
import { confirmationNames, dateKey, filterClientRequests, formatMoney, getClientRequestCounts, groupStories, moscowDateKey, statusNames } from "../src/lib/domain.js";

test("request status labels cover supported statuses", () => {
  assert.deepEqual(Object.keys(statusNames), ["new", "reviewing", "accepted", "rejected", "completed", "cancelled"]);
  assert.equal(statusNames.accepted, "ПРИНЯТА");
  assert.equal(confirmationNames.confirmed, "Подтверждена");
});

test("dateKey formats the local calendar date", () => {
  assert.equal(dateKey(new Date(2026, 11, 22, 12)), "2026-12-22");
});

test("moscowDateKey handles UTC midnight correctly", () => {
  assert.equal(moscowDateKey(new Date("2026-12-21T22:30:00.000Z")), "2026-12-22");
});

test("formatMoney uses Russian ruble formatting", () => {
  const value = formatMoney(12500);
  assert.match(value, /12/);
  assert.match(value, /500/);
  assert.match(value, /₽/);
});

test("groupStories keeps standalone stories and sorts folder contents", () => {
  const groups = groupStories([
    { id: 1, folder: "Работы", created_at: "2026-12-22T12:00:00Z" },
    { id: 2 },
    { id: 3, folder: "Работы", created_at: "2026-12-20T12:00:00Z" },
    { id: 4, folder: "Уход", created_at: "2026-12-21T12:00:00Z" },
  ]);
  assert.deepEqual(groups.map((group) => group.type), ["folder", "story", "folder"]);
  assert.deepEqual(groups[0].items.map((story) => story.id), [3, 1]);
  assert.equal(groups[1].story.id, 2);
  assert.equal(groups[2].name, "Уход");
});

test("groupStories handles an empty or missing collection", () => {
  assert.deepEqual(groupStories([]), []);
  assert.deepEqual(groupStories(), []);
});

test("client request filters separate active and historical statuses", () => {
  const requests = [
    { id: 1, status: "new", created_at: "2026-12-20T10:00:00Z" },
    { id: 2, status: "completed", created_at: "2026-12-21T10:00:00Z" },
    { id: 3, status: "accepted", created_at: "2026-12-22T10:00:00Z" },
    { id: 4, status: "cancelled", created_at: "2026-12-19T10:00:00Z" },
    { id: 5, status: "unknown", created_at: "2026-12-23T10:00:00Z" },
  ];
  assert.deepEqual(filterClientRequests(requests, "active").map((item) => item.id), [3, 1]);
  assert.deepEqual(filterClientRequests(requests, "history").map((item) => item.id), [2, 4]);
  assert.deepEqual(filterClientRequests(requests, "all").map((item) => item.id), [5, 3, 2, 1, 4]);
});

test("client request counters match their filter categories", () => {
  const counts = getClientRequestCounts([{status:"new"},{status:"accepted"},{status:"completed"},{status:"cancelled"},{status:"unknown"}]);
  assert.deepEqual(counts, {active:2,history:2,all:5});
});
