import { FiRefreshCw } from "react-icons/fi";
import BuiltInLessonRenderer from "../../Components/BuiltInLessonRenderer.jsx";
import AdminDrawerShell from "./AdminDrawerShell.jsx";
import styles from "./AdminDashboardPage.module.css";

export function AdminBuiltInLessonViewer({ detail, onClose, onRetry }) {
  const lesson = detail.response?.lesson;
  const title = lesson?.title || detail.sourceItem?.title || "Built-in lesson";

  let content;
  if (detail.status === "loading") content = <div className={styles.lessonViewerState} role="status"><FiRefreshCw className={styles.spin} /> Loading built-in lesson…</div>;
  else if (detail.status === "error") content = <div className={styles.lessonViewerState} role="alert"><p>{detail.error || "Unable to load built-in lesson details."}</p><button type="button" className={styles.secondaryButton} onClick={onRetry}>Retry</button></div>;
  else if (!lesson) content = <div className={styles.lessonViewerState}>Built-in lesson details are unavailable.</div>;
  else content = <div className={`${styles.lessonViewerContent} ${styles.builtInLessonViewerContent}`}><BuiltInLessonRenderer lesson={lesson} /></div>;

  return <AdminDrawerShell context="Read-only built-in lesson" title={title} onClose={onClose} closeLabel="Close built-in lesson" wide>{content}</AdminDrawerShell>;
}

export default AdminBuiltInLessonViewer;
