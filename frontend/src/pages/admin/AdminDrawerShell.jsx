import { useId, useRef } from "react";
import { FiX } from "react-icons/fi";
import DialogShell from "../../Components/DialogShell/DialogShell.jsx";
import styles from "./AdminDashboardPage.module.css";

export default function AdminDrawerShell({ context, title, onClose, closeLabel = "Close details", wide = false, children }) {
  const titleId = useId();
  const closeRef = useRef(null);

  return (
    <DialogShell
      open
      unstyled
      labelledBy={titleId}
      showCloseButton={false}
      initialFocusRef={closeRef}
      onRequestClose={onClose}
      backdropClassName={styles.detailBackdrop}
      panelClassName={`${styles.detailPanel} ${wide ? styles.lessonViewerPanel : ""}`}
    >
      <header className={styles.detailPanelHeader}>
        <div>
          {context && <p>{context}</p>}
          <h2 id={titleId}>{title}</h2>
        </div>
        <button ref={closeRef} type="button" onClick={onClose} aria-label={closeLabel}>
          <FiX aria-hidden="true" />
        </button>
      </header>
      <div className={styles.detailPanelBody}>{children}</div>
    </DialogShell>
  );
}
