import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";

const read = (relativePath) => fs.readFileSync(new URL(relativePath, import.meta.url), "utf8");

test("student next-step card uses the existing gameplay poster without changing progression logic", () => {
  const dashboard = read("./Components/Dashboard/Dashboard.jsx");
  const css = read("./Components/Dashboard/Dashboard.module.css");
  const progression = read("./Components/Dashboard/dashboardNextStep.js");

  assert.match(dashboard, /hero-gameplay\.png/);
  assert.match(dashboard, /NEXT_STEP_ARTWORK_STATES = new Set\(\["new", "ready", "blocked"\]\)/);
  assert.match(dashboard, /data-artwork-kind="fallback"/);
  assert.match(dashboard, /onError=\{\(\) => setUnavailable\(true\)\}/);
  assert.match(css, /grid-template-columns: minmax\(0, 1fr\) clamp\(260px, 30vw, 380px\)/);
  assert.match(css, /aspect-ratio: 1026 \/ 572/);
  assert.match(css, /image-rendering: pixelated/);
  assert.match(css, /@media \(max-width: 900px\)[\s\S]*?\.nextStepArtwork \{[\s\S]*?display: none/);
  assert.doesNotMatch(progression, /hero-gameplay|artwork|poster/i);
});

test("teacher analytics drawer keeps identification and close control outside its scroll body", () => {
  const page = read("./pages/teacher/TeacherAnalyticsPage.jsx");
  const css = read("./pages/teacher/TeacherAnalyticsPage.module.css");

  assert.match(page, /drawerHeader[\s\S]*?Close student details[\s\S]*?drawerBody/);
  assert.match(css, /\.drawer \{[^}]*overflow: hidden;[^}]*display: flex;[^}]*flex-direction: column/);
  assert.match(css, /\.drawerHeader \{[^}]*position: sticky;[^}]*top: 0;[^}]*z-index: 2;[^}]*background: #fff/);
  assert.match(css, /\.drawerHeader > div \{[^}]*min-width: 0/);
  assert.match(css, /\.drawerHeader h2 \{[^}]*overflow-wrap: anywhere/);
  assert.match(css, /\.drawerHeader button \{[^}]*flex: 0 0 auto;[^}]*width: 44px;[^}]*height: 44px/);
  assert.match(css, /\.drawerBody \{[^}]*overflow-y: auto;[^}]*overscroll-behavior: contain/);
});
