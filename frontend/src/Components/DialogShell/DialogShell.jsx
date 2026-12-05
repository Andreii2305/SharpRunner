import { useEffect, useId, useRef } from "react";
import { createPortal } from "react-dom";
import {
  focusDialog,
  handleDialogKeyDown,
  requestDialogDismiss,
  restoreDialogFocus,
} from "../../utils/dialogFocus.js";
import { acquireDocumentScrollLock } from "./dialogScrollLock.js";
import styles from "./DialogShell.module.css";

const classes = (...values) => values.filter(Boolean).join(" ");

export default function DialogShell({
  open = false,
  title,
  description,
  children,
  footer,
  role = "dialog",
  ariaLabel,
  labelledBy,
  describedBy,
  onRequestClose,
  dismissDisabled = false,
  closeOnEscape = true,
  closeOnBackdrop = true,
  showCloseButton = true,
  closeLabel = "Close dialog",
  initialFocusRef,
  portalTarget,
  restoreFocusOnClose = true,
  size = "md",
  backdropClassName = "",
  panelClassName = "",
  bodyClassName = "",
  unstyled = false,
}) {
  const generatedId = useId().replaceAll(":", "");
  const titleId = title ? `sr-dialog-title-${generatedId}` : undefined;
  const descriptionId = description ? `sr-dialog-description-${generatedId}` : undefined;
  const dialogRef = useRef(null);
  const closeRef = useRef(null);
  const onRequestCloseRef = useRef(onRequestClose);
  const dismissDisabledRef = useRef(dismissDisabled);
  const closeOnEscapeRef = useRef(closeOnEscape);
  const restoreFocusRef = useRef(restoreFocusOnClose);
  const initialFocusRefRef = useRef(initialFocusRef);

  onRequestCloseRef.current = onRequestClose;
  dismissDisabledRef.current = dismissDisabled;
  closeOnEscapeRef.current = closeOnEscape;
  restoreFocusRef.current = restoreFocusOnClose;
  initialFocusRefRef.current = initialFocusRef;

  useEffect(() => {
    if (!open || typeof document === "undefined") return undefined;

    const ownerDocument = dialogRef.current?.ownerDocument ?? document;
    const previousFocus = ownerDocument.activeElement;
    const releaseScrollLock = acquireDocumentScrollLock(ownerDocument);
    const preferredControl = initialFocusRefRef.current?.current ?? closeRef.current;
    focusDialog(dialogRef.current, preferredControl);

    const onKeyDown = (event) => {
      const escapeIsBlocked = event.key === "Escape"
        && (!closeOnEscapeRef.current || typeof onRequestCloseRef.current !== "function");
      handleDialogKeyDown({
        event,
        dialog: dialogRef.current,
        disabled: dismissDisabledRef.current || escapeIsBlocked,
        onDismiss: () => onRequestCloseRef.current?.(),
      });
    };

    ownerDocument.addEventListener("keydown", onKeyDown);
    return () => {
      ownerDocument.removeEventListener("keydown", onKeyDown);
      releaseScrollLock();
      if (restoreFocusRef.current) restoreDialogFocus(previousFocus);
    };
  }, [open]);

  useEffect(() => {
    if (open && dismissDisabled) focusDialog(dialogRef.current);
  }, [dismissDisabled, open]);

  if (!open) return null;

  const canRequestClose = typeof onRequestClose === "function";
  const requestClose = () => requestDialogDismiss({
    disabled: dismissDisabled || !canRequestClose,
    onDismiss: onRequestClose,
  });
  const onBackdropClick = (event) => {
    if (event.target !== event.currentTarget || !closeOnBackdrop) return;
    requestClose();
  };
  const resolvedLabelledBy = labelledBy ?? titleId;
  const resolvedDescribedBy = [describedBy, descriptionId].filter(Boolean).join(" ") || undefined;
  const content = (
    <div
      className={classes(!unstyled && styles.backdrop, backdropClassName)}
      onClick={onBackdropClick}
      data-dialog-backdrop=""
    >
      <section
        ref={dialogRef}
        className={classes(!unstyled && styles.dialog, !unstyled && styles[size], panelClassName)}
        role={role}
        aria-modal="true"
        aria-labelledby={resolvedLabelledBy}
        aria-describedby={resolvedDescribedBy}
        aria-label={resolvedLabelledBy ? undefined : ariaLabel ?? "Dialog"}
        tabIndex={-1}
        data-dialog-shell=""
      >
        {title || (showCloseButton && canRequestClose) ? (
          <header className={styles.header}>
            {title ? <h2 className={styles.title} id={titleId}>{title}</h2> : <span />}
            {showCloseButton && canRequestClose ? (
              <button
                ref={closeRef}
                type="button"
                className={styles.closeButton}
                aria-label={closeLabel}
                onClick={requestClose}
                disabled={dismissDisabled}
              >
                <span aria-hidden="true">×</span>
              </button>
            ) : null}
          </header>
        ) : null}
        {unstyled ? (
          <>
            {description ? <p id={descriptionId}>{description}</p> : null}
            {children}
          </>
        ) : (
          <div className={classes(styles.body, bodyClassName)}>
            {description ? <p className={styles.description} id={descriptionId}>{description}</p> : null}
            {children}
          </div>
        )}
        {footer ? <footer className={styles.footer}>{footer}</footer> : null}
      </section>
    </div>
  );

  if (typeof document === "undefined") return content;
  return createPortal(content, portalTarget ?? document.body);
}
