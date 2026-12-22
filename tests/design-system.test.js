import test from "node:test";
import assert from "node:assert/strict";
import { broadcastTemplates } from "../src/features/admin/broadcast-templates.js";
import { readFile } from "node:fs/promises";

const [designSystem, legacyStyles, navigation, requestFilters] = await Promise.all([
  readFile(new URL("../design-system.css", import.meta.url), "utf8"),
  readFile(new URL("../style.css", import.meta.url), "utf8"),
  readFile(new URL("../src/features/admin/AdminNavigation.jsx", import.meta.url), "utf8"),
  readFile(new URL("../src/features/profile/RequestFilterTabs.jsx", import.meta.url), "utf8"),
  readFile(new URL("../src/features/admin/admin-guide-steps.js", import.meta.url), "utf8"),
  readFile(new URL("../src/lib/catalog.js", import.meta.url), "utf8"),
  readFile(new URL("../main.jsx", import.meta.url), "utf8"),
  readFile(new URL("../src/features/profile/RequestFilterTabs.jsx", import.meta.url), "utf8"),
]);

test("design system defines semantic surfaces, text, borders and control radii", () => {
  for (const token of [
    "--kh-bg:", "--kh-surface:", "--kh-surface-soft:", "--kh-text:",
    "--kh-text-muted:", "--kh-border:", "--kh-radius-control:",
    "--kh-radius-card:", "--kh-radius-pill:",
  ]) assert.ok(designSystem.includes(token), `Missing design token: ${token}`);
});

test("segmented request filters give a distinct selected state", () => {
  assert.match(designSystem, /\.app \.client-request-filters > button\s*\{/);
  assert.match(designSystem, /\.app \.client-request-filters > button\.selected\s*\{/);
  assert.match(designSystem, /background:\s*transparent\s*!important/);
  assert.match(designSystem, /\.app \.client-request-filters > button\.selected[\s\S]{0,260}background:\s*var\(--kh-text\)/);
});

test("admin navigation exposes all ten sections with accessible pressed state", () => {
  const ids = ["requests", "bookings", "calendar", "analytics", "finance", "broadcasts", "services", "stories", "loyalty", "reviews"];
  for (const id of ids) assert.match(navigation, new RegExp(`["']${id}["']`), `Missing admin section: ${id}`);
  assert.match(navigation, /aria-pressed=\{activeTab === id\}/);
  assert.match(navigation, /aria-label="Разделы панели мастера"/);
});


test("client request filters are reusable and expose only one selected tab", () => {
  for (const id of ["active", "history", "all"]) assert.ok(requestFilters.includes(`"${id}"`), `Missing filter: ${id}`);
  assert.match(requestFilters, /aria-pressed=\{value === id\}/);
  assert.match(requestFilters, /role="group"/);
});


test("client request filters are reusable and expose only one selected tab", () => {
  for (const id of ["active", "history", "all"]) assert.ok(requestFilters.includes(`"${id}"`), `Missing filter: ${id}`);
  assert.match(requestFilters, /aria-pressed=\{value === id\}/);
  assert.match(requestFilters, /role="group"/);
});


test("large static admin guide content is outside the application shell", () => {
  assert.match(guide, /export const adminGuideSteps/);
  assert.match(appShell, /import \{ adminGuideSteps \}/);
  assert.doesNotMatch(appShell, /const adminGuideSteps\s*=/);
});

test("catalog defaults and pricing logic live in a shared module", () => {
  for (const name of ["emptyService", "emptyPost", "emptyTier", "seedServices", "servicePrice"]) {
    assert.match(catalog, new RegExp("export const? " + name + "|export function " + name));
  }
  assert.match(appShell, /from "\.\/src\/lib\/catalog\.js"/);
});

test("design system contains no explicit yellow accent palette", () => {
  const forbidden = /#(?:ff0|ffff00|ffc[0-9a-f]{3}|facc15|eab308|fbbf24)\b|\b(?:yellow|gold)\b/gi;
  assert.equal(forbidden.test(designSystem + legacyStyles), false, "Unexpected yellow/gold design token or color");
  for (const oldWarmColor of ["#e5d7bd", "#fffaf0", "#5e4b2d"]) {
    assert.equal(legacyStyles.toLowerCase().includes(oldWarmColor), false, `Legacy warm status color remains: ${oldWarmColor}`);
  }
});

test("interactive controls retain visible keyboard focus and reduced-motion support", () => {
  assert.match(designSystem, /:focus-visible/);
  assert.match(designSystem, /prefers-reduced-motion:\s*reduce/);
});

test("broadcast scenarios have unique IDs and valid Mini App targets", () => {
  const ids = broadcastTemplates.map((item) => item.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(ids.length >= 3);
  for (const item of broadcastTemplates) {
    assert.ok(item.title.trim(), `Missing title for ${item.id}`);
    assert.ok(item.message.trim(), `Missing message for ${item.id}`);
    assert.ok(["home", "booking"].includes(item.buttonTarget), `Invalid target for ${item.id}`);
  }
});
