import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";

const read = (relativePath) => fs.readFileSync(new URL(relativePath, import.meta.url), "utf8");

test("gameplay header groups level identity, session status, and safe actions", () => {
  const page = read("./pages/game/GamePage.jsx");
  const css = read("./pages/game/GamePage.module.css");

  assert.match(page, /className=\{styles\.sessionStatus\} aria-label="Level session status"/);
  assert.match(page, /className=\{styles\.headerActions\}/);
  assert.match(page, /<span>Tab changes<\/span>/);
  assert.match(css, /grid-template-columns: minmax\(220px, 1fr\) auto auto/);
});

test("editor identity and run feedback remain explicit and accessible", () => {
  const page = read("./pages/game/GamePage.jsx");
  const css = read("./pages/game/GamePage.module.css");

  assert.match(page, /className=\{styles\.editorLabel\}>Code editor<\/span>/);
  assert.match(page, /className=\{styles\.editorLanguage\}>C#<\/strong>/);
  assert.match(page, /className=\{styles\.editorBody\}/);
  assert.match(page, /aria-label="Run feedback"/);
  assert.match(css, /\.resultBanner \{[\s\S]*?min-height: 42px/);
});

test("short-landscape panels fill the available viewport without remounting their tools", () => {
  const page = read("./pages/game/GamePage.jsx");
  const css = read("./pages/game/GamePage.module.css");

  assert.match(css, /@media \(max-width: 820px\) and \(orientation: portrait\), \(max-height: 500px\) and \(orientation: landscape\)/);
  assert.match(css, /\.gameContainer \{[\s\S]*?height: 100dvh;[\s\S]*?overflow: hidden;/);
  assert.match(css, /\.editorPanel\.mobilePanelActive \{ height: 100%; min-height: 0; \}/);
  assert.match(css, /\.phaserCanvasRoot\.mobilePanelActive \{[\s\S]*?height: 100%;/);
  assert.match(css, /\.mobilePanelInactive \{[\s\S]*?visibility: hidden;[\s\S]*?pointer-events: none;/);
  assert.doesNotMatch(css, /\.mobilePanelInactive \{ display: none; \}/);
  assert.match(page, /inert=\{isMobile && activeMobileTab !== "game" \? true : undefined\}/);
  assert.match(page, /<Game[\s\S]*?scene=\{levelConfig\.scene\}[\s\S]*?paused=\{!fullscreenState\.gameplayPermitted \|\| isPortraitGameBlocked\}/);
  assert.match(page, /<Editor[\s\S]*?value=\{code\}[\s\S]*?onChange=\{updateCode\}[\s\S]*?onMount=\{handleEditorMount\}/);
});

test("task hierarchy uses the existing learning content without changing instructions", () => {
  const page = read("./pages/game/GamePage.jsx");
  const css = read("./pages/game/GamePage.module.css");

  assert.match(page, /className=\{`\$\{styles\.card\} \$\{styles\.taskCard\}`\}/);
  assert.match(page, /<h3>\{goalTitle\}<\/h3>/);
  assert.match(page, /<h3>\{instructionTitle\}<\/h3>/);
  assert.match(css, /\.taskCard \{ border-top: 3px solid #26547c; \}/);
});
