import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";

const read = (relativePath) => fs.readFileSync(new URL(relativePath, import.meta.url), "utf8");

test("authentication artwork preserves the complete gameplay frame", () => {
  const shell = read("./Components/LoginAndSignUp/AuthShell.jsx");
  const css = read("./Components/LoginAndSignUp/login.module.css");

  assert.match(shell, /heroGameplayPoster/);
  assert.match(shell, /width="1026"/);
  assert.match(shell, /height="572"/);
  assert.match(css, /\.productImage[\s\S]*height: auto/);
  assert.match(css, /\.productImage[\s\S]*object-fit: contain/);
  assert.doesNotMatch(css, /\.productImage[\s\S]{0,220}object-fit: cover/);
});

test("registration groups related fields without changing consent semantics", () => {
  const signup = read("./Components/LoginAndSignUp/SignUpComp.jsx");
  const css = read("./Components/LoginAndSignUp/login.module.css");

  assert.match(signup, /styles\.signupProviderRow/);
  assert.match(signup, /styles\.consentGrid/);
  assert.match(signup, /styles\.signupMeta/);
  assert.match(signup, /name="requiredAgreement"[\s\S]*required/);
  assert.match(signup, /name="researchConsent"/);
  assert.doesNotMatch(signup, /name="researchConsent"[\s\S]{0,180}\brequired\b/);
  assert.match(css, /\.fieldGrid[^{]*\{[^}]*align-items: start/);
  assert.match(css, /\.consentGrid[^{]*\{[^}]*grid-template-columns: repeat\(2/);
});

test("short desktop viewports compact naturally while mobile keeps scrolling", () => {
  const css = read("./Components/LoginAndSignUp/login.module.css");

  assert.match(css, /@media \(min-width: 861px\) and \(max-height: 820px\)/);
  assert.match(css, /@media \(min-width: 861px\) and \(max-height: 740px\)/);
  assert.match(css, /@media \(max-width: 860px\)[\s\S]*\.consentGrid \{ grid-template-columns: 1fr; \}/);
  assert.doesNotMatch(css, /\.authPage[\s\S]{0,180}overflow:\s*hidden/);
  assert.doesNotMatch(css, /transform:\s*scale/);
});
