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

const { default: Button } = await vite.ssrLoadModule("/src/Components/Button/Button.jsx");
const render = (props) => renderToStaticMarkup(React.createElement(Button, props));

test("preserves the legacy primary and outline API", () => {
  const primary = render({ label: "Run Code", type: "submit", variant: "primary", size: "sm" });
  const outline = render({ label: "Back to Map", variant: "outline", size: "md" });

  assert.match(primary, /type="submit"/);
  assert.match(primary, /Run Code/);
  assert.match(primary, /primary/);
  assert.match(primary, /sm/);
  assert.match(outline, /Back to Map/);
  assert.match(outline, /outline/);
  assert.match(outline, /md/);
});

test("loading exposes a visible status and prevents duplicate activation", () => {
  const html = render({ label: "Save", loading: true, loadingLabel: "Saving…" });

  assert.match(html, /aria-busy="true"/);
  assert.match(html, /disabled=""/);
  assert.match(html, /Saving…/);
  assert.doesNotMatch(html, />Save</);
});

test("supports semantic variants and child content without changing legacy props", () => {
  const secondary = render({ children: "Review", variant: "secondary" });
  const destructive = render({ label: "Delete", variant: "destructive", disabled: true });

  assert.match(secondary, /Review/);
  assert.match(secondary, /secondary/);
  assert.match(destructive, /Delete/);
  assert.match(destructive, /destructive/);
  assert.match(destructive, /disabled=""/);
});
