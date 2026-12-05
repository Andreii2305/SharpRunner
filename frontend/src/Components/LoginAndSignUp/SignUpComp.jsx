import React, { useState } from "react";
import styles from "./login.module.css";
import { FaGoogle } from "react-icons/fa";
import { FiEye, FiEyeOff } from "react-icons/fi";
import { Link } from "react-router-dom";
import FormField from "../FormField/FormField.jsx";
import AuthShell from "./AuthShell.jsx";

function SignUpComp({
  formData,
  handleChange,
  handleSubmit,
  onGoogleLogin,
  isSubmitting,
  fieldErrors = {},
  formError = "",
}) {
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  return (
    <AuthShell
      wide
      title="Create your student account"
      description="Set up your account to join a classroom and begin learning C#."
    >
        <div className={styles.signupProviderRow}>
          <p className={styles.signupNotice}>
            Teacher and admin accounts are created by system administrators.
          </p>

          <button
            type="button"
            className={styles.googleButton}
            onClick={onGoogleLogin}
            disabled={isSubmitting}
          >
            <FaGoogle aria-hidden="true" />
            <span>Continue with Google</span>
          </button>
        </div>

        <div className={styles.authDivider}><span>or create an account with email</span></div>

        <form
          onSubmit={handleSubmit}
          className={`${styles.loginForm} ${styles.signupForm}`}
          aria-busy={isSubmitting}
        >
          <div className={styles.fieldGrid}>
          <FormField id="signup-first-name" label="First name" required error={fieldErrors.firstName} className={styles.authField}>
            <input
              type="text"
              name="firstName"
              value={formData.firstName}
              onChange={handleChange}
              autoComplete="given-name"
            />
          </FormField>
          <FormField id="signup-last-name" label="Last name" required error={fieldErrors.lastName} className={styles.authField}>
            <input
              type="text"
              name="lastName"
              value={formData.lastName}
              onChange={handleChange}
              autoComplete="family-name"
            />
          </FormField>
          </div>
          <div className={styles.fieldGrid}>
          <FormField id="signup-username" label="Username" required error={fieldErrors.username} className={styles.authField}>
            <input
              type="text"
              name="username"
              value={formData.username}
              onChange={handleChange}
              autoComplete="username"
            />
          </FormField>

          <FormField id="signup-email" label="Email" required error={fieldErrors.email} className={styles.authField}>
            <input
              type="email"
              name="email"
              value={formData.email}
              onChange={handleChange}
              autoComplete="email"
            />
          </FormField>
          </div>

          <div className={styles.fieldGrid}>
          <FormField
            id="signup-password"
            label="Password"
            required
            helperText="Use at least 6 characters."
            error={fieldErrors.password}
            className={styles.authField}
            trailingControl={(
              <button type="button" className={styles.passwordToggle} onClick={() => setShowPassword((visible) => !visible)} aria-label={showPassword ? "Hide password" : "Show password"} aria-pressed={showPassword} title={showPassword ? "Hide password" : "Show password"}>
                {showPassword ? <FiEyeOff aria-hidden="true" /> : <FiEye aria-hidden="true" />}
              </button>
            )}
          >
            <input
              type={showPassword ? "text" : "password"}
              name="password"
              value={formData.password}
              onChange={handleChange}
              autoComplete="new-password"
              minLength={6}
            />
          </FormField>

          <FormField
            id="signup-confirm-password"
            label="Confirm password"
            required
            error={fieldErrors.confirmPassword}
            className={styles.authField}
            trailingControl={(
              <button type="button" className={styles.passwordToggle} onClick={() => setShowConfirmPassword((visible) => !visible)} aria-label={showConfirmPassword ? "Hide confirm password" : "Show confirm password"} aria-pressed={showConfirmPassword} title={showConfirmPassword ? "Hide confirm password" : "Show confirm password"}>
                {showConfirmPassword ? <FiEyeOff aria-hidden="true" /> : <FiEye aria-hidden="true" />}
              </button>
            )}
          >
            <input
              type={showConfirmPassword ? "text" : "password"}
              name="confirmPassword"
              value={formData.confirmPassword}
              onChange={handleChange}
              autoComplete="new-password"
              minLength={6}
            />
          </FormField>
          </div>

          <div className={styles.consentGrid}>
            <div className={styles.agreementGroup}>
              <div className={styles.checkboxRow}>
                <input
                  id="requiredAgreement"
                  type="checkbox"
                  name="requiredAgreement"
                  checked={formData.requiredAgreement}
                  onChange={handleChange}
                  required
                />
                <div>
                  <label htmlFor="requiredAgreement">I have read and agree to the </label>
                  <Link to="/terms" target="_blank" rel="noreferrer">Terms &amp; Conditions<span className={styles.srOnly}> (opens in a new tab)</span></Link>
                  <span> and acknowledge the </span>
                  <Link to="/privacy-policy" target="_blank" rel="noreferrer">Privacy Policy<span className={styles.srOnly}> (opens in a new tab)</span></Link>
                  <span>.</span>
                </div>
              </div>
            </div>

            <fieldset className={styles.researchGroup}>
              <legend>Optional research participation</legend>
              <div className={styles.checkboxRow}>
                <input
                  id="researchConsent"
                  type="checkbox"
                  name="researchConsent"
                  checked={formData.researchConsent}
                  onChange={handleChange}
                />
                <label htmlFor="researchConsent">I voluntarily consent to the use of my de-identified learning activity and learning-preference data for academic research and evaluation of SharpRunner.</label>
              </div>
              <p>This is optional. Declining does not affect account creation or normal SharpRunner features.</p>
            </fieldset>
          </div>

          {formError ? <p className={styles.formError} role="alert">{formError}</p> : null}

          <button
            type="submit"
            className={styles.loginBtn}
            disabled={isSubmitting}
          >
            {isSubmitting ? "Creating account..." : "Create account"}
          </button>

          <div className={styles.signupMeta}>
            <div className={styles.formFooter}>
              <span className={styles.signupText}>
                Already have an account? <Link to="/login">Sign in</Link>
              </span>
            </div>
            <p className={styles.googlePolicyNotice}>New Google users review the same required Terms and Privacy notice before entering SharpRunner.</p>
          </div>
        </form>
    </AuthShell>
  );
}

export default SignUpComp;
