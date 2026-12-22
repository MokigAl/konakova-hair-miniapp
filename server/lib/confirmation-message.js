export function buildConfirmationRequest(request, stage) {
  const when = request.scheduled_at
    ? new Date(request.scheduled_at).toLocaleString("ru-RU", {
        timeZone: "Europe/Moscow",
        dateStyle: "long",
        timeStyle: "short",
      })
    : "время уточняется";
  const cancellationNotice = "\n\nВажно: если вы не подтвердите запись, мастер может её отменить.";
  const message = stage === "initial"
    ? `Мастер одобрила вашу запись в KONAKOVA HAIR.\n${request.city || ""} · ${when} МСК.\n\nПожалуйста, подтвердите, что вы придёте.${cancellationNotice}`
    : `Подтвердите, пожалуйста, что вы придёте на запись в KONAKOVA HAIR.\nДо записи: ${stage === "24h" ? "24 часа" : "2 часа"}.\n${request.city || ""} · ${when} МСК.${cancellationNotice}`;
  return {
    message,
    keyboard: {
      inline_keyboard: [[
        { text: "Подтвердить", callback_data: `confirm:${stage}:yes:${request.id}` },
        { text: "Не подтверждаю", callback_data: `confirm:${stage}:no:${request.id}` },
      ]],
    },
  };
}
