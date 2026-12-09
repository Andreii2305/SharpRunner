import { readFileSync, existsSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const require = createRequire(import.meta.url);
const configPath = resolve(root, "src/pages/game/levels/levelConfigs.js");
const source = readFileSync(configPath, "utf8");
const configuredLevels = [...source.matchAll(/levelNumber:\s*(\d+)/g)].map((match) => Number(match[1]));
const uniqueLevels = new Set(configuredLevels);
const combinedCurriculumLevels = new Set([25]); // Level 24 intentionally covers curriculum levels 24-25.
const missing = Array.from({ length: 30 }, (_, index) => index + 1).filter(
  (level) => !uniqueLevels.has(level) && !combinedCurriculumLevels.has(level),
);
const duplicateLevels = configuredLevels.filter(
  (level, index) => configuredLevels.indexOf(level) !== index,
);
const sceneImports = [...source.matchAll(/import\s+\w+\s+from\s+"(\.\.\/scenes\/[^"]+)"/g)]
  .map((match) => resolve(root, "src/pages/game/levels", `${match[1]}.js`));
const sceneImportByName = new Map(
  [...source.matchAll(/import\s+(\w+)\s+from\s+"(\.\.\/scenes\/[^"]+)"/g)]
    .map((match) => [match[1], resolve(root, "src/pages/game/levels", `${match[2]}.js`)]),
);
const configuredSceneNames = [...source.matchAll(/^    scene:\s+(\w+),$/gm)].map((match) => match[1]);
const configuredSceneSources = configuredSceneNames.map((name) => ({
  name,
  path: sceneImportByName.get(name),
  source: readFileSync(sceneImportByName.get(name), "utf8"),
}));
const scenesWithoutTerminalOutcomes = configuredSceneSources.filter(({ source: sceneSource }) =>
  !/status:\s*"success"/.test(sceneSource) || !/status:\s*"failure"/.test(sceneSource),
);
const missingScenes = sceneImports.filter((path) => !existsSync(path));
const sceneSources = sceneImports
  .filter((path) => existsSync(path))
  .map((path) => ({ path, source: readFileSync(path, "utf8") }));
const viewportDerivedWorlds = sceneSources.filter(({ source: sceneSource }) =>
  /offsetY\s*=\s*this\.scale\.height\s*-\s*(?:this\.)?map\.heightInPixels/.test(sceneSource),
);
const viewportDerivedCameraBounds = sceneSources.filter(({ source: sceneSource }) =>
  /setBounds\([^)]*this\.scale\.height/.test(sceneSource),
);
const missingMapBounds = sceneSources.filter(({ source: sceneSource }) =>
  !/setBounds\(/.test(sceneSource)
  || (!/setBounds\([^)]*map\.heightInPixels/.test(sceneSource)
    && !/worldHeight\s*=\s*map\?\.heightInPixels/.test(sceneSource)),
);
const missingMapAssets = sceneSources.flatMap(({ path, source: sceneSource }) =>
  [...sceneSource.matchAll(/\$\{ASSET_BASE\}\/maps\/([^"`]+\.tmj)/g)]
    .map((match) => resolve(root, "public/game/assets/maps", match[1]))
    .filter((mapPath) => !existsSync(mapPath))
    .map((mapPath) => `${path} -> ${mapPath}`),
);
const taskHeadings = [...source.matchAll(/^      title: "Your Task",$/gm)].length;
const importantReminders = [...source.matchAll(/^      important: /gm)].length;
const successDescriptions = [...source.matchAll(/^      success: /gm)].length;
const incompleteInstructionStructures = [
  ["Your Task headings", taskHeadings],
  ["Important reminders", importantReminders],
  ["Success descriptions", successDescriptions],
].filter(([, count]) => count !== uniqueLevels.size);
const progressKeyPrefixes = new Map([
  ["LESSON_KEY", "tutorial"],
  ["ARRAYS_LESSON_KEY", "arrays"],
  ["METHODS_LESSON_KEY", "functions"],
  ["FUNCTIONS_ARRAYS_LESSON_KEY", "functions-with-arrays"],
  ["FINAL_LESSON_KEY", "final"],
]);
const configuredProgressKeys = [...source.matchAll(/progressKey:\s*`\$\{(\w+)\}-level-(\d+)`/g)]
  .map((match) => `${progressKeyPrefixes.get(match[1])}-level-${match[2]}`);
const { DEFAULT_LEVEL_PROGRESS, PLAYABLE_LEVEL_KEYS } = require(
  resolve(root, "../backend/src/constants/progressDefaults.js"),
);
const progressMappingMismatch =
  configuredProgressKeys.length !== PLAYABLE_LEVEL_KEYS.length
  || configuredProgressKeys.some((key, index) => key !== PLAYABLE_LEVEL_KEYS[index]);
const sharedCurriculumMappingValid =
  /mapLevelLabel:\s*"24-25"/.test(source)
  && configuredProgressKeys.includes("functions-level-11")
  && !configuredProgressKeys.includes("functions-level-12")
  && DEFAULT_LEVEL_PROGRESS.some(({ levelKey }) => levelKey === "functions-level-12");

if (
  missing.length ||
  duplicateLevels.length ||
  missingScenes.length ||
  viewportDerivedWorlds.length ||
  viewportDerivedCameraBounds.length ||
  missingMapBounds.length ||
  missingMapAssets.length ||
  incompleteInstructionStructures.length ||
  scenesWithoutTerminalOutcomes.length ||
  progressMappingMismatch ||
  !sharedCurriculumMappingValid
) {
  if (missing.length) console.error(`Missing levels: ${missing.join(", ")}`);
  if (duplicateLevels.length) console.error(`Duplicate levels: ${duplicateLevels.join(", ")}`);
  if (missingScenes.length) console.error(`Missing scenes:\n${missingScenes.join("\n")}`);
  if (viewportDerivedWorlds.length) console.error(`Viewport-derived world coordinates:\n${viewportDerivedWorlds.map(({ path }) => path).join("\n")}`);
  if (viewportDerivedCameraBounds.length) console.error(`Viewport-derived camera bounds:\n${viewportDerivedCameraBounds.map(({ path }) => path).join("\n")}`);
  if (missingMapBounds.length) console.error(`Scenes without map-height camera bounds:\n${missingMapBounds.map(({ path }) => path).join("\n")}`);
  if (missingMapAssets.length) console.error(`Missing scene map assets:\n${missingMapAssets.join("\n")}`);
  if (scenesWithoutTerminalOutcomes.length) {
    console.error(`Scenes without both terminal success and failure outcomes:\n${scenesWithoutTerminalOutcomes.map(({ path }) => path).join("\n")}`);
  }
  if (progressMappingMismatch) console.error("Playable route order does not match backend PLAYABLE_LEVEL_KEYS.");
  if (!sharedCurriculumMappingValid) console.error("The shared Methods 11-12 scene is not mapped to the expected curriculum progress rows.");
  for (const [label, count] of incompleteInstructionStructures) {
    console.error(`${label}: expected ${uniqueLevels.size}, found ${count}`);
  }
  process.exitCode = 1;
} else {
  console.log(`Level audit passed: ${uniqueLevels.size} routes cover levels 1-30 (Level 24 covers curriculum levels 24-25), match all ${PLAYABLE_LEVEL_KEYS.length} backend playable progress keys, and every configured scene has terminal success and failure outcomes. ${sceneImports.length} scene modules also have stable map-space camera contracts, existing map assets, and complete Goal / Your Task / Important / Success instructions.`);
}
