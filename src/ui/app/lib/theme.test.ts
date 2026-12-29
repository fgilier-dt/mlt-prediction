import { test } from "node:test";
import assert from "node:assert/strict";
import { themeFromTextColor } from "./theme.ts";

test("light text means dark theme, dark text means light theme", () => {
  assert.equal(themeFromTextColor("rgb(232, 232, 240)"), "dark");
  assert.equal(themeFromTextColor("rgba(255, 255, 255, 0.9)"), "dark");
  assert.equal(themeFromTextColor("rgb(20, 20, 30)"), "light");
  assert.equal(themeFromTextColor("not a colour"), "light");
});
