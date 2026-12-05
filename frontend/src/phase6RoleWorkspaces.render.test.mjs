import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const root = path.dirname(fileURLToPath(import.meta.url));
const read = (relative) => fs.readFileSync(path.join(root, relative), "utf8");

test("teacher workspaces expose semantic page headings and compact mobile monitoring summaries", () => {
  for (const file of [
    "pages/teacher/TeacherDashboardPage.jsx",
    "pages/teacher/TeacherClassesPage.jsx",
    "pages/teacher/TeacherStudentsPage.jsx",
    "pages/teacher/TeacherAnnouncementsPage.jsx",
  ]) {
    assert.match(read(file), /<h1 className=\{styles\.pageTitle\}>/);
  }
  const studentCss = read("pages/teacher/TeacherStudentsPage.module.css");
  assert.match(studentCss, /@media \(max-width: 600px\)[\s\S]*\.summaryGrid\s*\{\s*grid-template-columns:\s*repeat\(2,/);
});

test("lesson block fallbacks remain keyed when persisted block ids are unavailable", () => {
  const source = read("pages/teacher/OrderedTopicEditor.jsx");
  assert.match(source, /key=\{block\.id \|\| `\$\{topic\.id \?\? index\}-block-\$\{blockIndex\}`\}/);
});

test("administrator hierarchy uses one page heading and a compact bordered metric overview", () => {
  const source = read("pages/admin/AdminDashboardPage.jsx");
  const css = read("pages/admin/AdminDashboardPage.module.css");
  assert.match(source, /<h1>\{title\}<\/h1>/);
  assert.match(css, /\.overview\s*\{[^}]*border:1px solid var\(--line\)/);
  assert.match(css, /\.statGrid\s*\{[^}]*gap:0;/);
  assert.match(css, /@media \(max-width:430px\)[^{]*\{[^}]*\.statGrid\s*\{\s*grid-template-columns:repeat\(2,/);
  assert.doesNotMatch(css, /\.sidebar\s*\{[^}]*linear-gradient/);
});

test("developer status messaging and restrained dark workspace presentation remain explicit", () => {
  const source = read("pages/developer/DeveloperPage.jsx");
  const css = read("pages/developer/DeveloperPage.module.css");
  assert.match(source, /className=\{styles\.success\} role="status" aria-live="polite"/);
  assert.match(source, /className=\{styles\.error\} role="alert"/);
  assert.doesNotMatch(css, /radial-gradient/);
  assert.doesNotMatch(css, /translateY\(-1px\)/);
  assert.match(css, /\.form input\s*\{[\s\S]*?min-height:\s*44px;/);
});
