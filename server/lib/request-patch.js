const EDITABLE_FIELDS = {
  name: "name",
  phone: "phone",
  telegramUsername: "telegram_username",
  history: "history",
  henna: "henna",
  toners: "toners",
  procedures: "procedures",
  darkened: "darkened",
  condition: "hair_condition",
  desired: "desired_result",
  contactTime: "contact_time",
  comment: "comment",
};

/** Builds only the client-editable portion of a pending booking request. */
export function buildEditableRequestPatch(input = {}) {
  const payload = input && typeof input === "object" ? input : {};
  const patch = {};

  if (["Москва", "Саранск"].includes(payload.city)) patch.city = payload.city;
  if (typeof payload.preferredDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(payload.preferredDate)) {
    patch.preferred_date = payload.preferredDate;
  }

  for (const [field, column] of Object.entries(EDITABLE_FIELDS)) {
    if (typeof payload[field] !== "string") continue;
    const value = payload[field].trim();
    patch[column] = field === "telegramUsername"
      ? value.replace(/^@/, "").replace(/[^a-zA-Z0-9_]/g, "").slice(0, 32)
      : value;
  }

  return patch;
}

export function hasRequiredEditableRequestFields(patch) {
  return Boolean(patch?.name && patch?.phone && patch?.history && patch?.desired_result);
}

export function hasOversizedEditableRequestField(patch, maxLength = 5000) {
  return Object.values(patch || {}).some((value) => typeof value === "string" && value.length > maxLength);
}
