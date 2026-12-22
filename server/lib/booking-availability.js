const DEFAULT_APPOINTMENT_DURATION_MS = 60 * 60 * 1000;

/** Returns true when an existing appointment occupies any part of a candidate slot. */
export function appointmentOverlapsSlot(slot, appointment, defaultDurationMs = DEFAULT_APPOINTMENT_DURATION_MS) {
  const slotStart = Date.parse(slot?.start_at);
  const slotEnd = Date.parse(slot?.end_at);
  const appointmentStart = Date.parse(appointment?.scheduled_at);
  if (![slotStart, slotEnd, appointmentStart].every(Number.isFinite) || slotEnd <= slotStart) return false;

  const explicitEnd = appointment?.scheduled_end_at ? Date.parse(appointment.scheduled_end_at) : NaN;
  const duration = Number.isFinite(defaultDurationMs) && defaultDurationMs > 0 ? defaultDurationMs : DEFAULT_APPOINTMENT_DURATION_MS;
  const appointmentEnd = Number.isFinite(explicitEnd) && explicitEnd > appointmentStart
    ? explicitEnd
    : appointmentStart + duration;

  return appointmentStart < slotEnd && appointmentEnd > slotStart;
}

/** Removes slots that overlap any existing appointment. */
export function filterSlotsWithoutAppointments(slots = [], appointments = []) {
  const existing = Array.isArray(appointments) ? appointments : [];
  return (Array.isArray(slots) ? slots : []).filter((slot) =>
    !existing.some((appointment) => appointmentOverlapsSlot(slot, appointment))
  );
}
