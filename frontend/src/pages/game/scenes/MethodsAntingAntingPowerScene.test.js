import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync(new URL("./MethodsAntingAntingPowerScene.js", import.meta.url), "utf8");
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
    "LEVEL_NUMBER", "TARGET_POWER", "FAIL_RED", "SHIELD_BLUE", "POWER_GOLD", "Phaser", "gameEvents", "GAME_LEVEL_OUTCOME",
    `return ({ ${declaration} }).${name};`,
  )(22, 8, 0xff6677, 0x75e6ff, 0xf4d37b, Phaser, gameEvents, "game:level:outcome");
}

function gameObject() {
  return {
    setAlpha(alpha) { this.alpha = alpha; return this; },
    setColor(color) { this.color = color; return this; },
    setText(text) { this.text = text; return this; },
    play(animation) { this.animation = animation; return this; },
    stop() { this.stopped = true; return this; },
  };
}

const scheduled = [];
let resetCount = 0;
const scene = {
  sequenceMode: "idle",
  lastSourceCode: "",
  meterFill: { width: 0 },
  callText: gameObject(),
  powerText: gameObject(),
  player: gameObject(),
  shadow: gameObject(),
  shadowGlow: gameObject(),
  baseAmulet: {},
  bonusAmulet: {},
  meterX: 10,
  meterY: 20,
  spawnPoint: { x: 30, y: 40 },
  playSfx() {},
  pulsePowerSources() {},
  showArgumentFlow() {},
  createEnergyStream() {},
  createBurst() {},
  extractComputedPower: sceneMethod("extractComputedPower"),
  resetAttempt() { resetCount += 1; this.sequenceMode = "idle"; },
  schedule(_delay, callback) { scheduled.push(callback); },
  tweens: { add() {} },
};
scene.failShield = sceneMethod("failShield");
scene.launchShadow = (_isCorrect, message) => scene.failShield(message);
scene.runPowerSequence = sceneMethod("runPowerSequence");
scene.onCodeEvaluated = sceneMethod("onCodeEvaluated");

const firstMessage = "CalculatePower must return 8.";
scene.onCodeEvaluated({ levelNumber: 22, isCorrect: false, message: firstMessage, sourceCode: "CalculatePower(2, 3);" });
assert.equal(scene.sequenceMode, "charging", "invalid input enters the animated charging failure path");
assert.equal(emittedOutcomes.length, 0, "no terminal outcome is emitted while charging");
scheduled.shift()();
assert.equal(scene.powerText.text, "not enough power", "the impact failure animation completes");
assert.equal(emittedOutcomes.length, 0, "the impact remains busy until its reset timer finishes");
scheduled.shift()();
assert.deepEqual(emittedOutcomes.at(-1), {
  eventName: "game:level:outcome",
  payload: { levelNumber: 22, status: "failure", message: firstMessage },
});
assert.equal(scene.sequenceMode, "idle");

const secondMessage = "Use both required arguments.";
scene.onCodeEvaluated({ levelNumber: 22, isCorrect: false, message: secondMessage, sourceCode: "CalculatePower(1, 1);" });
scheduled.shift()();
scheduled.shift()();
assert.equal(emittedOutcomes.length, 2, "a repeated failure emits one outcome for that attempt");
assert.equal(emittedOutcomes.at(-1).payload.message, secondMessage, "validation feedback survives the animation chain");

scene.onCodeEvaluated({ levelNumber: 22, isCorrect: true, message: "shielded", sourceCode: "CalculatePower(5, 3);" });
assert.equal(scene.sequenceMode, "charging", "a correct execution can start after failures");
assert.equal(scheduled.length, 3, "the unchanged success sequence schedules all three animation stages");
assert.equal(emittedOutcomes.length, 2, "the success start does not duplicate a failure outcome");
assert.ok(resetCount >= 4, "each execution and completed failure resets stale scene state");

console.log("Anting-Anting Power execution lifecycle tests passed.");
