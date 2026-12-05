import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { FiPlus, FiUsers, FiCopy, FiCheck, FiX, FiList, FiLayers, FiBarChart2, FiTrendingUp, FiAward } from "react-icons/fi";
import Sidebar from "../../Components/SideBar/Sidebar.jsx";
import { buildApiUrl, getAuthHeaders } from "../../utils/auth.js";
import { useToast } from "../../Components/Toast/ToastProvider.jsx";
import DialogShell from "../../Components/DialogShell/DialogShell.jsx";
import {
  ClassCreationDialogFlow,
  clampPercent,
} from "./TeacherShared.jsx";
import styles from "./TeacherPage.module.css";
import pgStyles from "./TeacherClassesPage.module.css";
import { filterClassrooms, getRemoteCollectionView, getRequiredCollection, mergeClassroomPerformance } from "./teacherClassroomState.js";

const ACCENTS = ["#2563eb", "#7c3aed", "#0891b2", "#059669"];

const AVATAR_PALETTES = [
  { bg: "#e0e7ff", color: "#4338ca" },
  { bg: "#fce7f3", color: "#9d174d" },
  { bg: "#d1fae5", color: "#065f46" },
  { bg: "#fef3c7", color: "#92400e" },
  { bg: "#ede9fe", color: "#5b21b6" },
  { bg: "#fee2e2", color: "#991b1b" },
];

const RANK_MEDALS = ["🥇", "🥈", "🥉"];

const getInitials = (name) => {
  if (!name) return "?";
  const parts = name.trim().split(/\s+/);
  return parts.length >= 2
    ? (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
    : name.slice(0, 2).toUpperCase();
};

const getProgressClass = (pct) => {
  if (pct >= 75) return pgStyles.rosterBarFillHigh;
  if (pct >= 40) return pgStyles.rosterBarFillMid;
  return pgStyles.rosterBarFillLow;
};

function TeacherClassesPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const [classroomState, setClassroomState] = useState({ status: "loading", data: [], error: "" });
  const [metricsState, setMetricsState] = useState({ status: "loading", data: null, error: "" });
  const [copiedCode, setCopiedCode] = useState(null);
  const [classDialogStage, setClassDialogStage] = useState("closed");
  const [classroomSearch, setClassroomSearch] = useState("");
  const [createdCode, setCreatedCode] = useState("");
  const [isCreating, setIsCreating] = useState(false);
  const [modalError, setModalError] = useState("");
  const [classForm, setClassForm] = useState({
    className: "",
    section: "",
    schoolYear: "",
    maxStudents: "",
    description: "",
  });
  const [rosterModal, setRosterModal] = useState(null);
  const [rosterStudents] = useState([]);
  const [rosterLoading] = useState(false);
  const [rosterTab, setRosterTab] = useState("students");
  const rosterClassCode = useRef("");
  const classroomRequestRef = useRef(0);
  const metricsRequestRef = useRef(0);

  const handleCopyCode = (code) => {
    navigator.clipboard.writeText(code).then(() => {
      setCopiedCode(code);
      toast.success(`Code "${code}" copied!`);
      setTimeout(() => setCopiedCode(null), 2000);
    });
  };

  const fetchClassrooms = useCallback(async () => {
    const requestId = ++classroomRequestRef.current;
    setClassroomState((current) => ({ ...current, status: "loading", error: "" }));
    try {
      const response = await axios.get(buildApiUrl("/api/teacher/classrooms"), { headers: getAuthHeaders() });
      if (requestId !== classroomRequestRef.current) return;
      const classrooms = getRequiredCollection(response.data, "classrooms");
      if (!classrooms) throw new Error("The classroom list response was incomplete.");
      setClassroomState({ status: "success", data: classrooms, error: "" });
    } catch (error) {
      if (requestId !== classroomRequestRef.current) return;
      setClassroomState((current) => ({
        ...current,
        status: "error",
        error: error.response?.data?.message ?? error.message ?? "Failed to load classrooms.",
      }));
    }
  }, []);

  const fetchMetrics = useCallback(async () => {
    const requestId = ++metricsRequestRef.current;
    setMetricsState((current) => ({ ...current, status: "loading", error: "" }));
    try {
      const response = await axios.get(buildApiUrl("/api/teacher/dashboard"), { headers: getAuthHeaders() });
      if (requestId !== metricsRequestRef.current) return;
      if (!response.data?.overview || !getRequiredCollection(response.data, "classPerformance")) {
        throw new Error("The classroom summary response was incomplete.");
      }
      setMetricsState({ status: "success", data: response.data ?? null, error: "" });
    } catch (error) {
      if (requestId !== metricsRequestRef.current) return;
      setMetricsState((current) => ({
        ...current,
        status: "error",
        error: error.response?.data?.message ?? error.message ?? "Summary metrics are unavailable.",
      }));
    }
  }, []);

  const fetchData = useCallback(() => Promise.allSettled([fetchClassrooms(), fetchMetrics()]), [fetchClassrooms, fetchMetrics]);

  useEffect(() => {
    fetchData();
    return () => {
      classroomRequestRef.current += 1;
      metricsRequestRef.current += 1;
    };
  }, [fetchData]);

  const openRoster = (classId) => navigate(`/teacher/classrooms/${classId}`);

  const onCreateClass = async (e) => {
    e.preventDefault();
    setModalError("");
    if (!classForm.className.trim()) { setModalError("Class name is required."); return; }
    if (!classForm.section.trim())   { setModalError("Section is required."); return; }
    if (!classForm.schoolYear.trim()) { setModalError("School year is required."); return; }
    setIsCreating(true);
    try {
      const res = await axios.post(
        buildApiUrl("/api/teacher/classrooms"),
        {
          className: classForm.className.trim(),
          section: classForm.section.trim(),
          schoolYear: classForm.schoolYear.trim(),
          maxStudents: classForm.maxStudents.trim(),
          description: classForm.description.trim(),
        },
        { headers: getAuthHeaders() },
      );
      setCreatedCode(res.data?.classroom?.classCode ?? "");
      setClassDialogStage("success");
      setClassForm({ className: "", section: "", schoolYear: "", maxStudents: "", description: "" });
      await fetchData();
    } catch (err) {
      setModalError(err.response?.data?.message ?? "Failed to create classroom.");
    } finally {
      setIsCreating(false);
    }
  };

  const classPerformance = useMemo(
    () => mergeClassroomPerformance(classroomState.data, metricsState.data?.classPerformance),
    [classroomState.data, metricsState.data],
  );
  const overview = metricsState.data?.overview ?? null;
  const classroomView = getRemoteCollectionView(classroomState);
  const filteredClassPerformance = useMemo(
    () => filterClassrooms(classPerformance, classroomSearch),
    [classPerformance, classroomSearch],
  );
  const hasClassroomSearch = classroomSearch.trim().length > 0;

  const classAccents = useMemo(() => {
    const map = new Map();
    classPerformance.forEach((c, i) => map.set(c.classId, ACCENTS[i % ACCENTS.length]));
    return map;
  }, [classPerformance]);

  const totalStudents = overview?.totalStudents ?? null;
  const activeProgress = (Array.isArray(metricsState.data?.classPerformance) ? metricsState.data.classPerformance : [])
    .filter((classroom) => classroom.isActive !== false)
    .map((classroom) => classroom.averageProgressPercent)
    .filter(Number.isFinite);
  const avgProgress = activeProgress.length === 0
    ? null
    : Math.round(activeProgress.reduce((sum, value) => sum + value, 0) / activeProgress.length);

  const classAnalytics = useMemo(() => {
    if (rosterStudents.length === 0) return null;
    const avg = (arr) => arr.length === 0 ? 0 : arr.reduce((s, v) => s + v, 0) / arr.length;
    const avgProg = Math.round(avg(rosterStudents.map((s) => s.progressPercent)));
    const scored = rosterStudents.filter((s) => s.avgScore != null);
    const avgScoreVal = scored.length > 0 ? Math.round(avg(scored.map((s) => s.avgScore)) * 10) / 10 : null;
    const totalCompletions = rosterStudents.reduce((s, r) => s + r.completedLevels, 0);
    const playingNow = rosterStudents.filter((s) => s.isCurrentlyPlaying).length;

    const BUCKETS = [
      { label: "0–25%",   min: 0,  max: 25  },
      { label: "26–50%",  min: 26, max: 50  },
      { label: "51–75%",  min: 51, max: 75  },
      { label: "76–100%", min: 76, max: 100 },
    ];
    const buckets = BUCKETS.map((b) => ({
      ...b,
      count: rosterStudents.filter((s) => s.progressPercent >= b.min && s.progressPercent <= b.max).length,
    }));
    const maxBucketCount = Math.max(...buckets.map((b) => b.count), 1);

    const sortedStudents = [...rosterStudents].sort((a, b) => b.progressPercent - a.progressPercent);
    const maxStudentProgress = sortedStudents[0]?.progressPercent ?? 1;

    return { avgProg, avgScoreVal, totalCompletions, playingNow, buckets, maxBucketCount, sortedStudents, maxStudentProgress };
  }, [rosterStudents]);

  return (
    <div className={styles.root}>
      <Sidebar />
      <div className={styles.main}>
        <div className={styles.pageHeader}>
          <h1 className={styles.pageTitle}>Classes</h1>
          <div className={styles.pageActions}>
            <button
              type="button"
              className={`${styles.btnPrimary} ${styles.classDialogTrigger}`}
              onClick={() => { setClassDialogStage("create"); setModalError(""); }}
            >
              <FiPlus size={14} /> New class
            </button>
          </div>
        </div>

        <div className={styles.body}>
          {/* Summary chips */}
          {metricsState.status === "loading" ? (
            <div className={pgStyles.inlineState} role="status">Loading classroom summary…</div>
          ) : metricsState.status === "error" ? (
            <div className={pgStyles.inlineState} role="alert">
              <span>{metricsState.error}</span>
              <button type="button" className={styles.btnOutline} onClick={fetchMetrics}>Retry summary</button>
            </div>
          ) : (
            <dl className={pgStyles.summaryRow} aria-label="Classroom summary">
              <div className={pgStyles.summaryChip}>
                <dt className={pgStyles.summaryLbl}>Active classes</dt>
                <dd className={pgStyles.summaryVal}>{overview?.totalClassrooms ?? "—"}</dd>
              </div>
              <div className={pgStyles.summaryChip}>
                <dt className={pgStyles.summaryLbl}>Unique students</dt>
                <dd className={pgStyles.summaryVal}>{totalStudents ?? "—"}</dd>
              </div>
              <div className={pgStyles.summaryChip}>
                <dt className={pgStyles.summaryLbl}>Average class progress</dt>
                <dd className={pgStyles.summaryVal}>{avgProgress == null ? "—" : `${avgProgress}%`}</dd>
              </div>
            </dl>
          )}

          {/* Grid header */}
          <div className={pgStyles.gridHeader}>
            <div>
              <span className={pgStyles.gridTitle}>All Classrooms</span>
              {classroomState.status === "success" && (
                <span className={pgStyles.gridSub}>
                  {hasClassroomSearch
                    ? `${filteredClassPerformance.length} of ${classPerformance.length} classrooms`
                    : `${classPerformance.length} classroom${classPerformance.length !== 1 ? "s" : ""}`}
                </span>
              )}
            </div>
            <label className={pgStyles.classSearch}>
              <span>Search classrooms</span>
              <input
                type="search"
                value={classroomSearch}
                onChange={(event) => setClassroomSearch(event.target.value)}
                placeholder="Name, section, school year, or code"
              />
            </label>
          </div>

          {/* Content */}
          {classroomView.showLoading ? (
            <div className={styles.loadingText}>Loading classrooms...</div>
          ) : classroomView.showError && !classroomView.showData ? (
            <div className={pgStyles.errorState} role="alert">
              <strong>Classrooms unavailable</strong>
              <span>{classroomState.error}</span>
              <button type="button" className={styles.btnOutline} onClick={fetchClassrooms}>Retry</button>
            </div>
          ) : classroomView.showEmpty ? (
            <div className={pgStyles.emptyState}>
              <FiLayers size={36} className={pgStyles.emptyStateIcon} />
              <div className={pgStyles.emptyStateTitle}>No classrooms yet</div>
              <div className={pgStyles.emptyStateSub}>Create your first class to get started.</div>
            </div>
          ) : classroomView.showData ? (
            <>
              {classroomView.showError && (
                <div className={pgStyles.inlineState} role="alert">
                  <span>{classroomState.error}</span>
                  <button type="button" className={styles.btnOutline} onClick={fetchClassrooms}>Retry</button>
                </div>
              )}
              {hasClassroomSearch && filteredClassPerformance.length === 0 ? (
                <div className={pgStyles.noMatches}>
                  <strong>No matching classes</strong>
                  <span>Try another name, section, school year, or class code.</span>
                  <button type="button" className={styles.btnOutline} onClick={() => setClassroomSearch("")}>Clear search</button>
                </div>
              ) : (
              <div className={pgStyles.classGrid}>
              {filteredClassPerformance.map((item) => {
                const accent = classAccents.get(item.classId) ?? ACCENTS[0];
                const progressAvailable = Number.isFinite(item.averageProgressPercent);
                return (
                  <div
                    key={item.classId ?? item.className}
                    className={pgStyles.classCard}
                    style={{ "--accent": accent }}
                  >
                    {/* Top row: avatar + name + code */}
                    <div className={pgStyles.classCardTop}>
                      <div className={pgStyles.classCardLeft}>
                        <div className={pgStyles.classInitial}>
                          {(item.className?.[0] ?? "C").toUpperCase()}
                        </div>
                        <div className={pgStyles.classCardInfo}>
                          <div className={pgStyles.classCardName}>{item.className}</div>
                          <div className={pgStyles.classCardMeta}>
                            {item.section} · SY {item.schoolYear}{item.isActive === false ? " · Archived" : ""}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        className={pgStyles.codePillBtn}
                        onClick={() => handleCopyCode(item.classCode)}
                        title="Click to copy class code"
                        disabled={item.isActive === false}
                      >
                        {item.classCode}
                        {copiedCode === item.classCode ? <FiCheck size={10} /> : <FiCopy size={10} />}
                      </button>
                    </div>

                    {/* Student count */}
                    <div className={pgStyles.studentCountRow}>
                      <FiUsers size={11} />
                      <span>{item.studentCount} student{item.studentCount !== 1 ? "s" : ""} enrolled</span>
                    </div>

                    {/* Description */}
                    {item.description && (
                      <div className={pgStyles.classDesc}>{item.description}</div>
                    )}

                    {/* Progress */}
                    <div className={pgStyles.progressSection}>
                      <div className={pgStyles.progressHeader}>
                        <span className={pgStyles.progressLabel}>Average student progress</span>
                        <span className={pgStyles.progressPct}>{progressAvailable ? `${clampPercent(item.averageProgressPercent)}%` : "Unavailable"}</span>
                      </div>
                      {progressAvailable && <div className={pgStyles.progressTrack}>
                        <div
                          className={pgStyles.progressFill}
                          style={{ width: `${clampPercent(item.averageProgressPercent)}%` }}
                        />
                      </div>}
                    </div>

                    {/* Divider + actions */}
                    {item.classId && (
                      <>
                        <div className={pgStyles.cardDivider} />
                        <div className={pgStyles.classCardActions}>
                          <button
                            type="button"
                            className={pgStyles.cardBtn}
                            onClick={() => openRoster(item.classId)}
                          >
                            <FiList size={11} /> Open Class
                          </button>
                          <button
                            type="button"
                            className={pgStyles.cardBtnSecondary}
                            onClick={() => navigate(`/teacher/classrooms/${item.classId}/levels`)}
                          >
                            ⚙️ Edit Levels
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                );
              })}
              </div>
              )}
            </>
          ) : null}

        </div>
      </div>

      <ClassCreationDialogFlow
        stage={classDialogStage}
        form={classForm}
        onChange={(e) => {
          const { name, value } = e.target;
          setClassForm((c) => ({ ...c, [name]: value }));
        }}
        onSubmit={onCreateClass}
        onClose={() => setClassDialogStage("closed")}
        isCreating={isCreating}
        error={modalError}
        classCode={createdCode}
      />

      {rosterModal && (
        <DialogShell
          open
          ariaLabel={`Class roster for ${rosterModal.className}`}
          onRequestClose={() => setRosterModal(null)}
          showCloseButton={false}
          unstyled
          backdropClassName={pgStyles.rosterOverlay}
          panelClassName={pgStyles.rosterPanel}
        >

            {/* Header */}
            <div className={pgStyles.rosterHeader}>
              <div className={pgStyles.rosterHeaderLeft}>
                <div
                  className={pgStyles.rosterHeaderIcon}
                  style={{ background: `${rosterModal.accent}18`, borderColor: `${rosterModal.accent}44`, color: rosterModal.accent }}
                >
                  <FiUsers size={16} />
                </div>
                <div>
                  <div className={pgStyles.rosterTitle}>{rosterModal.className}</div>
                  <div className={pgStyles.rosterSub}>
                    {rosterStudents.length > 0
                      ? `${rosterStudents.length} student${rosterStudents.length !== 1 ? "s" : ""}`
                      : "Class Roster"}
                    <span className={pgStyles.rosterCode}>{rosterClassCode.current}</span>
                  </div>
                </div>
              </div>
              <button type="button" className={pgStyles.rosterClose} onClick={() => setRosterModal(null)} aria-label="Close class roster">
                <FiX size={15} aria-hidden="true" />
              </button>
            </div>

            {/* Tabs — only when students are loaded */}
            {!rosterLoading && rosterStudents.length > 0 && (
              <div className={pgStyles.rosterTabBar}>
                <button
                  type="button"
                  className={rosterTab === "students" ? pgStyles.rosterTabActive : pgStyles.rosterTabBtn}
                  onClick={() => setRosterTab("students")}
                >
                  <FiList size={12} /> Students
                </button>
                <button
                  type="button"
                  className={rosterTab === "analytics" ? pgStyles.rosterTabActive : pgStyles.rosterTabBtn}
                  onClick={() => setRosterTab("analytics")}
                >
                  <FiBarChart2 size={12} /> Analytics
                </button>
              </div>
            )}

            {/* Body */}
            <div className={pgStyles.rosterBody}>
              {rosterLoading ? (
                <div className={styles.loadingText}>Loading...</div>
              ) : rosterStudents.length === 0 ? (
                <div className={pgStyles.rosterEmpty}>
                  <FiUsers size={32} style={{ color: "#cbd5e1", marginBottom: 8 }} />
                  <div style={{ fontWeight: 700, color: "#1e3a5f", fontSize: 14 }}>No students enrolled yet</div>
                  <div className={pgStyles.rosterEmptySub}>
                    Share the class code{" "}
                    <span className={pgStyles.rosterCode}>{rosterClassCode.current}</span>
                    {" "}so students can join.
                  </div>
                </div>

              ) : rosterTab === "students" ? (
                <table className={pgStyles.rosterTable}>
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>Student</th>
                      <th>Progress</th>
                      <th>Levels Done</th>
                      <th>Avg Score</th>
                      <th>Last Active</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rosterStudents.map((s, i) => {
                      const palette = AVATAR_PALETTES[i % AVATAR_PALETTES.length];
                      return (
                        <tr key={s.userId}>
                          <td className={pgStyles.rosterRank}>{i < 3 ? RANK_MEDALS[i] : i + 1}</td>
                          <td>
                            <div className={pgStyles.rosterNameCell}>
                              <div className={pgStyles.rosterAvatar} style={{ "--av-bg": palette.bg, "--av-color": palette.color }}>
                                {getInitials(s.studentName)}
                              </div>
                              <div>
                                <div className={pgStyles.rosterName}>{s.studentName}</div>
                                <div className={pgStyles.rosterUsername}>@{s.username}</div>
                              </div>
                            </div>
                          </td>
                          <td>
                            <div className={pgStyles.rosterBarRow}>
                              <div className={pgStyles.rosterBarTrack}>
                                <div className={`${pgStyles.rosterBarFill} ${getProgressClass(s.progressPercent)}`} style={{ width: `${s.progressPercent}%` }} />
                              </div>
                              <span className={pgStyles.rosterPct}>{s.progressPercent}%</span>
                            </div>
                          </td>
                          <td className={pgStyles.rosterCell}>{s.completedLevels}</td>
                          <td className={pgStyles.rosterCell}>{s.avgScore != null ? s.avgScore : "—"}</td>
                          <td>
                            <span className={s.isCurrentlyPlaying ? pgStyles.rosterStatusPlaying : pgStyles.rosterStatusLabel}>
                              {s.lastActiveLabel}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>

              ) : classAnalytics && (
                <div className={pgStyles.analyticsTabContent}>
                  {/* Summary chips */}
                  <div className={pgStyles.analyticsStatRow}>
                    <div className={pgStyles.analyticsStat}>
                      <FiTrendingUp size={14} style={{ color: rosterModal.accent }} />
                      <span className={pgStyles.analyticsStatVal}>{classAnalytics.avgProg}%</span>
                      <span className={pgStyles.analyticsStatLbl}>Avg Progress</span>
                    </div>
                    <div className={pgStyles.analyticsStat}>
                      <FiAward size={14} style={{ color: "#f59e0b" }} />
                      <span className={pgStyles.analyticsStatVal}>{classAnalytics.avgScoreVal ?? "—"}</span>
                      <span className={pgStyles.analyticsStatLbl}>Avg Score</span>
                    </div>
                    <div className={pgStyles.analyticsStat}>
                      <FiBarChart2 size={14} style={{ color: "#059669" }} />
                      <span className={pgStyles.analyticsStatVal}>{classAnalytics.totalCompletions}</span>
                      <span className={pgStyles.analyticsStatLbl}>Total Completions</span>
                    </div>
                    <div className={pgStyles.analyticsStat}>
                      <span className={pgStyles.analyticsStatDot} />
                      <span className={pgStyles.analyticsStatVal}>{classAnalytics.playingNow}</span>
                      <span className={pgStyles.analyticsStatLbl}>Playing Now</span>
                    </div>
                  </div>

                  {/* Progress distribution */}
                  <div className={pgStyles.analyticsBlock}>
                    <div className={pgStyles.analyticsBlockTitle}>Progress Distribution</div>
                    <div className={pgStyles.analyticsBlockSub}>Number of students per progress bracket</div>
                    <div className={pgStyles.analyticsBars}>
                      {classAnalytics.buckets.map((b) => (
                        <div key={b.label} className={pgStyles.analyticsBarRow}>
                          <span className={pgStyles.analyticsBarLabel}>{b.label}</span>
                          <div className={pgStyles.analyticsBarTrack}>
                            <div
                              className={pgStyles.analyticsBarFill}
                              style={{
                                width: `${Math.round((b.count / classAnalytics.maxBucketCount) * 100)}%`,
                                background: rosterModal.accent,
                              }}
                            />
                          </div>
                          <span className={pgStyles.analyticsBarValue}>{b.count} student{b.count !== 1 ? "s" : ""}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Individual progress */}
                  <div className={pgStyles.analyticsBlock}>
                    <div className={pgStyles.analyticsBlockTitle}>Individual Progress</div>
                    <div className={pgStyles.analyticsBlockSub}>Each student's progress, sorted highest first</div>
                    <div className={pgStyles.analyticsBars}>
                      {classAnalytics.sortedStudents.map((s, i) => {
                        const palette = AVATAR_PALETTES[i % AVATAR_PALETTES.length];
                        return (
                          <div key={s.userId} className={pgStyles.analyticsStudentRow}>
                            <div className={pgStyles.rosterAvatar} style={{ "--av-bg": palette.bg, "--av-color": palette.color, width: 24, height: 24, fontSize: 9, borderRadius: 6 }}>
                              {getInitials(s.studentName)}
                            </div>
                            <span className={pgStyles.analyticsStudentName}>{s.studentName}</span>
                            <div className={pgStyles.analyticsBarTrack}>
                              <div
                                className={pgStyles.analyticsBarFill}
                                style={{
                                  width: `${Math.round((s.progressPercent / classAnalytics.maxStudentProgress) * 100)}%`,
                                  background: rosterModal.accent,
                                }}
                              />
                            </div>
                            <span className={pgStyles.analyticsBarValue}>{s.progressPercent}%</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}
            </div>
        </DialogShell>
      )}
    </div>
  );
}

export default TeacherClassesPage;
