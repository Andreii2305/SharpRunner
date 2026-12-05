import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";

test("login and student registration use FormField with stable IDs and password controls", () => {
  const login = fs.readFileSync(new URL("./Components/LoginAndSignUp/LoginComp.jsx", import.meta.url), "utf8");
  const signup = fs.readFileSync(new URL("./Components/LoginAndSignUp/SignUpComp.jsx", import.meta.url), "utf8");
  assert.match(login, /<FormField[\s\S]*id="login-identifier"[\s\S]*label="Username or email"/);
  assert.match(login, /id="login-password"/);
  assert.match(login, /autoComplete="current-password"/);
  assert.match(login, /aria-label=\{showPassword \? "Hide password" : "Show password"\}/);
  assert.match(signup, /id="signup-email"/);
  assert.match(signup, /id="signup-password"/);
  assert.match(signup, /id="signup-confirm-password"/);
  assert.match(signup, /error=\{fieldErrors\.confirmPassword\}/);
});

test("mobile navigation retains role destinations behind an accessible More dialog", () => {
  const source = fs.readFileSync(new URL("./Components/SideBar/Sidebar.jsx", import.meta.url), "utf8");
  assert.match(source, /mobilePrimaryPaths/);
  assert.match(source, /aria-haspopup="dialog"/);
  assert.match(source, /<DialogShell/);
  for (const route of ["/leaderboards", "/classroom-feedback", "/teacher/lessons", "/teacher/assessments", "/teacher/announcements", "/teacher/settings", "/legal"]) {
    assert.ok(source.includes(route), `expected preserved route ${route}`);
  }
});

test("confirmed semantics and responsive containment remain encoded", () => {
  const game = fs.readFileSync(new URL("./pages/game/GamePage.jsx", import.meta.url), "utf8");
  const students = fs.readFileSync(new URL("./pages/teacher/TeacherStudentsPage.jsx", import.meta.url), "utf8");
  const app = fs.readFileSync(new URL("./App.jsx", import.meta.url), "utf8");
  const adminCss = fs.readFileSync(new URL("./pages/admin/AdminDashboardPage.module.css", import.meta.url), "utf8");
  const joinCss = fs.readFileSync(new URL("./pages/student/JoinClassPage.module.css", import.meta.url), "utf8");
  const developerCss = fs.readFileSync(new URL("./pages/developer/DeveloperPage.module.css", import.meta.url), "utf8");
  assert.match(game, /ariaLabel: `C# solution editor/);
  assert.match(students, /htmlFor="teacher-student-section-filter"/);
  assert.match(app, /Loading page\.\.\./);
  assert.match(app, /Loading level\.\.\./);
  assert.match(adminCss, /\.main \{ width:calc\(100% - 252px\); min-width:0;/);
  assert.match(adminCss, /\.tableWrap \{ width:100%; max-width:100%; min-width:0; box-sizing:border-box; overflow-x:auto;/);
  assert.match(joinCss, /max-width: 100%;\s+box-sizing: border-box;/);
  assert.match(developerCss, /max-width: 100%;\s+box-sizing: border-box;/);
});

test("targeted announcement, roster, history, and review overlays use DialogShell", () => {
  const dashboard = fs.readFileSync(new URL("./Components/Dashboard/Dashboard.jsx", import.meta.url), "utf8");
  const classes = fs.readFileSync(new URL("./pages/teacher/TeacherClassesPage.jsx", import.meta.url), "utf8");
  const detail = fs.readFileSync(new URL("./pages/teacher/TeacherClassDetailPage.jsx", import.meta.url), "utf8");
  assert.match(dashboard, /closeLabel="Close announcement"/);
  assert.match(classes, /ariaLabel={`Class roster for \$\{rosterModal\.className\}`}/);
  assert.match(detail, /ariaLabel={`Version history for \$\{historyLesson\.title\}`}/);
  assert.match(detail, /ariaLabel={`Submissions for \$\{reviewLesson\.title\}`}/);
});
