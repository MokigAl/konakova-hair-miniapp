import test from "node:test";
import assert from "node:assert/strict";
import {
  buildEditableRequestPatch,
  hasOversizedEditableRequestField,
  hasRequiredEditableRequestFields,
} from "../server/lib/request-patch.js";

test("editable request patch maps client fields to database columns", () => {
  assert.deepEqual(buildEditableRequestPatch({
    name: "  Матвей  ",
    phone: " +7 900 000-00-00 ",
    history: "  Окрашивание год назад ",
    desired: "Холодный оттенок",
    city: "Саранск",
    preferredDate: "2027-01-15",
    service: "Окрашивание",
    unknown: "ignored",
  }), {
    city: "Саранск",
    preferred_date: "2027-01-15",
    name: "Матвей",
    phone: "+7 900 000-00-00",
    history: "Окрашивание год назад",
    desired_result: "Холодный оттенок",
  });
});

test("telegram username is normalized and bounded", () => {
  const patch = buildEditableRequestPatch({ telegramUsername: " @hello-world! " + "x".repeat(40) });
  assert.equal(patch.telegram_username, "helloworld" + "x".repeat(22));
  assert.equal(patch.telegram_username.length, 32);
});

test("unsupported city and malformed date are not added to the patch", () => {
  assert.deepEqual(buildEditableRequestPatch({ city: "Казань", preferredDate: "2027-02-31" }), {});
});

test("required fields are checked after patch normalization", () => {
  assert.equal(hasRequiredEditableRequestFields({ name: "A", phone: "1", history: "H", desired_result: "D" }), true);
  assert.equal(hasRequiredEditableRequestFields({ name: "A", phone: "1", history: "H" }), false);
  assert.equal(hasRequiredEditableRequestFields(buildEditableRequestPatch({ name: " ", phone: "1", history: "H", desired: "D" })), false);
});

test("oversized editable values are rejected without throwing on non-string values", () => {
  assert.equal(hasOversizedEditableRequestField({ comment: "x".repeat(5001) }), true);
  assert.equal(hasOversizedEditableRequestField({ comment: "x".repeat(5000), ignored: null }), false);
  assert.equal(hasOversizedEditableRequestField(null), false);
});
