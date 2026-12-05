import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const css = await readFile(new URL("./GamePage.module.css", import.meta.url), "utf8");
const source = await readFile(new URL("./GamePage.jsx", import.meta.url), "utf8");

const ruleFor = (selector) => {
  const start = css.indexOf(`${selector} {`);
  assert.notEqual(start, -1, `expected ${selector} rule`);
  const bodyStart = css.indexOf("{", start) + 1;
  const bodyEnd = css.indexOf("}", bodyStart);
  return css.slice(bodyStart, bodyEnd);
};

test("completion statistics stay inside the modal content width", () => {
  const stats = ruleFor(".gradeStats");
  assert.match(stats, /width:\s*100%/);
  assert.match(stats, /padding:\s*14px\s+32px/);
  assert.match(stats, /box-sizing:\s*border-box/);
});

test("completion modal preserves vertical scrolling and completion information", () => {
  const card = ruleFor(".gradeCard");
  assert.match(card, /max-height:\s*calc\(100dvh\s*-\s*32px\)/);
  assert.match(card, /overflow-y:\s*auto/);
  assert.doesNotMatch(card, /overflow-x:\s*hidden/);

  for (const expected of [
    "gradeModal.score",
    "gradeModal.timeSeconds",
    "gradeModal.attempts",
    "GameCompletionRewards",
    "Return to Lesson Map",
    "Exit",
  ]) {
    assert.match(source, new RegExp(expected.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  }
});
