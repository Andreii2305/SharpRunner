import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

const root = path.resolve(import.meta.dirname);
const read = (relativePath) => fs.readFileSync(path.join(root, relativePath), "utf8");

test("teacher settings keeps one page heading and section-level card headings", () => {
  const source = read("pages/teacher/TeacherSettingsPage.jsx");
  const styles = read("pages/teacher/TeacherSettingsPage.module.css");

  assert.equal((source.match(/<h1/g) || []).length, 1);
  assert.match(source, /<h2>Teacher profile<\/h2>/);
  assert.match(source, /<h2>Change password<\/h2>/);
  assert.match(styles, /\.cardHeading h2/);
  assert.doesNotMatch(styles, /\.cardHeading h1/);
});

test("administrator feedback exposes its active view as the page heading", () => {
  const source = read("pages/admin/AdminFeedbackView.jsx");

  assert.match(source, /<h1>Feedback<\/h1>/);
  assert.doesNotMatch(source, /<h2>Feedback<\/h2>/);
});
