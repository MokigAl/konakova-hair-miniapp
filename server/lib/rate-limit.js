function formatWindow(windowMs) {
  const minutes = Math.max(1, Math.ceil(windowMs / 60_000));
  if (minutes < 60) return `${minutes} мин.`;
  const hours = Math.ceil(minutes / 60);
  return `${hours} ч.`;
}

export function createSlidingWindowLimiter({ limit = 3, windowMs = 60 * 60 * 1000, maxTracked = 10000 } = {}) {
  const windows = new Map();

  return function slidingWindowLimit(req, res, next) {
    const id = String(req.tgUser?.id || req.ip || "unknown");
    const now = Date.now();
    const previous = windows.get(id) || [];

    if (!windows.has(id) && windows.size >= maxTracked) {
      for (const [key, timestamps] of windows) {
        if (!timestamps.some((timestamp) => now - timestamp < windowMs)) windows.delete(key);
        if (windows.size < maxTracked) break;
      }
      if (windows.size >= maxTracked) {
        return res.status(503).json({ error: "Сервис временно перегружен. Попробуй позже." });
      }
    }
    const recent = previous.filter((timestamp) => now - timestamp < windowMs);

    if (recent.length >= limit) {
      windows.set(id, recent);
      return res.status(429).json({ error: `Можно отправить не более ${limit} заявок за ${formatWindow(windowMs)} Попробуй позже.` });
    }

    recent.push(now);
    windows.set(id, recent);

    return next();
  };
}
