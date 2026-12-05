import { Children, cloneElement, isValidElement, useId } from "react";
import styles from "./FormField.module.css";

const joinIds = (...values) => [...new Set(values
  .flatMap((value) => String(value ?? "").split(/\s+/))
  .filter(Boolean))]
  .join(" ") || undefined;

export default function FormField({
  id,
  label,
  required = false,
  optional = false,
  helperText,
  error,
  leadingControl,
  trailingControl,
  disabled = false,
  className = "",
  children,
}) {
  const generatedId = useId().replaceAll(":", "");
  const control = Children.only(children);

  if (!isValidElement(control)) {
    throw new TypeError("FormField requires one native form control child.");
  }

  const fieldId = id ?? control.props.id ?? `sr-field-${generatedId}`;
  const helperId = helperText ? `${fieldId}-helper` : undefined;
  const errorId = error ? `${fieldId}-error` : undefined;
  const describedBy = joinIds(control.props["aria-describedby"], helperId, errorId);
  const isDisabled = disabled || Boolean(control.props.disabled);
  const isRequired = required || Boolean(control.props.required);
  const isInvalid = Boolean(error) || control.props["aria-invalid"] === true
    || control.props["aria-invalid"] === "true";

  const composedControl = cloneElement(control, {
    id: fieldId,
    required: isRequired,
    disabled: isDisabled,
    "aria-describedby": describedBy,
    "aria-invalid": isInvalid || undefined,
    className: `${styles.control} ${control.props.className ?? ""}`.trim(),
  });

  return (
    <div
      className={`${styles.field} ${isInvalid ? styles.invalid : ""} ${isDisabled ? styles.disabled : ""} ${className}`.trim()}
    >
      <div className={styles.labelRow}>
        <label className={styles.label} htmlFor={fieldId}>{label}</label>
        {isRequired ? <span className={styles.requirement}>Required</span> : null}
        {!isRequired && optional ? <span className={styles.requirement}>Optional</span> : null}
      </div>
      <div className={styles.controlFrame}>
        {leadingControl ? <span className={styles.leading}>{leadingControl}</span> : null}
        {composedControl}
        {trailingControl ? <span className={styles.trailing}>{trailingControl}</span> : null}
      </div>
      {helperText ? <div className={styles.helper} id={helperId}>{helperText}</div> : null}
      {error ? <div className={styles.error} id={errorId} role="alert">{error}</div> : null}
    </div>
  );
}
