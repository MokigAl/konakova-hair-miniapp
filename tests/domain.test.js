import test from "node:test";
import assert from "node:assert/strict";
import { confirmationNames, dateKey, formatMoney, groupStories, moscowDateKey, statusNames } from "../src/lib/domain.js";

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
