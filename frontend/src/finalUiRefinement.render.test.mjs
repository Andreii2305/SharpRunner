import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";

const read = (relativePath) => fs.readFileSync(new URL(relativePath, import.meta.url), "utf8");

test("shared role navigation is grouped, expanded by default, and explicitly collapsible", () => {
  const sidebar = read("./Components/SideBar/Sidebar.jsx");
  const css = read("./Components/SideBar/Sidebar.module.css");

  for (const label of ["Workspace", "Learning", "Support & Feedback", "Account"]) {
    assert.ok(sidebar.includes(`label: "${label}"`), `missing navigation group ${label}`);
  }
  assert.match(sidebar, /localStorage\.setItem\(`sharprunner-sidebar-\$\{role\}`/);
  assert.match(sidebar, /aria-current=\{isActive\(to\) \? "page" : undefined\}/);
  assert.match(sidebar, /aria-label=\{collapsed \? "Expand sidebar" : "Collapse sidebar"\}/);
  assert.match(css, /\.sidebar \{[\s\S]*?width: 240px;/);
  assert.match(css, /\.sidebar\.collapsed \{\s*width: 64px;/);
  assert.doesNotMatch(css, /\.sidebar:hover[\s\S]{0,80}width:/);
});

test("fullscreen gate names the required action explicitly", () => {
  const gate = read("./pages/game/GameFullscreenGate.jsx");

  assert.match(gate, /Enter fullscreen to continue\./);
  assert.match(gate, /: "Enter fullscreen"/);
  assert.match(gate, /Try fullscreen again/);
  assert.match(gate, /Leave level/);
});

test("short desktop registration and mobile analytics controls stay contained", () => {
  const authCss = read("./Components/LoginAndSignUp/login.module.css");
  const analyticsCss = read("./pages/teacher/TeacherAnalyticsPage.module.css");

  assert.match(authCss, /\.authShellWide \{[^}]*grid-template-columns: minmax\(300px, \.65fr\) minmax\(0, 1\.35fr\)/);
  assert.match(analyticsCss, /@media \(max-width: 700px\)[\s\S]*?\.analyticsHeader \{[^}]*flex-direction: column/);
  assert.match(analyticsCss, /\.analyticsHeader > \.interactiveOnly \{[^}]*flex-wrap: wrap/);
});
