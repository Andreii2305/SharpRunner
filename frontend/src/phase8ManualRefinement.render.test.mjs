import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createServer } from "vite";

globalThis.localStorage = { getItem() { return null; }, setItem() {}, removeItem() {} };

const vite = await createServer({
  server: { middlewareMode: true }, appType: "custom", optimizeDeps: { noDiscovery: true },
  ssr: { noExternal: ["@monaco-editor/react"] },
  plugins: [{
    name: "phase-8-editor-stub", enforce: "pre",
    resolveId(id) { return id === "@monaco-editor/react" ? "\0phase-8-editor-stub" : null; },
    load(id) { return id === "\0phase-8-editor-stub" ? 'import React from "react"; export default function Editor() { return React.createElement("div"); }' : null; },
  }],
});
test.after(async () => vite.close());

const admin = await vite.ssrLoadModule("/src/pages/admin/AdminDashboardPage.jsx");
const { default: AdminDrawerShell } = await vite.ssrLoadModule("/src/pages/admin/AdminDrawerShell.jsx");
const { AdminFeedbackContent } = await vite.ssrLoadModule("/src/pages/admin/AdminFeedbackView.jsx");
const { INITIAL_ADMIN_FEEDBACK_STATE } = await vite.ssrLoadModule("/src/pages/admin/adminFeedbackState.js");
const { canInviteTeacherFromView, mergeAdminContentDetail, placementRecordLabel, testimonialEmptyText } = await vite.ssrLoadModule("/src/pages/admin/adminPhase8Presentation.js");
const { default: TeacherInviteModal } = await vite.ssrLoadModule("/src/Components/TeacherInviteModal/TeacherInviteModal.jsx");

test("administrator navigation is grouped and exposes one current destination", () => {
  const html = renderToStaticMarkup(React.createElement(admin.Sidebar, {
    open: true, activeView: "students", selectView() {}, close() {}, signOut() {},
    adminUser: { firstName: "Synthetic" }, navigationLocked: false,
  }));
  assert.equal((html.match(/aria-current="page"/g) || []).length, 1);
  for (const group of ["Overview", "Account management", "Learning management", "Platform management"]) assert.match(html, new RegExp(group));
  for (const label of ["Dashboard", "Users", "Teachers", "Students", "Classrooms", "Content", "Feedback", "Audit Logs", "System Status", "Legal &amp; Privacy"]) assert.match(html, new RegExp(label));
});

test("teacher invitation action is retained only on Users and Teachers", () => {
  assert.equal(canInviteTeacherFromView("users"), true);
  assert.equal(canInviteTeacherFromView("teachers"), true);
  assert.equal(canInviteTeacherFromView("students"), false);
});

test("admin cleanup cancels pending work without permanently disposing Strict Mode controllers", () => {
  const source = fs.readFileSync(new URL("./pages/admin/AdminDashboardPage.jsx", import.meta.url), "utf8");
  assert.match(source, /builtInCatalogueRequests\.deactivate\(\)/);
  assert.match(source, /builtInLessonDetail\.cancel\(\)/);
  assert.match(source, /lessonViewer\.close\(\{ restoreFocus: false \}\)/);
  assert.match(source, /lessonDownloads\.invalidate\(\)/);
  assert.doesNotMatch(source, /builtInCatalogueRequests\.dispose\(\)/);
});

test("content detail preserves the authoritative list owner without inventing classroom ownership", () => {
  const merged = mergeAdminContentDetail({ content: { id: 3, classroom: null } }, { owner: { firstName: "Maya", lastName: "Santos" } });
  assert.deepEqual(merged.content.owner, { firstName: "Maya", lastName: "Santos" });
  assert.equal(merged.content.classroom, null);
  const html = renderToStaticMarkup(React.createElement(admin.DetailPanel, { detail: { type: "content", ...merged }, onClose() {} }));
  assert.match(html, /Owner/);
  assert.match(html, /Maya Santos/);
  assert.doesNotMatch(html, />Teacher</);
});

test("shared admin drawer exposes modal semantics and a persistent header/body structure", () => {
  const html = renderToStaticMarkup(React.createElement(AdminDrawerShell, { context: "Account detail", title: "Synthetic Student", onClose() {} }, React.createElement("p", null, "Details")));
  assert.match(html, /role="dialog"/);
  assert.match(html, /aria-modal="true"/);
  assert.match(html, /aria-labelledby="[^\"]+"/);
  assert.match(html, /Close details/);
  assert.match(html, /detailPanelHeader/);
  assert.match(html, /detailPanelBody/);
  const css = fs.readFileSync(new URL("./pages/admin/AdminDashboardPage.module.css", import.meta.url), "utf8");
  assert.match(css, /\.detailPanelBody[^}]*overflow-y:auto/);
  assert.match(css, /last-child:nth-child\(odd\)[^{]*\{[^}]*grid-column:1 \/ -1/);
});

test("lesson placement copy handles singular and plural records", () => {
  assert.equal(placementRecordLabel(0), "0 placement records");
  assert.equal(placementRecordLabel(1), "1 placement record");
  assert.equal(placementRecordLabel(2), "2 placement records");
});

test("testimonial empty states distinguish an empty queue from a filtered result", () => {
  assert.equal(testimonialEmptyText("all"), "No testimonials have been submitted for moderation.");
  assert.equal(testimonialEmptyText("pending"), "No pending testimonials match this filter.");
  const renderEmpty = (queueFilter) => renderToStaticMarkup(React.createElement(AdminFeedbackContent, {
    state: { ...INITIAL_ADMIN_FEEDBACK_STATE, section: "testimonials", queueFilter, queueStatus: "success", queueTotal: 0, queueTotalPages: 1, testimonials: [] },
    controller: {},
  }));
  assert.match(renderEmpty("all"), /No testimonials have been submitted for moderation/);
  assert.match(renderEmpty("pending"), /No pending testimonials match this filter/);
});

test("teacher invitation uses the shared dialog and preserves every required field", () => {
  const html = renderToStaticMarkup(React.createElement(TeacherInviteModal, { isSubmitting: false, errorMessage: "", onInvite() {}, onClose() {} }));
  assert.match(html, /data-dialog-shell/);
  assert.match(html, /Invite a Teacher/);
  for (const name of ["firstName", "lastName", "username", "email", "password"]) assert.match(html, new RegExp(`name="${name}"`));
  assert.match(html, /form="teacher-invite-form"/);
});
