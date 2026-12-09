import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync(new URL("./MethodsHealingRitualScene.js", import.meta.url), "utf8");
const emittedOutcomes = [];
const gameEvents = { emit: (eventName, payload) => emittedOutcomes.push({ eventName, payload }) };
const Phaser = { Math: { Clamp: (value, min, max) => Math.min(max, Math.max(min, value)) } };

function sceneMethod(name) {
  const start = source.indexOf(`\n  ${name}(`);
  assert.notEqual(start, -1, `${name} exists`);
  const end = source.indexOf("\n  }", start);
  assert.notEqual(end, -1, `${name} has an end`);
  const declaration = source.slice(start, end + 4).trim();
  return new Function(
    "LEVEL_NUMBER", "TARGET_HEALING", "WOUNDED_HEALING", "FAIL_RED", "Phaser", "gameEvents", "GAME_LEVEL_OUTCOME",
    `return ({ ${declaration} }).${name};`,
  )(23, 10, 3, 0xff6677, Phaser, gameEvents, "game:level:outcome");
}

function gameObject() {
  return {
    setColor(color) { this.color = color; return this; },
    setText(text) { this.text = text; return this; },
    play(animation) { this.animation = animation; return this; },
    playAnimation(animation) { this.animation = animation; return this; },
  };
}

const scheduled = [];
let resetCount = 0;
let successCount = 0;
const scene = {
  sequenceMode: "idle",
  lastSourceCode: "",
  player: gameObject(),
  diwata: gameObject(),
  callText: gameObject(),
  statusText: gameObject(),
  diwataPoint: { x: 10, y: 20 },
  stopCriticalPulse() {},
  showArgumentFlow() {},
  showFormulaVisual() {},
  fillHealingBar(value) { this.lastHealingBarValue = value; },
  createBurst() { this.failureBurstPlayed = true; },
  extractComputedHealing: sceneMethod("extractComputedHealing"),
  resetAttempt() { resetCount += 1; this.sequenceMode = "idle"; },
  runHealingSequence() { successCount += 1; this.sequenceMode = "healing"; },
  schedule(_delay, callback) { scheduled.push(callback); },
};
scene.runFailedHealingSequence = sceneMethod("runFailedHealingSequence");
scene.onCodeEvaluated = sceneMethod("onCodeEvaluated");

const firstMessage = "Heal must return exactly 10.";
scene.onCodeEvaluated({ levelNumber: 23, isCorrect: false, message: firstMessage, sourceCode: "Heal(2, 2);" });
assert.equal(scene.sequenceMode, "failed", "invalid input enters the failed healing sequence");
assert.equal(emittedOutcomes.length, 0, "failure is not terminal before animation timers run");
scheduled.shift()();
assert.equal(scene.lastHealingBarValue, 4, "the partial-healing animation runs");
assert.equal(emittedOutcomes.length, 0);
scheduled.shift()();
assert.equal(scene.failureBurstPlayed, true, "the failure impact animation completes");
assert.equal(emittedOutcomes.length, 0, "the impact does not release React prematurely");
scheduled.shift()();
assert.deepEqual(emittedOutcomes.at(-1), {
  eventName: "game:level:outcome",
  payload: { levelNumber: 23, status: "failure", message: firstMessage },
});
assert.equal(scene.sequenceMode, "idle", "the terminal outcome follows the idle reset");

const secondMessage = "Use the required herb and water amounts.";
scene.onCodeEvaluated({ levelNumber: 23, isCorrect: false, message: secondMessage, sourceCode: "Heal(1, 1);" });
scheduled.splice(0, 2).forEach((callback) => callback());
scheduled.shift()();
assert.equal(emittedOutcomes.length, 2, "repeated failures emit exactly one outcome apiece");
assert.equal(emittedOutcomes.at(-1).payload.message, secondMessage);

scene.onCodeEvaluated({ levelNumber: 23, isCorrect: true, message: "healed", sourceCode: "Heal(5, 2);" });
assert.equal(successCount, 1, "a correct execution remains available after failures");
assert.equal(scene.sequenceMode, "healing");
assert.equal(emittedOutcomes.length, 2, "starting success does not duplicate a failure outcome");
assert.ok(resetCount >= 3, "subsequent executions clear stale failure state");

console.log("Healing Ritual execution lifecycle tests passed.");
