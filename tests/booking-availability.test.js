import test from "node:test";
import assert from "node:assert/strict";
import { appointmentOverlapsSlot, filterSlotsWithoutAppointments } from "../server/lib/booking-availability.js";

const slot = { start_at: "2027-01-10T10:00:00.000Z", end_at: "2027-01-10T11:00:00.000Z" };

test("appointment overlap detects an appointment inside a slot", () => {
  assert.equal(appointmentOverlapsSlot(slot, { scheduled_at: "2027-01-10T10:15:00.000Z", scheduled_end_at: "2027-01-10T10:45:00.000Z" }), true);
});

test("appointment overlap detects partial overlap on either side", () => {
  assert.equal(appointmentOverlapsSlot(slot, { scheduled_at: "2027-01-10T09:30:00.000Z", scheduled_end_at: "2027-01-10T10:15:00.000Z" }), true);
  assert.equal(appointmentOverlapsSlot(slot, { scheduled_at: "2027-01-10T10:45:00.000Z", scheduled_end_at: "2027-01-10T11:15:00.000Z" }), true);
});

test("appointments touching slot boundaries do not overlap", () => {
  assert.equal(appointmentOverlapsSlot(slot, { scheduled_at: "2027-01-10T09:00:00.000Z", scheduled_end_at: slot.start_at }), false);
  assert.equal(appointmentOverlapsSlot(slot, { scheduled_at: slot.end_at, scheduled_end_at: "2027-01-10T12:00:00.000Z" }), false);
});

test("missing or invalid appointment end uses the one-hour fallback", () => {
  assert.equal(appointmentOverlapsSlot(slot, { scheduled_at: "2027-01-10T10:30:00.000Z" }), true);
  assert.equal(appointmentOverlapsSlot(slot, { scheduled_at: "2027-01-10T09:00:00.000Z" }), false);
  assert.equal(appointmentOverlapsSlot(slot, { scheduled_at: "2027-01-10T10:30:00.000Z", scheduled_end_at: "invalid" }), true);
});

test("invalid slot or appointment dates fail closed without throwing", () => {
  assert.equal(appointmentOverlapsSlot({ start_at: "bad", end_at: slot.end_at }, { scheduled_at: slot.start_at }), false);
  assert.equal(appointmentOverlapsSlot(slot, { scheduled_at: "bad" }), false);
  assert.equal(appointmentOverlapsSlot({ start_at: slot.end_at, end_at: slot.start_at }, { scheduled_at: slot.start_at }), false);
});


test("shared slot filter removes overlaps and preserves free slots", () => {
  const slots = [
    slot,
    { start_at: "2027-01-10T11:00:00.000Z", end_at: "2027-01-10T12:00:00.000Z" },
    { start_at: "2027-01-10T12:00:00.000Z", end_at: "2027-01-10T13:00:00.000Z" },
  ];
  const appointments = [{ scheduled_at: "2027-01-10T10:30:00.000Z", scheduled_end_at: "2027-01-10T11:30:00.000Z" }];
  assert.deepEqual(filterSlotsWithoutAppointments(slots, appointments), [slots[2]]);
});

test("shared slot filter tolerates missing collections", () => {
  assert.deepEqual(filterSlotsWithoutAppointments(), []);
  assert.deepEqual(filterSlotsWithoutAppointments([slot], null), [slot]);
});
