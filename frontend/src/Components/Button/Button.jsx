import { forwardRef } from "react";
import styles from "./Button.module.css";

const Button = forwardRef(function Button({
  label,
  children,
  variant = "primary",
  size = "md",
  onClick,
  type = "button",
  disabled = false,
  loading = false,
  loadingLabel = "Loading…",
  className = "",
  ...buttonProps
}, ref) {
  const variantClass = styles[variant] ?? styles.primary;
  const sizeClass = styles[size] ?? styles.md;
  const visibleLabel = loading ? loadingLabel : label ?? children;

  return (
    <button
      ref={ref}
      type={type}
      className={`${styles.button} ${variantClass} ${sizeClass} ${className}`.trim()}
      onClick={onClick}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...buttonProps}
    >
      {loading ? <span className={styles.spinner} aria-hidden="true" /> : null}
      <span>{visibleLabel}</span>
    </button>
  );
});

export default Button;
