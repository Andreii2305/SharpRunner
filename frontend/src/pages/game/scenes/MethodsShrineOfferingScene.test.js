import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync(new URL("./MethodsShrineOfferingScene.js", import.meta.url), "utf8");
const emittedOutcomes = [];
const gameEvents = { emit: (eventName, payload) => emittedOutcomes.push({ eventName, payload }) };

function sceneMethod(name) {
  const start = source.indexOf(`\n  ${name}(`);
  assert.notEqual(start, -1, `${name} exists`);
  const end = source.indexOf("\n  }", start);
  assert.notEqual(end, -1, `${name} has an end`);
  const declaration = source.slice(start, end + 4).trim();
  return new Function(
    "LEVEL_NUMBER", "FAIL_RED", "OFFERING_GREEN", "gameEvents", "GAME_LEVEL_OUTCOME",
    `return ({ ${declaration} }).${name};`,
  )(20, 0xff6677, 0x7bd88f, gameEvents, "game:level:outcome");
}

function gameObject() {
  return {
    setAlpha(alpha) { this.alpha = alpha; return this; },
    setColor(color) { this.color = color; return this; },
    setFillStyle(color, alpha) { this.fillColor = color; this.fillAlpha = alpha; return this; },
    setText(text) { this.text = text; return this; },
  };
}

const scheduled = [];
const tweenCompletions = [];
let resetCount = 0;
let successCount = 0;
const scene = {
  sequenceMode: "idle",
  lastSourceCode: "",
  shrinePoint: { x: 30 },
  shrineGlow: gameObject(),
  emptyOfferingGlow: gameObject(),
  parameterText: gameObject(),
  statusText: gameObject(),
  diwataLabel: gameObject(),
  playSfx() {},
  panTo() {},
  showRejectedArgument() {},
  extractOfferingArgument: sceneMethod("extractOfferingArgument"),
  resetAttempt() { resetCount += 1; this.sequenceMode = "idle"; },
  startSuccess() { successCount += 1; this.sequenceMode = "walkingToShrine"; },
  schedule(_delay, callback) { scheduled.push(callback); },
  tweens: {
    add(config) {
      if (config.onComplete) tweenCompletions.push(config.onComplete);
      config.onStart?.();
      return config;
    },
  },
};
scene.startFailure = sceneMethod("startFailure");
scene.onCodeEvaluated = sceneMethod("onCodeEvaluated");

const firstMessage = 'Call PlaceOffering("rice"); exactly once inside Main.';
scene.onCodeEvaluated({
  levelNumber: 20,
  isCorrect: false,
  message: firstMessage,
  sourceCode: 'PlaceOffering("corn");',
});
assert.equal(resetCount, 1, "an invalid execution enters a fresh failure attempt");
assert.equal(scene.statusText.text, firstMessage, "validation feedback is shown during the failure");
assert.equal(emittedOutcomes.length, 0, "no terminal outcome is emitted when failure starts");
tweenCompletions.shift()();
assert.equal(emittedOutcomes.length, 0, "the completed rejection animation still waits for the reset delay");
scheduled.shift()();
assert.deepEqual(emittedOutcomes.at(-1), {
  eventName: "game:level:outcome",
  payload: { levelNumber: 20, status: "failure", message: firstMessage },
});
assert.equal(scene.sequenceMode, "idle");
assert.equal(scene.statusText.text, "empty", "the shrine returns to its idle presentation");

const secondMessage = "Use rice as the offering.";
scene.onCodeEvaluated({ levelNumber: 20, isCorrect: false, message: secondMessage, sourceCode: "PlaceOffering();" });
tweenCompletions.shift()();
scheduled.shift()();
assert.equal(emittedOutcomes.length, 2, "each repeated failure emits exactly one new outcome");
assert.equal(emittedOutcomes.at(-1).payload.message, secondMessage);

scene.onCodeEvaluated({ levelNumber: 20, isCorrect: true, message: "accepted", sourceCode: 'PlaceOffering("rice");' });
assert.equal(successCount, 1, "a correct execution can start after repeated failures");
assert.equal(scene.sequenceMode, "walkingToShrine");
assert.equal(emittedOutcomes.length, 2, "starting the success path does not duplicate a failure outcome");

console.log("Shrine Offering execution lifecycle tests passed.");
