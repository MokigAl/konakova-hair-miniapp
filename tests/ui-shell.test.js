import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const appShell = readFileSync(new URL("../main.jsx", import.meta.url), "utf8");

test("client app shell renders the bottom navigation", () => {
  assert.match(appShell, /className="bottom-dock"/);
  assert.match(appShell, /nav\.map\(\(\[id,label\]\)/);
});

test("story viewer is rendered when a story is active", () => {
  assert.match(appShell, /\{activeStory&&<div className="story-viewer"/);
  assert.match(appShell, /className="story-progress"/);
  assert.match(appShell, /onEnded=\{nextStory\}/);
});
