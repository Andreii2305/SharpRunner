import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";

const read = (relativePath) => fs.readFileSync(new URL(relativePath, import.meta.url), "utf8");

test("student navigation stays legible across desktop and compact layouts", () => {
  const sidebar = read("./Components/SideBar/Sidebar.jsx");
  const css = read("./Components/SideBar/Sidebar.module.css");

  assert.match(sidebar, /"\/join-class": "Class"/);
  assert.match(sidebar, /aria-label=\{`\$\{role\} mobile navigation`\}/);
  assert.match(sidebar, /label: "Workspace"/);
  assert.match(sidebar, /label: "Support & Feedback"/);
  assert.match(sidebar, /aria-label=\{collapsed \? "Expand sidebar" : "Collapse sidebar"\}/);
  assert.match(css, /\.sidebar \{[\s\S]*?width: 240px;/);
  assert.match(css, /\.sidebar\.collapsed \{\s*width: 64px;/);
  assert.match(css, /grid-template-columns: repeat\(5, minmax\(0, 1fr\)\)/);
});

test("dashboard distinguishes gameplay metrics and exposes progress beside the next action", () => {
  const dashboard = read("./Components/Dashboard/Dashboard.jsx");
  const css = read("./Components/Dashboard/Dashboard.module.css");

  assert.match(dashboard, /aria-label="Game activity summary"/);
  assert.match(dashboard, /<dt>Game rank<\/dt>/);
  assert.match(dashboard, /progressDisplay\.countText/);
  assert.match(css, /\.nextStepProgress/);
  assert.match(css, /grid-template-columns: repeat\(2, minmax\(0, 1fr\)\)/);
});

test("leaderboard uses a single semantic summary and join class shares the student shell", () => {
  const leaderboard = read("./pages/student/StudentLeaderboardPage.jsx");
  const joinClass = read("./pages/student/JoinClassPage.jsx");
  const joinClassCss = read("./pages/student/JoinClassPage.module.css");

  assert.match(leaderboard, /<dl className=\{styles\.summaryBar\}/);
  assert.doesNotMatch(leaderboard, /styles\.summaryCard|styles\.eyebrow/);
  assert.match(joinClass, /<div className=\{styles\.shell\}>\s*<Sidebar \/>/);
  assert.match(joinClassCss, /font-family: var\(--sr-font-ui/);
  assert.doesNotMatch(joinClassCss, /linear-gradient/);
  assert.doesNotMatch(joinClassCss.match(/\.card \{[\s\S]*?\n\}/)?.[0] ?? "", /box-shadow/);
});

test("lesson index and reader adopt the shared typography without changing content logic", () => {
  const lessonIndexCss = read("./Components/LessonSection/LessonSection.module.css");
  const lessonReaderCss = read("./Components/BuiltInLessonRenderer.module.css");

  assert.match(lessonIndexCss, /font-family: var\(--sr-font-ui/);
  assert.match(lessonReaderCss, /font-family: var\(--sr-font-ui/);
  assert.match(lessonReaderCss, /var\(--sr-font-code/);
});
