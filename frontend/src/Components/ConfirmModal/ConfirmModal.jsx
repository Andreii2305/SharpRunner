import { useId, useRef } from "react";
import {
  requestDialogDismiss,
} from "../../utils/dialogFocus.js";
import DialogShell from "../DialogShell/DialogShell.jsx";
import s from "./ConfirmModal.module.css";

/**
 * Props:
 *   open        boolean
 *   title       string
 *   message     string
 *   confirmLabel string  (default "Confirm")
 *   cancelLabel  string  (default "Cancel")
 *   danger       boolean (red confirm button)
 *   onConfirm   () => void
 *   onCancel    () => void
 */
export default function ConfirmModal({
  open,
  title = "Are you sure?",
  message,
  confirmLabel = "Confirm",
  cancelLabel  = "Cancel",
  danger = false,
  confirmDisabled = false,
  portalTarget,
  restoreFocusOnClose = true,
  onConfirm,
  onCancel,
}) {
  const cancelRef = useRef(null);
  const titleId = `confirm-modal-title-${useId().replaceAll(":", "")}`;

  const requestCancel = () => requestDialogDismiss({
    disabled: confirmDisabled,
    onDismiss: onCancel,
  });

  return (
    <DialogShell
      open={open}
      labelledBy={titleId}
      onRequestClose={onCancel}
      dismissDisabled={confirmDisabled}
      initialFocusRef={cancelRef}
      portalTarget={portalTarget}
      restoreFocusOnClose={restoreFocusOnClose}
      showCloseButton={false}
      unstyled
      backdropClassName={s.backdrop}
      panelClassName={s.dialog}
    >
        <div className={s.iconWrap}>
          <span className={`${s.icon} ${danger ? s.iconDanger : s.iconInfo}`}>
            {danger ? "!" : "?"}
          </span>
        </div>
        <div className={s.title} id={titleId}>{title}</div>
        {message && <div className={s.message}>{message}</div>}
        <div className={s.actions}>
          <button ref={cancelRef} type="button" className={s.cancelBtn} onClick={requestCancel} disabled={confirmDisabled}>
            {cancelLabel}
          </button>
          <button
            type="button"
            className={`${s.confirmBtn} ${danger ? s.confirmDanger : s.confirmPrimary}`}
            onClick={onConfirm}
            disabled={confirmDisabled}
          >
            {confirmLabel}
          </button>
        </div>
    </DialogShell>
  );
}
