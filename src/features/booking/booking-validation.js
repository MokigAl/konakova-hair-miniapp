export function normalizePhoneDigits(value) {
  return String(value || "").replace(/\D/g, "").replace(/^[78]/, "").slice(0, 10);
}

export function validateBookingDraft({ form, editingRequestId = null, photos = [], referencePhotos = [] }) {
  if (!editingRequestId && !form.consent) return "Нужно согласие на обработку данных";
  if (!String(form.name || "").trim() || !String(form.phone || "").trim()) return "Заполни имя и телефон";
  if (!form.city || !form.preferredDate || (!editingRequestId && !form.selectedSlotId)) return "Выбери дату и свободное время";
  if (!form.service || !String(form.history || "").trim() || !form.henna || !form.toners ||
      !String(form.procedures || "").trim() || !form.darkened || !form.condition ||
      !String(form.desired || "").trim() || !String(form.contactTime || "").trim()) {
    return "Ответь на все обязательные вопросы анкеты";
  }
  if (!editingRequestId && photos.length === 0) return "Прикрепи хотя бы одно фото текущих волос";
  if ([...photos, ...referencePhotos].some((file) => file.size > 8 * 1024 * 1024)) {
    return "Каждое фото должно быть до 8 МБ";
  }
  if (normalizePhoneDigits(form.phone).length !== 10) return "Введи полный номер телефона из 10 цифр";
  return null;
}
