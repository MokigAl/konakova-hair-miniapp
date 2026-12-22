import test from "node:test";
import assert from "node:assert/strict";
import { selectVisibleRequests, selectActiveBookings, sortLoyaltyTiers, getLoyaltyProgress } from "../src/lib/selectors.js";

const requests = [
  {id:1,status:"new",name:"Anna",service:"Color",created_at:"2026-12-22T10:00:00Z"},
  {id:2,status:"reviewing",name:"Mila",service:"Cut",created_at:"2026-12-22T11:00:00Z"},
  {id:3,status:"accepted",name:"Olga",service:"Color",scheduled_at:"2026-12-24T10:00:00Z"},
  {id:4,status:"accepted",name:"Irina",service:"Cut",preferred_date:"2026-12-23"},
  {id:5,status:"completed",name:"Anna",service:"Color"},
  {id:6,status:"cancelled",name:"Mila",service:"Cut"},
];

test("visible requests preserve all filter categories and search", () => {
  assert.deepEqual(selectVisibleRequests(requests).map(x=>x.id), [1,2]);
  assert.deepEqual(selectVisibleRequests(requests,"anna","all").map(x=>x.id), [1,5]);
  assert.deepEqual(selectVisibleRequests(requests,"","accepted").map(x=>x.id), [3,4]);
  assert.deepEqual(selectVisibleRequests(requests,"","completed").map(x=>x.id), [5]);
  assert.deepEqual(selectVisibleRequests(requests,"","rejected").map(x=>x.id), [6]);
});

test("active bookings include accepted bookings and sort by scheduled or preferred date", () => {
  assert.deepEqual(selectActiveBookings(requests).map(x=>x.id), [4,3]);
  assert.deepEqual(selectActiveBookings(requests,"irina").map(x=>x.id), [4]);
  assert.deepEqual(selectActiveBookings(requests,"","accepted").map(x=>x.id), [3]);
  assert.deepEqual(selectActiveBookings(requests,"","pending").map(x=>x.id), [4]);
});

test("loyalty tiers sort without mutating source", () => {
  const tiers = [{visits_required:6},{visits_required:2},{visits_required:4}];
  assert.deepEqual(sortLoyaltyTiers(tiers).map(x=>x.visits_required), [2,4,6]);
  assert.deepEqual(tiers.map(x=>x.visits_required), [6,2,4]);
});

test("loyalty progress handles current and next levels and known card labels", () => {
  const result = getLoyaltyProgress({visits:3,name:"SILVER"}, [{name:"Start",visits_required:0},{name:"Silver",visits_required:2},{name:"Gold",visits_required:5}]);
  assert.equal(result.clientRank, "ПОСТОЯННЫЙ КЛИЕНТ");
  assert.equal(result.cardLevelName, "Silver");
  assert.equal(result.currentLoyaltyTier.name, "Silver");
  assert.equal(result.nextLoyaltyTier.name, "Gold");
  assert.equal(result.visitsToNext, 2);
  assert.equal(result.progressToNext, 33);
});

test("loyalty progress handles unknown levels and no next tier", () => {
  const result = getLoyaltyProgress({visits:12,name:"unknown"}, [{visits_required:0},{visits_required:10}]);
  assert.equal(result.clientRank, "ПРЕМИУМ-КЛИЕНТ");
  assert.equal(result.cardLevelName, "New");
  assert.equal(result.nextLoyaltyTier, undefined);
  assert.equal(result.visitsToNext, 0);
  assert.equal(result.progressToNext, 100);
});
