import React, { useState } from "react";
import styles from "./login.module.css";
import { FaGoogle } from "react-icons/fa";
import { FiEye, FiEyeOff } from "react-icons/fi";
import { Link } from "react-router-dom";
import FormField from "../FormField/FormField.jsx";
import AuthShell from "./AuthShell.jsx";

function LoginComp({ formData, handleChange, handleSubmit, onGoogleLogin, formError = "" }) {
  const [showPassword, setShowPassword] = useState(false);

  return (
    <AuthShell
      title="Sign in to SharpRunner"
      description="Continue your lessons, coding levels, and classroom work."
    >
        <button
          type="button"
          className={styles.googleButton}
          onClick={onGoogleLogin}
        >
          <FaGoogle aria-hidden="true" />
          <span>Continue with Google</span>
        </button>

        <div className={styles.authDivider}><span>or use your account</span></div>

        <form onSubmit={handleSubmit} className={styles.loginForm}>
          <FormField
            id="login-identifier"
            label="Username or email"
            required
            className={styles.authField}
          >
            <input
              type="text"
              name="identifier"
              value={formData.identifier}
              onChange={handleChange}
              autoComplete="username"
            />
          </FormField>

          <FormField
            id="login-password"
            label="Password"
            required
            className={styles.authField}
            trailingControl={(
              <button
                type="button"
                className={styles.passwordToggle}
                onClick={() => setShowPassword((visible) => !visible)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                aria-pressed={showPassword}
                title={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? <FiEyeOff aria-hidden="true" /> : <FiEye aria-hidden="true" />}
              </button>
            )}
          >
            <input
              type={showPassword ? "text" : "password"}
              name="password"
              value={formData.password}
              onChange={handleChange}
              autoComplete="current-password"
            />
          </FormField>

          {formError ? <p className={styles.formError} role="alert">{formError}</p> : null}

          <button type="submit" className={styles.loginBtn}>
            Sign in
          </button>

          <div className={styles.formFooter}>
            <Link to="/forgot-password" className={styles.forgotLink}>
              Forgot Password?
            </Link>
            <span className={styles.signupText}>
              New to SharpRunner? <Link to="/signup">Create an account</Link>
            </span>
          </div>
        </form>
    </AuthShell>
  );
}

export default LoginComp;
