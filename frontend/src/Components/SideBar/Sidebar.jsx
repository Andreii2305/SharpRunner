import styles from "./Sidebar.module.css";
import DashboardOutlinedIcon from "@mui/icons-material/DashboardOutlined";
import LibraryBooksOutlinedIcon from "@mui/icons-material/LibraryBooksOutlined";
import LeaderboardOutlinedIcon from "@mui/icons-material/LeaderboardOutlined";
import MapOutlinedIcon from "@mui/icons-material/MapOutlined";
import PeopleOutlinedIcon from "@mui/icons-material/PeopleOutlined";
import ClassOutlinedIcon from "@mui/icons-material/ClassOutlined";
import BarChartOutlinedIcon from "@mui/icons-material/BarChartOutlined";
import CampaignOutlinedIcon from "@mui/icons-material/CampaignOutlined";
import LogoutOutlinedIcon from "@mui/icons-material/LogoutOutlined";
import AccountCircleOutlinedIcon from "@mui/icons-material/AccountCircleOutlined";
import SettingsOutlinedIcon from "@mui/icons-material/SettingsOutlined";
import PolicyOutlinedIcon from "@mui/icons-material/PolicyOutlined";
import QuizOutlinedIcon from "@mui/icons-material/QuizOutlined";
import RateReviewOutlinedIcon from "@mui/icons-material/RateReviewOutlined";
import MoreHorizOutlinedIcon from "@mui/icons-material/MoreHorizOutlined";
import ChevronLeftOutlinedIcon from "@mui/icons-material/ChevronLeftOutlined";
import ChevronRightOutlinedIcon from "@mui/icons-material/ChevronRightOutlined";
import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { clearToken, getUser } from "../../utils/auth";
import DialogShell from "../DialogShell/DialogShell.jsx";

/* ─── Nav items per role ──────────────────────────────────────── */
const STUDENT_NAV = [
  { label: "Workspace", items: [
    { to: "/dashboard", Icon: DashboardOutlinedIcon, label: "Dashboard" },
    { to: "/leaderboards", Icon: LeaderboardOutlinedIcon, label: "Leaderboard" },
  ] },
  { label: "Learning", items: [
    { to: "/lesson", Icon: LibraryBooksOutlinedIcon, label: "Lessons" },
    { to: "/Map", Icon: MapOutlinedIcon, label: "Map" },
    { to: "/join-class", Icon: ClassOutlinedIcon, label: "Class requests" },
  ] },
  { label: "Support & Feedback", items: [
    { to: "/feedback", Icon: RateReviewOutlinedIcon, label: "Feedback" },
    { to: "/classroom-feedback", Icon: RateReviewOutlinedIcon, label: "Classroom feedback" },
  ] },
];

const TEACHER_NAV = [
  { label: "Workspace", items: [
    { to: "/teacher", Icon: DashboardOutlinedIcon, label: "Overview" },
    { to: "/teacher/classes", Icon: ClassOutlinedIcon, label: "Classes" },
  ] },
  { label: "Learning", items: [
    { to: "/teacher/lessons", Icon: LibraryBooksOutlinedIcon, label: "Lessons" },
    { to: "/teacher/assessments", Icon: QuizOutlinedIcon, label: "Assessments" },
    { to: "/teacher/students", Icon: PeopleOutlinedIcon, label: "Students" },
    { to: "/teacher/analytics", Icon: BarChartOutlinedIcon, label: "Analytics" },
  ] },
  { label: "Support & Feedback", items: [
    { to: "/feedback", Icon: RateReviewOutlinedIcon, label: "Feedback" },
    { to: "/teacher/announcements", Icon: CampaignOutlinedIcon, label: "Announcements" },
  ] },
  { label: "Account", items: [
    { to: "/teacher/settings", Icon: SettingsOutlinedIcon, label: "Settings" },
  ] },
];

/* ─── Helpers ─────────────────────────────────────────────────── */
function initials(name = "") {
  return name
    .split(" ")
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");
}

/* ─── Component ───────────────────────────────────────────────── */
function Sidebar() {
  const navigate = useNavigate();
  const location = useLocation();
  const user = getUser();
  const [moreOpen, setMoreOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const moreButtonRef = useRef(null);

  const role = user?.role ?? "student";
  const isTeacher = role === "teacher" || role === "admin";
  const roleNavGroups = role === "teacher"
    ? TEACHER_NAV
    : role === "admin"
      ? TEACHER_NAV.map((group) => ({
        ...group,
        items: group.items.filter((item) => item.to !== "/feedback"),
      })).filter((group) => group.items.length > 0)
      : STUDENT_NAV;
  const legalItem = { to: "/legal", Icon: PolicyOutlinedIcon, label: "Legal & Privacy" };
  const hasAccountGroup = roleNavGroups.some((group) => group.label === "Account");
  const navGroups = [
    ...roleNavGroups.map((group) => group.label === "Account"
      ? { ...group, items: [...group.items, legalItem] }
      : group),
    ...(!hasAccountGroup ? [{ label: "Account", items: [legalItem] }] : []),
  ];
  const navItems = navGroups.flatMap((group) => group.items);
  const mobilePrimaryPaths = role === "student"
    ? ["/dashboard", "/lesson", "/Map", "/join-class"]
    : ["/teacher", "/teacher/classes", "/teacher/students", "/teacher/analytics"];
  const mobileLabels = {
    "/dashboard": "Home",
    "/lesson": "Learn",
    "/join-class": "Class",
    "/teacher": "Home",
  };
  const mobilePrimaryItems = navItems.filter((item) => mobilePrimaryPaths.includes(item.to));
  const mobileSecondaryItems = navItems.filter((item) => !mobilePrimaryPaths.includes(item.to));

  const displayName = user?.firstName
    ? `${user.firstName} ${user.lastName ?? ""}`.trim()
    : (user?.username ?? "Account");

  const handleLogout = () => {
    setMoreOpen(false);
    clearToken();
    navigate("/login", { replace: true });
  };

  useEffect(() => {
    setMoreOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    try {
      setCollapsed(window.localStorage.getItem(`sharprunner-sidebar-${role}`) === "collapsed");
    } catch {
      setCollapsed(false);
    }
  }, [role]);

  const toggleCollapsed = () => {
    setCollapsed((current) => {
      const next = !current;
      try {
        window.localStorage.setItem(`sharprunner-sidebar-${role}`, next ? "collapsed" : "expanded");
      } catch {
        // The navigation remains usable when storage is unavailable.
      }
      return next;
    });
  };

  const isActive = (to) => {
    /* exact match for root teacher and root student dashboard */
    if (to === "/teacher") return location.pathname === "/teacher";
    if (to === "/dashboard") return location.pathname === "/dashboard";
    /* prefix match for sub-pages */
    if (to === "/Map") return location.pathname.startsWith("/Map");
    return location.pathname === to || location.pathname.startsWith(to + "/");
  };

  return (
    <aside className={`${styles.sidebar} ${isTeacher ? styles.teacherSidebar : ""} ${collapsed ? styles.collapsed : ""}`}>
      {/* Brand */}
      <div className={styles.brand}>
        <Link to="/" className={styles.brandLink}>
          <div className={styles.brandIcon}>S</div>
          <span className={styles.brandName}>SharpRunner</span>
        </Link>
      </div>

      {/* Nav */}
      <nav className={`${styles.nav} ${styles.desktopNav}`} aria-label={`${role} navigation`}>
        {navGroups.map((group) => (
          <div className={styles.navGroup} key={group.label}>
            <p className={styles.navGroupLabel}>{group.label}</p>
            {group.items.map(({ to, Icon, label }) => {
              const ItemIcon = Icon;
              return (
                <Link
                  key={to}
                  to={to}
                  title={collapsed ? label : undefined}
                  aria-current={isActive(to) ? "page" : undefined}
                  className={`${styles.navItem} ${isActive(to) ? styles.navActive : ""}`}
                >
                  <span className={styles.navIcon}>
                    <ItemIcon sx={{ fontSize: 20 }} />
                  </span>
                  <span className={styles.navLabel}>{label}</span>
                  {isActive(to) && <span className={styles.activeIndicator} />}
                </Link>
              );
            })}
          </div>
        ))}
      </nav>

      <nav className={styles.mobileNav} aria-label={`${role} mobile navigation`}>
        {mobilePrimaryItems.map(({ to, Icon, label }) => {
          const ItemIcon = Icon;
          return (
            <Link key={to} to={to} className={`${styles.mobileNavItem} ${isActive(to) ? styles.navActive : ""}`} aria-current={isActive(to) ? "page" : undefined}>
              <span className={styles.navIcon}><ItemIcon sx={{ fontSize: 21 }} /></span>
              <span className={styles.mobileNavLabel}>{mobileLabels[to] ?? label}</span>
            </Link>
          );
        })}
        <button
          ref={moreButtonRef}
          type="button"
          className={`${styles.mobileNavItem} ${mobileSecondaryItems.some((item) => isActive(item.to)) ? styles.navActive : ""}`}
          aria-haspopup="dialog"
          aria-expanded={moreOpen}
          onClick={() => setMoreOpen(true)}
        >
          <span className={styles.navIcon}><MoreHorizOutlinedIcon sx={{ fontSize: 22 }} /></span>
          <span className={styles.mobileNavLabel}>More</span>
        </button>
      </nav>

      {/* Bottom */}
      <div className={styles.bottom}>
        <div className={styles.accountRow}>
          <div className={styles.accountAv}>
            {initials(displayName) || (
              <AccountCircleOutlinedIcon sx={{ fontSize: 18 }} />
            )}
          </div>
          <div className={styles.accountInfo}>
            <div className={styles.accountName}>{displayName}</div>
            <div className={styles.accountRole}>{role}</div>
          </div>
        </div>
        <button
          type="button"
          className={styles.logoutBtn}
          onClick={handleLogout}
          aria-label="Logout"
        >
          <span className={styles.navIcon}>
            <LogoutOutlinedIcon sx={{ fontSize: 20 }} />
          </span>
          <span className={styles.navLabel}>Logout</span>
        </button>
        <button
          type="button"
          className={styles.collapseButton}
          onClick={toggleCollapsed}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          title={collapsed ? "Expand sidebar" : undefined}
        >
          <span className={styles.navIcon}>
            {collapsed
              ? <ChevronRightOutlinedIcon sx={{ fontSize: 20 }} />
              : <ChevronLeftOutlinedIcon sx={{ fontSize: 20 }} />}
          </span>
          <span className={styles.navLabel}>Collapse sidebar</span>
        </button>
      </div>

      <DialogShell
        open={moreOpen}
        title="More"
        description={`Additional ${role === "student" ? "student" : "teacher"} destinations and account actions.`}
        onRequestClose={() => setMoreOpen(false)}
        closeLabel="Close more navigation"
        panelClassName={styles.moreDialog}
        bodyClassName={styles.moreDialogBody}
      >
        <nav className={styles.moreNav} aria-label="Additional navigation">
          {mobileSecondaryItems.map(({ to, Icon, label }) => {
            const ItemIcon = Icon;
            return (
              <Link key={to} to={to} className={`${styles.moreNavItem} ${isActive(to) ? styles.moreNavActive : ""}`} aria-current={isActive(to) ? "page" : undefined}>
                <ItemIcon aria-hidden="true" sx={{ fontSize: 21 }} />
                <span>{label}</span>
              </Link>
            );
          })}
          <button type="button" className={`${styles.moreNavItem} ${styles.moreLogout}`} onClick={handleLogout}>
            <LogoutOutlinedIcon aria-hidden="true" sx={{ fontSize: 21 }} />
            <span>Logout</span>
          </button>
        </nav>
      </DialogShell>
    </aside>
  );
}

export default Sidebar;
