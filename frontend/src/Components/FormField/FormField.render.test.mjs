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

const { default: FormField } = await vite.ssrLoadModule("/src/Components/FormField/FormField.jsx");

test("associates a persistent label, helper, and error with a native control", () => {
  const html = renderToStaticMarkup(React.createElement(FormField, {
    id: "email",
    label: "Email address",
    required: true,
    helperText: "Use your school email.",
    error: "Enter a valid email address.",
    children: React.createElement("input", { type: "email", name: "email" }),
  }));

  assert.match(html, /for="email"/);
  assert.match(html, /id="email"/);
  assert.match(html, /required=""/);
  assert.match(html, /aria-invalid="true"/);
  assert.match(html, /aria-describedby="email-helper email-error"/);
  assert.match(html, /id="email-error" role="alert"/);
  assert.match(html, />Required</);
});

test("preserves existing descriptions and composes leading and trailing controls", () => {
  const html = renderToStaticMarkup(React.createElement(FormField, {
    id: "password",
    label: "Password",
    optional: true,
    leadingControl: React.createElement("span", null, "Key"),
    trailingControl: React.createElement("button", { type: "button", "aria-label": "Show password" }, "Show"),
    helperText: "At least 12 characters.",
    children: React.createElement("input", {
      type: "password",
      "aria-describedby": "password-policy",
    }),
  }));

  assert.match(html, /aria-describedby="password-policy password-helper"/);
  assert.match(html, /aria-label="Show password"/);
  assert.match(html, />Optional</);
  assert.match(html, />Key</);
});

test("disabled state is forwarded to the native control", () => {
  const html = renderToStaticMarkup(React.createElement(FormField, {
    label: "Class code",
    disabled: true,
    children: React.createElement("input", { name: "classCode" }),
  }));

  assert.match(html, /disabled=""/);
  assert.match(html, /id="sr-field-/);
});
