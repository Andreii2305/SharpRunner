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

const { default: ConfirmModal } = await vite.ssrLoadModule("/src/Components/ConfirmModal/ConfirmModal.jsx");
const render = (props) => renderToStaticMarkup(React.createElement(ConfirmModal, props));

test("preserves ConfirmModal copy, actions, and accessible labeling", () => {
  const html = render({
    open: true,
    title: "Archive classroom?",
    message: "Students will no longer be able to join.",
    confirmLabel: "Archive",
    cancelLabel: "Keep active",
    danger: true,
    onConfirm() {},
    onCancel() {},
  });

  assert.match(html, /role="dialog"/);
  assert.match(html, /aria-labelledby="confirm-modal-title-/);
  assert.match(html, /Archive classroom\?/);
  assert.match(html, /Students will no longer be able to join/);
  assert.match(html, />Archive</);
  assert.match(html, />Keep active</);
});

test("pending confirmation disables both existing actions", () => {
  const html = render({ open: true, confirmDisabled: true, onConfirm() {}, onCancel() {} });
  assert.equal((html.match(/disabled=""/g) ?? []).length, 2);
});

test("closed confirmation renders nothing", () => {
  assert.equal(render({ open: false }), "");
});
