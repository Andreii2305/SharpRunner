import assert from "node:assert/strict";
import test from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createServer } from "vite";

const vite = await createServer({
  server: { middlewareMode: true },
  appType: "custom",
  optimizeDeps: { noDiscovery: true },
});
test.after(async () => vite.close());

const { default: DialogShell } = await vite.ssrLoadModule(
  "/src/Components/DialogShell/DialogShell.jsx",
);
const { acquireDocumentScrollLock } = await vite.ssrLoadModule(
  "/src/Components/DialogShell/dialogScrollLock.js",
);

test("closed dialogs render no modal content", () => {
  assert.equal(renderToStaticMarkup(React.createElement(DialogShell, { open: false, title: "Hidden" })), "");
});

test("open dialogs expose modal semantics and associated copy", () => {
  const html = renderToStaticMarkup(React.createElement(DialogShell, {
    open: true,
    title: "Delete lesson?",
    description: "This cannot be undone.",
    onRequestClose() {},
    children: React.createElement("button", { type: "button" }, "Delete"),
  }));

  assert.match(html, /role="dialog"/);
  assert.match(html, /aria-modal="true"/);
  assert.match(html, /aria-labelledby="sr-dialog-title-/);
  assert.match(html, /aria-describedby="sr-dialog-description-/);
  assert.match(html, /aria-label="Close dialog"/);
  assert.match(html, /Delete lesson\?/);
});

test("pending dialogs disable their generic close control", () => {
  const html = renderToStaticMarkup(React.createElement(DialogShell, {
    open: true,
    title: "Saving changes",
    dismissDisabled: true,
    onRequestClose() {},
  }));

  assert.match(html, /aria-label="Close dialog"[^>]*disabled=""/);
});

test("document scroll locks are reference counted and restore the prior value", () => {
  const ownerDocument = { body: { style: { overflow: "auto" } } };
  const releaseFirst = acquireDocumentScrollLock(ownerDocument);
  const releaseSecond = acquireDocumentScrollLock(ownerDocument);

  assert.equal(ownerDocument.body.style.overflow, "hidden");
  releaseFirst();
  assert.equal(ownerDocument.body.style.overflow, "hidden");
  releaseSecond();
  assert.equal(ownerDocument.body.style.overflow, "auto");
});
