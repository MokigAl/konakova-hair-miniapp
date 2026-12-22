export function formatRequestNumber(id) {
  return String(id).padStart(6, "0");
}

export function isSafeRasterImage(file) {
  const buffer = file?.buffer;
  if (!buffer || buffer.length < 12) return false;
  if (file.mimetype === "image/jpeg") return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  if (file.mimetype === "image/png") return buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  if (file.mimetype === "image/webp") return buffer.toString("ascii", 0, 4) === "RIFF" && buffer.toString("ascii", 8, 12) === "WEBP";
  if (["image/heic", "image/heif", "image/avif"].includes(file.mimetype)) {
    const brand = buffer.toString("ascii", 8, 12);
    if (buffer.toString("ascii", 4, 8) !== "ftyp") return false;
    if (file.mimetype === "image/avif") return ["avif", "avis"].includes(brand);
    return ["heic", "heix", "hevc", "hevx", "heim", "heis", "hevm", "hevs", "mif1", "msf1"].includes(brand);
  }
  return false;
}

export function isSafePublicImage(file) {
  return ["image/jpeg", "image/png", "image/webp", "image/avif"].includes(file?.mimetype) && isSafeRasterImage(file);
}

export function escapeHtml(value = "") {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll(String.fromCharCode(34), "&quot;")
    .replaceAll(String.fromCharCode(39), "&#39;");
}

export function moscowDate(date) {
  return new Intl.DateTimeFormat("en-CA", {timeZone:"Europe/Moscow",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date(date));
}

export function isDateKey(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + "T00:00:00.000Z");
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function isMonthKey(value) {
  return typeof value === "string" && /^\d{4}-\d{2}-01$/.test(value) && isDateKey(value);
}

export function splitTelegramText(value, maxLength = 3500) {
  const characters = Array.from(String(value || ""));
  const chunkSize = Math.max(1, Math.floor(Number(maxLength) || 3500));
  const chunks = [];
  for (let index = 0; index < characters.length; index += chunkSize) {
    chunks.push(characters.slice(index, index + chunkSize).join(""));
  }
  return chunks.length ? chunks : [""];
}
