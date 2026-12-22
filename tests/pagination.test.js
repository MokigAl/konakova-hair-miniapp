import test from "node:test";
import assert from "node:assert/strict";
import { fetchAllRows } from "../server/lib/pagination.js";

test("fetchAllRows combines pages and stops at the first short page", async () => {
  const ranges = [];
  const pages = [[{ id: 1 }, { id: 2 }], [{ id: 3 }]];
  const result = await fetchAllRows(() => ({
    range(from, to) {
      ranges.push([from, to]);
      return Promise.resolve({ data: pages[ranges.length - 1], error: null });
    },
  }), 2, 10);
  assert.deepEqual(result, { data: [{ id: 1 }, { id: 2 }, { id: 3 }], error: null });
  assert.deepEqual(ranges, [[0, 1], [2, 3]]);
});

test("fetchAllRows returns database errors without partial data", async () => {
  const error = { message: "database unavailable" };
  const result = await fetchAllRows(() => ({ range: async () => ({ data: null, error }) }));
  assert.equal(result.data, null);
  assert.equal(result.error, error);
});

test("fetchAllRows stops safely when the maximum row count is reached", async () => {
  const result = await fetchAllRows(() => ({
    range: async () => ({ data: [{ id: 1 }, { id: 2 }], error: null }),
  }), 2, 4);
  assert.equal(result.data, null);
  assert.match(result.error.message, /безопасный лимит/);
});
