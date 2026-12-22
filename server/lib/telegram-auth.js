import crypto from "node:crypto";

export function verifyTelegram(raw, botToken, now = Date.now()) {
  if (!raw || !botToken) return null;
  const parameters = new URLSearchParams(raw);
  const receivedHash = parameters.get("hash");
  if (!receivedHash) return null;
  parameters.delete("hash");
  const dataCheckString = [...parameters.entries()]
    .sort(([first], [second]) => first.localeCompare(second))
    .map(([key, value]) => `${key}=${value}`)
    .join("\n");
  const secretKey = crypto.createHmac("sha256", "WebAppData").update(botToken).digest();
  const calculatedHash = crypto.createHmac("sha256", secretKey).update(dataCheckString).digest("hex");
  if (!/^[a-f0-9]{64}$/i.test(receivedHash)) return null;
  if (!crypto.timingSafeEqual(Buffer.from(calculatedHash, "hex"), Buffer.from(receivedHash, "hex"))) return null;
  const authDate = Number(parameters.get("auth_date"));
  const nowSeconds = now / 1000;
  if (!Number.isFinite(authDate) || authDate <= 0 || authDate > nowSeconds + 60 || nowSeconds - authDate > 86400) return null;
  try { return JSON.parse(parameters.get("user") || "{}"); } catch { return null; }
}
