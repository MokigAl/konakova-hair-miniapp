import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import {escapeHtml,formatRequestNumber,isDateKey,isMonthKey,isSafePublicImage,isSafeRasterImage,moscowDate,splitTelegramText} from "../server/lib/validation.js";
import {verifyTelegram} from "../server/lib/telegram-auth.js";

test("date validators reject impossible calendar dates and accept valid month starts", () => {
  assert.equal(isDateKey("2026-02-28"), true);
  assert.equal(isDateKey("2026-02-30"), false);
  assert.equal(isDateKey("2026-2-03"), false);
  assert.equal(isMonthKey("2026-12-01"), true);
  assert.equal(isMonthKey("2026-12-22"), false);
});

test("Moscow date conversion uses the requested timezone", () => {
  assert.equal(moscowDate("2026-12-21T22:30:00.000Z"), "2026-12-22");
});

test("request numbers are zero-padded and HTML text is escaped", () => {
  const html = ["<script a=", String.fromCharCode(34), "b", String.fromCharCode(34), ">&", String.fromCharCode(39)].join("");
  assert.equal(formatRequestNumber(42), "000042");
  assert.equal(escapeHtml(html), "&lt;script a=&quot;b&quot;&gt;&amp;&#39;");
});

test("image validation checks file signatures, not MIME labels alone", () => {
  const jpeg = Buffer.concat([Buffer.from([0xff,0xd8,0xff]), Buffer.alloc(12)]);
  const spoofed = Buffer.alloc(16, 0);
  assert.equal(isSafeRasterImage({mimetype:"image/jpeg",buffer:jpeg}), true);
  assert.equal(isSafeRasterImage({mimetype:"image/jpeg",buffer:spoofed}), false);
  assert.equal(isSafePublicImage({mimetype:"image/heic",buffer:jpeg}), false);
});

test("Telegram text chunking preserves Unicode and handles empty strings", () => {
  assert.deepEqual(splitTelegramText(""), [""]);
  assert.deepEqual(splitTelegramText("A😀BC", 2), ["A😀", "BC"]);
});

test("Telegram init data accepts a valid signed, recent user payload", () => {
  const token = "test-bot-token";
  const now = 1_800_000_000_000;
  const parameters = new URLSearchParams({auth_date:String(Math.floor(now / 1000)),user:JSON.stringify({id:12345,first_name:"Test"})});
  const data = [...parameters.entries()].sort(([a],[b])=>a.localeCompare(b)).map(([k,v])=>`${k}=${v}`).join("\n");
  const secret = crypto.createHmac("sha256","WebAppData").update(token).digest();
  parameters.set("hash",crypto.createHmac("sha256",secret).update(data).digest("hex"));
  assert.equal(verifyTelegram(parameters.toString(),token,now).id,12345);
});

test("Telegram init data rejects altered, expired and future signatures", () => {
  const token = "test-bot-token";
  const now = 1_800_000_000_000;
  const build = (authDate) => {
    const parameters = new URLSearchParams({auth_date:String(authDate),user:JSON.stringify({id:12345})});
    const data = [...parameters.entries()].sort(([a],[b])=>a.localeCompare(b)).map(([k,v])=>`${k}=${v}`).join("\n");
    const secret = crypto.createHmac("sha256","WebAppData").update(token).digest();
    parameters.set("hash",crypto.createHmac("sha256",secret).update(data).digest("hex"));
    return parameters;
  };
  const altered = build(Math.floor(now / 1000));
  altered.set("user",JSON.stringify({id:99999}));
  assert.equal(verifyTelegram(altered.toString(),token,now),null);
  assert.equal(verifyTelegram(build(Math.floor(now / 1000)-86401).toString(),token,now),null);
  assert.equal(verifyTelegram(build(Math.floor(now / 1000)+61).toString(),token,now),null);
});
