import test from "node:test";
import assert from "node:assert/strict";
import { buildConfirmationRequest } from "../server/lib/confirmation-message.js";

test("initial confirmation explains approval and includes response actions", () => {
  const { message, keyboard } = buildConfirmationRequest({
    id: "booking-42", city: "Саранск", scheduled_at: "2027-01-15T10:00:00+03:00",
  }, "initial");
  assert.match(message, /Мастер одобрила/);
  assert.match(message, /Саранск/);
  assert.match(message, /если вы не подтвердите запись/);
  assert.equal(keyboard.inline_keyboard[0][0].callback_data, "confirm:initial:yes:booking-42");
  assert.equal(keyboard.inline_keyboard[0][1].callback_data, "confirm:initial:no:booking-42");
});

test("reminder stages use the correct lead time", () => {
  const request = { id: "7", city: "Москва", scheduled_at: null };
  assert.match(buildConfirmationRequest(request, "24h").message, /До записи: 24 часа/);
  assert.match(buildConfirmationRequest(request, "2h").message, /До записи: 2 часа/);
  assert.match(buildConfirmationRequest(request, "2h").message, /время уточняется/);
});
