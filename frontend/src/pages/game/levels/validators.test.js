import test from "node:test";
import assert from "node:assert/strict";
import {
  createBakunawaFinaleValidator,
  createPredefinedVoidMethodArgumentValidator,
  createStringArrayTraversalValidator,
} from "./validators.js";

const validator = createBakunawaFinaleValidator();

const symbols = "int[] symbols = { 1, 1, 0, 1 };";
const counter = `
static int CountCorrupted(int[] symbols) {
  int count = 0;
  for (int i = 0; i < symbols.Length; i++) {
    if (symbols[i] == 0) { count++; }
  }
  return count;
}`;
const repair = "static void RepairSymbol(int index) { }";
const ward = "static int CalculateWard(int basePower, int bonus) { return basePower + bonus; }";
const moon = `
static int CountMoonCells(int[,] moon) {
  int count = 0;
  for (int row = 0; row < moon.GetLength(0); row++) {
    for (int column = 0; column < moon.GetLength(1); column++) {
      int cell = moon[row, column];
      count++;
    }
  }
  return count;
}`;
const eclipse = `
static void BreakEclipse(int phase) {
  if (phase <= 0) { return; }
  BreakEclipse(phase - 1);
}`;

const program = (members = "", main = "") => `
using System;
namespace SharpRunner {
  class Program {
    ${members}
    static void Main(string[] args) {
      ${main}
    }
  }
}`;

test("Salt Against the Aswang reports every relevant invalid call shape and accepts only one ThrowSalt(5) call", () => {
  const saltValidator = createPredefinedVoidMethodArgumentValidator({
    methodName: "ThrowSalt",
    expectedArgument: "5",
    wrongArgumentMessage: "The aswang is at marker 5. Call ThrowSalt(5);",
  });
  const cases = [
    [program("static void ThrowSalt(int amount) {}", ""), "Call ThrowSalt(5); exactly once inside Main."],
    [program("static void ThrowSalt(int amount) {}", "ThrowSalt(3);"), "The aswang is at marker 5. Call ThrowSalt(5);"],
    [program("static void ThrowSalt(int amount) {}", "ThrowSalt(6);"), "The aswang is at marker 5. Call ThrowSalt(5);"],
    [program("static void ThrowSalt(int amount) {}", "ThrowSalt(5); ThrowSalt(5);"), "Call ThrowSalt(5); exactly once inside Main."],
    [program("static void ThrowSalt(int amount) {}", "TossSalt(5);"), "Call ThrowSalt(5); exactly once inside Main."],
    [program("static void ThrowSalt(int amount) {}", "ThrowSalt(\"5\");"), "The aswang is at marker 5. Call ThrowSalt(5);"],
    ["using System; class Program {", "Keep static void Main(string[] args) in the program."],
  ];

  for (const [sourceCode, expectedMessage] of cases) {
    const result = saltValidator(sourceCode);
    assert.equal(result.isCorrect, false);
    assert.equal(result.message, expectedMessage);
  }

  const valid = saltValidator(program("static void ThrowSalt(int amount) {}", "ThrowSalt(5);"));
  assert.equal(valid.isCorrect, true);
  assert.equal(valid.payload.values.argument, "5");
});

test("finale validator reports phase 1 when the seal array is missing", () => {
  const result = validator(program());
  assert.equal(result.isCorrect, false);
  assert.equal(result.payload.values.failurePhase, 1);
  assert.equal(result.payload.values.completedPhases, 0);
});

test("finale validator preserves the completed-phase count at each boundary", () => {
  const cases = [
    [program("", symbols), 2, 1],
    [program(counter, symbols), 3, 2],
    [program(`${counter}\n${repair}`, `${symbols}\nRepairSymbol(2);`), 4, 3],
    [program(`${counter}\n${repair}\n${ward}`, `${symbols}\nRepairSymbol(2);`), 5, 4],
    [program(`${counter}\n${repair}\n${ward}\n${moon}`, `${symbols}\nRepairSymbol(2);`), 6, 5],
  ];

  for (const [source, phase, completedPhases] of cases) {
    const result = validator(source);
    assert.equal(result.isCorrect, false);
    assert.equal(result.payload.values.failurePhase, phase);
    assert.equal(result.payload.values.completedPhases, completedPhases);
  }
});

test("finale validator accepts a complete six-phase program", () => {
  const source = program(
    `${counter}\n${repair}\n${ward}\n${moon}\n${eclipse}`,
    `${symbols}
     int corrupted = CountCorrupted(symbols);
     RepairSymbol(2);
     int power = CalculateWard(5, 3);
     int[,] moon = { { 1, 1 }, { 1, 1 } };
     int cells = CountMoonCells(moon);
     BreakEclipse(6);`,
  );
  const result = validator(source);
  assert.equal(result.isCorrect, true);
  assert.equal(result.payload.values.completedPhases, 6);
  assert.equal(result.payload.values.corrupted, 1);
});

test("comments cannot satisfy finale requirements", () => {
  const result = validator(program("// int[] symbols = { 1, 1, 0, 1 };"));
  assert.equal(result.isCorrect, false);
  assert.equal(result.payload.values.failurePhase, 1);
});

test("array traversal validator separates header and body mistakes", () => {
  const traversal = createStringArrayTraversalValidator({
    arrayName: "names",
    expectedValues: ["Lina", "Tomas", "Mira", "Niko"],
    methodName: "CheckName",
  });
  const names = 'string[] names = { "Lina", "Tomas", "Mira", "Niko" };';
  const traversalProgram = (body) => program(
    "static void CheckName(string name) { }",
    `${names}\n${body}`,
  );
  const cases = [
    ["for (int i = 0; i < names.Length; i++) { CheckName(names[1]); }", "WRONG_ARRAY_INDEX"],
    ["for (int i = 0; i <= names.Length; i++) { CheckName(names[i]); }", "WRONG_LOOP_BOUNDS"],
    ["for (int i = 1; i < names.Length; i++) { CheckName(names[i]); }", "WRONG_LOOP_START"],
    ["for (int i = 0; i < names.Length; i--) { CheckName(names[i]); }", "WRONG_LOOP_UPDATE"],
    ["for (int i = 0; i < names.Length; i++) { }", "MISSING_METHOD_CALL"],
  ];
  for (const [body, expectedCode] of cases) {
    assert.equal(traversal(traversalProgram(body)).failure.code, expectedCode);
  }

  const fixedIndex = traversal(traversalProgram(
    "for (int i = 0; i < names.Length; i++) { CheckName(names[1]); }",
  ));
  assert.equal(fixedIndex.failure.metadata.loopVariable, "i");
  assert.equal(fixedIndex.failure.metadata.actualIndexExpression, "1");
  assert.equal(fixedIndex.failure.metadata.expectedIndexExpression, "i");

  const correct = traversal(traversalProgram(
    "for (int i = 0; i < names.Length; i++) { CheckName(names[i]); }",
  ));
  assert.equal(correct.isCorrect, true);
  assert.equal(correct.failure, null);
});
