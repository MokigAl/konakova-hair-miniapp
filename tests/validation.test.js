import test from "node:test";
import assert from "node:assert/strict";
import {
  escapeHtml,
  formatRequestNumber,
  isDateKey,
  isMonthKey,
  isSafePublicImage,
  isSafeRasterImage,
  moscowDate,
  splitTelegramText,
} from "../server/lib/validation.js";

test("request numbers are stable six-digit strings", () => {
  assert.equal(formatRequestNumber(42), "000042");
  assert.equal(formatRequestNumber("1234567"), "1234567");
});

test("date and month keys reject impossible calendar dates", () => {
  assert.equal(isDateKey("2027-02-28"), true);
  assert.equal(isDateKey("2027-02-29"), false);
  assert.equal(isDateKey("2028-02-29"), true);
  assert.equal(isDateKey("2027-13-01"), false);
  assert.equal(isDateKey("2027-1-01"), false);
  assert.equal(isDateKey(null), false);
  assert.equal(isMonthKey("2027-02-01"), true);
  assert.equal(isMonthKey("2027-02-02"), false);
  assert.equal(isMonthKey("2027-02-29"), false);
});

test("HTML escaping covers markup, quotes and ampersands", () => {
  assert.equal(escapeHtml(`<&>"'&`), "&lt;&amp;&gt;&quot;&#39;&amp;");
  assert.equal(escapeHtml(null), "");
});

test("raster image validation checks signatures, not MIME type alone", () => {
  const jpeg = { mimetype: "image/jpeg", buffer: Buffer.from([0xff, 0xd8, 0xff, ...Array(9).fill(0)]) };
  const png = { mimetype: "image/png", buffer: Buffer.from([137,80,78,71,13,10,26,10, ...Array(4).fill(0)]) };
  const webp = { mimetype: "image/webp", buffer: Buffer.from("RIFF0000WEBP") };
  assert.equal(isSafeRasterImage(jpeg), true);
  assert.equal(isSafeRasterImage(png), true);
  assert.equal(isSafeRasterImage(webp), true);
  assert.equal(isSafePublicImage(jpeg), true);
  assert.equal(isSafePublicImage({ ...jpeg, mimetype: "image/heic" }), false);
  assert.equal(isSafeRasterImage({ mimetype: "image/png", buffer: Buffer.from("not png data") }), false);
  assert.equal(isSafeRasterImage({ mimetype: "image/jpeg", buffer: Buffer.alloc(3) }), false);
  assert.equal(isSafeRasterImage(null), false);
});

test("HEIC and AVIF brands are checked against the declared type", () => {
  const makeFile = (mimetype, brand) => ({
    mimetype,
    buffer: Buffer.from([0,0,0,0, 0x66,0x74,0x79,0x70, ...Buffer.from(brand), 0,0,0,0]),
  });
  assert.equal(isSafeRasterImage(makeFile("image/heic", "heic")), true);
  assert.equal(isSafeRasterImage(makeFile("image/avif", "avif")), true);
  assert.equal(isSafeRasterImage(makeFile("image/avif", "heic")), false);
});

test("Moscow date formatting uses the Moscow calendar day", () => {
  assert.equal(moscowDate("2027-01-01T00:30:00.000Z"), "2027-01-01");
});

test("Telegram text splitting preserves all Unicode characters", () => {
  assert.deepEqual(splitTelegramText(""), [""]);
  assert.deepEqual(splitTelegramText("abcdef", 2), ["ab", "cd", "ef"]);
  assert.deepEqual(splitTelegramText("A😀Б", 2), ["A😀", "Б"]);
  assert.equal(splitTelegramText("x".repeat(10), 0).join(""), "x".repeat(10));
});
