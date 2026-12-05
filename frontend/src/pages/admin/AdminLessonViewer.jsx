import { FiRefreshCw } from "react-icons/fi";
import LessonRenderer from "../../Components/LessonRenderer/LessonRenderer.jsx";
import AdminDrawerShell from "./AdminDrawerShell.jsx";
import { placementRecordLabel } from "./adminPhase8Presentation.js";
import { formatScheduledRelease, lessonPublicationLabel } from "./adminLessonViewerState.js";
import styles from "./AdminDashboardPage.module.css";

const ownerLabel = (lesson) => {
  const owner = lesson?.owner;
  if (!owner) return null;
  return [owner.firstName, owner.lastName].filter(Boolean).join(" ") || owner.username || null;
};
const directClassroomLabel = (lesson) => {
  const classroom = lesson?.classroom;
  if (!classroom) return lesson?.classroomId == null ? "No direct classroom" : "Classroom details unavailable";
  const identity = [classroom.className, classroom.section, classroom.schoolYear].filter(Boolean).join(" · ") || "Classroom details unavailable";
  return classroom.isActive === false ? `${identity} · Archived classroom` : identity;
};
const Term = ({ name, children }) => <div><dt>{name}</dt><dd>{children}</dd></div>;
const PanelShell = ({ title, onClose, children }) => (
  <AdminDrawerShell context="Read-only lesson viewer" title={title || "Lesson"} onClose={onClose} wide>
    {children}
  </AdminDrawerShell>
);

export function AdminLessonViewer({ detail, onClose, onRetry, onOpenAttachment, fileError = "", fileLoading = false }) {
  const title = detail.lesson?.title || detail.sourceItem?.title || "Lesson";
  if (detail.status === "loading") return <PanelShell title={title} onClose={onClose}><div className={styles.lessonViewerState}><FiRefreshCw className={styles.spin} /> Loading lesson content…</div></PanelShell>;
  if (detail.status === "error") return <PanelShell title={title} onClose={onClose}><div className={styles.lessonViewerState} role="alert"><p>{detail.error || "Unable to load lesson details."}</p><button type="button" className={styles.secondaryButton} onClick={onRetry}>Retry</button></div></PanelShell>;
  const lesson = detail.lesson;
  if (!lesson) return <PanelShell title={title} onClose={onClose}><div className={styles.lessonViewerState}>Lesson details are unavailable.</div></PanelShell>;
  const publication = lessonPublicationLabel(lesson);
  const owner = ownerLabel(lesson);
  const placementCount = lesson.usageCount ?? lesson.placements?.length ?? 0;
  return <PanelShell title={lesson.title} onClose={onClose}><dl><Term name="Publication state">{publication}</Term>{publication === "Scheduled" && <Term name="Release date and time">{formatScheduledRelease(lesson.publishAt)}</Term>}<Term name="Owner">{owner || "Not available"}</Term><Term name="Direct classroom">{directClassroomLabel(lesson)}</Term><Term name="Placement records">{placementRecordLabel(placementCount)}</Term></dl>{lesson.description && <section className={styles.detailSection}><h3>Description</h3><p>{lesson.description}</p></section>}<section className={styles.detailSection} aria-labelledby="lesson-placement-heading"><h3 id="lesson-placement-heading">Reusable placements</h3>{lesson.placements?.length ? lesson.placements.map((placement) => <div key={placement.id}><strong>{placement.classroom?.className || "Classroom unavailable"}{placement.classroom?.section ? ` · ${placement.classroom.section}` : ""}</strong><span>{placement.module?.title || "No module"} · {placement.archivedAt ? "Archived placement" : "Active placement"}</span></div>) : <p>No reusable placements.</p>}</section>{fileLoading && <p role="status">Preparing file download…</p>}{fileError && <p className={styles.errorBanner} role="alert">{fileError}</p>}<div className={styles.lessonViewerContent}><LessonRenderer lesson={lesson} readOnly enforceAvailability renderEmptyContent onOpenAttachment={onOpenAttachment} /></div></PanelShell>;
}

export default AdminLessonViewer;
