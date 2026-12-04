import { test } from "node:test";
import assert from "node:assert/strict";
import { isWidgetId, mountPopup, WIDGET_ID_PATTERN } from "../src/index.js";

test("accepts real widget id shapes", () => {
  assert.equal(isWidgetId("wan_0123456789abcdef"), true);
  assert.equal(isWidgetId("wan_ABCDEF123456"), true);
  assert.equal(WIDGET_ID_PATTERN.test("wan_0123456789abcdef"), true);
});

test("rejects injection-shaped ids", () => {
  for (const value of [
    "",
    "wan_",
    "wan_short",
    "wan_0123<script>",
    "https://evil.example/wan_0123456789",
    "wan_0123456789abcdef\" onload=\"alert(1)",
    null,
    42
  ]) {
    assert.equal(isWidgetId(value), false, String(value));
  }
});

test("mountPopup explains the missing-browser case", () => {
  assert.throws(() => mountPopup("wan_0123456789abcdef"), /browser document/);
});

test("mountPopup rejects an invalid id before touching the DOM", () => {
  assert.throws(() => mountPopup("not-a-widget"), /wan_/);
});

test("a popup mounted after the runtime has loaded asks it to scan again", () => {
  const appended = [];
  let scans = 0;
  const node = () => ({ setAttribute() {}, parentNode: null });
  globalThis.window = { PopupLoom: { scan() { scans += 1; assert.equal(appended.length, 1); } } };
  globalThis.document = {
    getElementById: () => ({}),
    createElement: node,
    body: { appendChild: (child) => appended.push(child) }
  };
  try {
    mountPopup("wan_0123456789abcdef");
    assert.equal(scans, 1);
  } finally {
    delete globalThis.window;
    delete globalThis.document;
  }
});

test("cleanup asks the runtime to take the popup down", () => {
  const removed = [];
  let mounted;
  const node = () => ({ setAttribute() {}, parentNode: null });
  globalThis.window = { PopupLoom: { scan() {}, unmount(el) { removed.push(el); } } };
  globalThis.document = {
    getElementById: () => ({}),
    createElement: node,
    body: { appendChild: (child) => { mounted = child; } }
  };
  try {
    mountPopup("wan_0123456789abcdef")();
    assert.deepEqual(removed, [mounted]);
  } finally {
    delete globalThis.window;
    delete globalThis.document;
  }
});
