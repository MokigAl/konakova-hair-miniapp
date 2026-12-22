import test from "node:test";
import assert from "node:assert/strict";
import { normalizePhoneDigits, validateBookingDraft } from "../src/features/booking/booking-validation.js";

const validForm = {
  consent: true, name: "Анна", phone: "+7 (999) 123-45-67", city: "Саранск",
  preferredDate: "2026-12-28", selectedSlotId: "slot-1", service: "Окрашивание",
  history: "Натуральные", henna: "Нет", toners: "Нет", procedures: "Не было",
  darkened: "Нет", condition: "Хорошее", desired: "Холодный оттенок", contactTime: "После 18:00",
};

test("phone normalization keeps exactly ten national digits", () => {
  assert.equal(normalizePhoneDigits("+7 (999) 123-45-67"), "9991234567");
  assert.equal(normalizePhoneDigits("8 999 123 45 67"), "9991234567");
  assert.equal(normalizePhoneDigits("123"), "123");
});

test("valid new booking draft passes all client-side checks", () => {
  assert.equal(validateBookingDraft({ form: validForm, photos: [{ size: 1024 }] }), null);
});

test("new booking requires consent, a selected slot and a current hair photo", () => {
  assert.equal(validateBookingDraft({ form: { ...validForm, consent: false }, photos: [{ size: 10 }] }), "Нужно согласие на обработку данных");
  assert.equal(validateBookingDraft({ form: { ...validForm, selectedSlotId: "" }, photos: [{ size: 10 }] }), "Выбери дату и свободное время");
  assert.equal(validateBookingDraft({ form: validForm, photos: [] }), "Прикрепи хотя бы одно фото текущих волос");
});

test("editing an existing request does not require consent, a new slot or new photos", () => {
  const form = { ...validForm, consent: false, selectedSlotId: "" };
  assert.equal(validateBookingDraft({ form, editingRequestId: "request-1", photos: [] }), null);
});

test("required questionnaire fields and file size are validated", () => {
  assert.equal(validateBookingDraft({ form: { ...validForm, desired: " " }, photos: [{ size: 1 }] }), "Ответь на все обязательные вопросы анкеты");
  assert.equal(validateBookingDraft({ form: validForm, photos: [{ size: 8 * 1024 * 1024 + 1 }] }), "Каждое фото должно быть до 8 МБ");
  assert.equal(validateBookingDraft({ form: { ...validForm, phone: "123" }, photos: [{ size: 1 }] }), "Введи полный номер телефона из 10 цифр");
});
