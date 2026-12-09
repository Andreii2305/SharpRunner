import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync(new URL("./MethodsSaltAgainstAswangScene.js", import.meta.url), "utf8");
const emittedOutcomes = [];
const gameEvents = { emit: (eventName, payload) => emittedOutcomes.push({ eventName, payload }) };

function sceneMethod(name) {
  const start = source.indexOf(`\n  ${name}(`);
  assert.notEqual(start, -1, `${name} exists`);
  const end = source.indexOf("\n  }", start);
  assert.notEqual(end, -1, `${name} has an end`);
  const declaration = source.slice(start, end + 4).trim();
  return new Function(
    "HIT_BLUE", "ASWANG_AURA_COLOR", "ASWANG_AURA_FILL_ALPHA", "LEVEL_NUMBER", "REQUIRED_SALT_AMOUNT", "FAIL_RED", "gameEvents", "GAME_LEVEL_OUTCOME",
    `return ({ ${declaration} }).${name};`,
  )(0xcff7ff, 0x42101c, 0.36, 21, 5, 0xff6677, gameEvents, "game:level:outcome");
}

function gameObject() {
  return {
    setPosition(x, y) { this.x = x; this.y = y; return this; },
    setAlpha(alpha) { this.alpha = alpha; return this; },
    setTint(color) { this.tint = color; return this; },
    clearTint() { this.tint = null; return this; },
    setText(text) { this.text = text; return this; },
    setColor(color) { this.color = color; return this; },
    play() { return this; },
  };
}

// A Phaser ellipse supports fill styles and alpha, but has no tint methods.
function aura() {
  return {
    setPosition(x, y) { this.x = x; this.y = y; return this; },
    setAlpha(alpha) { this.alpha = alpha; return this; },
    setFillStyle(color, alpha = 1) { this.fillColor = color; this.fillAlpha = alpha; return this; },
  };
}

const scheduled = [];
const throws = [];
const scene = {
  sequenceTimers: [],
  temporaryEffects: [],
  tweens: { killTweensOf() {}, add() {} },
  markerVisuals: new Map(),
  player: gameObject(),
  aswang: gameObject(),
  aswangAura: aura(),
  callText: gameObject(),
  amountText: gameObject(),
  spawnPoint: { x: 10, y: 20 },
  aswangPoint: { x: 30, y: 40 },
  saltTarget: { x: 30, y: 40 },
  cameras: { main: { stopFollow() {} } },
  panTo() {},
  playSfx() {},
  createLandingSparkle() {},
  createHitBurst() {},
  startThrow(amount, isCorrect) { throws.push({ amount, isCorrect }); },
  schedule(_delay, callback) { scheduled.push(callback); },
};

scene.resetAttempt = sceneMethod("resetAttempt");
sceneMethod("onCodeEvaluated").call(scene, { levelNumber: 21, isCorrect: true, sourceCode: "ThrowSalt(5);" });
assert.equal(scene.aswangAura.fillColor, 0x42101c, "Run Code resets the ellipse to its original fill");
assert.equal(scene.aswangAura.fillAlpha, 0.36);
assert.equal(scene.sequenceMode, "idle");
assert.deepEqual(throws, [{ amount: 5, isCorrect: true }], "Run Code reaches the throw sequence");

sceneMethod("hitAswang").call(scene);
assert.equal(scene.aswangAura.fillColor, 0xcff7ff, "a successful hit briefly changes the ellipse fill");
assert.equal(scene.aswangAura.fillAlpha, 0.36);
scheduled[0]();
assert.equal(scene.aswangAura.fillColor, 0x42101c, "the hit callback restores the ellipse fill");

scheduled.length = 0;
scene.resolveThrowTarget = () => ({ x: 12, y: 18 });
scene.createMissLabel = () => {};
scene.flashMissMarker = () => {};
scene.sequenceMode = "throwing";
sceneMethod("failThrow").call(scene, NaN, "Call ThrowSalt(5); exactly once inside Main.");
assert.equal(emittedOutcomes.length, 0, "the failure remains busy while its animation is active");
scheduled[0]();
assert.deepEqual(emittedOutcomes.at(-1), {
  eventName: "game:level:outcome",
  payload: {
    levelNumber: 21,
    status: "failure",
    message: "Call ThrowSalt(5); exactly once inside Main.",
  },
}, "the completed failure animation releases the React evaluation lifecycle");

scheduled.length = 0;
scene.sequenceMode = "throwing";
sceneMethod("failThrow").call(scene, 3, "The aswang is at marker 5. Call ThrowSalt(5);");
scheduled[0]();
assert.equal(emittedOutcomes.length, 2, "a second failed submission emits one new terminal outcome");

console.log("Salt Against the Aswang scene reset, hit, and failure outcome tests passed.");
