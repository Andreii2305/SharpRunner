import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";

const read = (relativePath) => fs.readFileSync(new URL(relativePath, import.meta.url), "utf8");

test("login and signup share the product-auth shell without changing submission handlers", () => {
  const shell = read("./Components/LoginAndSignUp/AuthShell.jsx");
  const login = read("./Components/LoginAndSignUp/LoginComp.jsx");
  const signup = read("./Components/LoginAndSignUp/SignUpComp.jsx");
  assert.match(shell, /heroGameplayPoster/);
  assert.match(shell, /Learn C# through play\./);
  assert.match(shell, /<main className=\{styles\.authPage\}>/);
  assert.match(login, /<AuthShell/);
  assert.match(login, /Continue with Google/);
  assert.match(login, /<form onSubmit=\{handleSubmit\}/);
  assert.match(signup, /<AuthShell[\s\S]*wide/);
  assert.match(signup, /Create your student account/);
  assert.match(signup, /aria-busy=\{isSubmitting\}/);
});

test("public auth surfaces use the shared design tokens and responsive containment", () => {
  const authCss = read("./Components/LoginAndSignUp/login.module.css");
  const recoveryCss = read("./pages/auth/PasswordRecoveryPage.module.css");
  const verificationCss = read("./pages/auth/EmailVerificationPage.module.css");
  for (const css of [authCss, recoveryCss, verificationCss]) {
    assert.match(css, /--sr-color-canvas/);
    assert.match(css, /--sr-color-action-primary/);
    assert.match(css, /focus-visible/);
  }
  assert.match(authCss, /@media \(max-width: 860px\)/);
  assert.match(authCss, /@media \(max-width: 560px\)/);
  assert.match(authCss, /grid-template-columns: 1fr/);
  assert.doesNotMatch(authCss, /radial-gradient/);
});

test("landing refinements preserve routes while reducing decorative styling", () => {
  const landing = read("./Components/LandingPage/LandingPage.jsx");
  const landingCss = read("./Components/LandingPage/LandingPage.module.css");
  assert.match(landing, /to=\{startRoute\}/);
  assert.match(landing, /to=\{joinRoute\}/);
  assert.doesNotMatch(landing, /Begin your next level/);
  assert.doesNotMatch(landingCss, /radial-gradient/);
  assert.doesNotMatch(landingCss, /translateY\(-2px\)/);
});
