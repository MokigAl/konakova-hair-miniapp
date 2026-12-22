import test from "node:test";
import assert from "node:assert/strict";
import { createSlidingWindowLimiter } from "../server/lib/rate-limit.js";

function invoke(middleware, id) {
  let nextCalled = false;
  let statusCode = 200;
  let payload;
  const response = {
    status(code) { statusCode = code; return this; },
    json(value) { payload = value; return this; },
  };
  middleware({ tgUser: { id }, ip: "127.0.0.1" }, response, () => { nextCalled = true; });
  return { nextCalled, statusCode, payload };
}

test("booking limiter allows three requests and blocks the fourth for the same identity", () => {
  const limit = createSlidingWindowLimiter();
  assert.equal(invoke(limit, 1001).nextCalled, true);
  assert.equal(invoke(limit, 1001).nextCalled, true);
  assert.equal(invoke(limit, 1001).nextCalled, true);
  const blocked = invoke(limit, 1001);
  assert.equal(blocked.nextCalled, false);
  assert.equal(blocked.statusCode, 429);
  assert.match(blocked.payload.error, /не более 3 заявок за 1 ч/);
});

test("booking limiter tracks Telegram identities independently", () => {
  const limit = createSlidingWindowLimiter();
  for (let index = 0; index < 3; index += 1) invoke(limit, 2001);
  assert.equal(invoke(limit, 2001).statusCode, 429);
  assert.equal(invoke(limit, 2002).nextCalled, true);
});

test("booking limiter supports configured thresholds and windows", () => {
  const limit = createSlidingWindowLimiter({ limit: 1, windowMs: 60_000 });
  assert.equal(invoke(limit, 3001).nextCalled, true);
  const blocked = invoke(limit, 3001);
  assert.equal(blocked.statusCode, 429);
  assert.match(blocked.payload.error, /не более 1 заявок за 1 мин\./);
});

test("booking limiter caps tracked identities without evicting active limits", () => {
  const limit = createSlidingWindowLimiter({ limit: 3, maxTracked: 1 });
  assert.equal(invoke(limit, 4001).nextCalled, true);
  const overflow = invoke(limit, 4002);
  assert.equal(overflow.nextCalled, false);
  assert.equal(overflow.statusCode, 503);
  assert.match(overflow.payload.error, /временно перегружен/);
  assert.equal(invoke(limit, 4001).nextCalled, true);
});
