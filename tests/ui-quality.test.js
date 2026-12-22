import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const main = readFileSync(new URL("../main.jsx", import.meta.url), "utf8");
const styles = readFileSync(new URL("../ui-quality.css", import.meta.url), "utf8");
const navigation = readFileSync(new URL("../src/features/admin/AdminNavigation.jsx", import.meta.url), "utf8");
const tabs = readFileSync(new URL("../src/features/admin/tabs/AdminTabContent.jsx", import.meta.url), "utf8");

test("UI quality layer is loaded after legacy styles", () => {
  assert.ok(main.indexOf('import "./style.css"') < main.indexOf('import "./design-system.css"'));
  assert.ok(main.indexOf('import "./design-system.css"') < main.indexOf('import "./ui-quality.css"'));
});

test("master navigation exposes all ten admin sections", () => {
  for (const id of ["requests", "bookings", "calendar", "analytics", "finance", "broadcasts", "services", "stories", "loyalty", "reviews"]) {
    assert.ok(navigation.includes('"'+id+'"'), "missing navigation section: "+id);
    assert.ok(tabs.includes('adminTab === "'+id+'"'), "missing tab renderer: "+id);
  }
});

test("UI layer constrains icons, admin grids, forms and mobile layouts", () => {
  for (const contract of [
    ".app button svg", ".app .admin-tabs", ".app .admin-stats-redesign",
    ".app .admin-page .admin-form", ".app .bottom-dock",
    "@media (max-width: 700px)", "@media (max-width: 420px)"
  ]) assert.ok(styles.includes(contract), "missing UI contract: "+contract);
  assert.ok(!styles.includes("purple"));
  assert.ok(!styles.includes("#ff0"));
});
