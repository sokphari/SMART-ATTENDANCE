import {
  BarChart3,
  BookOpen,
  ClipboardCheck,
  FileSpreadsheet,
  Building2,
  Blocks,
  CalendarClock,
  CalendarDays,
  CalendarRange,
  CheckCircle2,
  ClipboardList,
  FilePenLine,
  Gauge,
  Globe2,
  GraduationCap,
  Layers,
  ScrollText,
  ShieldCheck,
  Settings,
  Users,
  UserRound,
  Zap,
  BriefcaseBusiness,
  type LucideIcon,
} from "lucide-react";

export type NavItem = {
  label: string;
  href: string;
  icon: LucideIcon;
  description: string;
  endpoint?: string;
  permissionKey?: string;
  badge?: number;
};

export type NavSection = {
  label: string;
  items: NavItem[];
  icon?: LucideIcon;
  collapsible?: boolean;
};

export const ALL_NAV_ITEMS: NavItem[] = [
  {
    label: "Dashboard",
    href: "/dashboard",
    icon: Gauge,
    description: "Live snapshot of people, classes, and attendance.",
  },
  {
    label: "Students",
    href: "/students",
    icon: GraduationCap,
    description: "Student records, profiles, and enrollment status.",
    endpoint: "/api/v1/admin/students",
  },
  {
    label: "Teachers",
    href: "/teachers",
    icon: Users,
    description: "Teaching staff and course assignments.",
    endpoint: "/api/v1/admin/teachers",
  },
  {
    label: "Departments",
    href: "/departments",
    icon: Building2,
    description: "Academic departments and their catalogs.",
    endpoint: "/api/v1/admin/departments",
  },
  {
    label: "Subjects",
    href: "/courses",
    icon: BookOpen,
    description: "Manage the course catalog used as semester subjects.",
    endpoint: "/api/v1/admin/courses",
  },
  { label: "Programs", href: "/programs", icon: GraduationCap, description: "Programs and academic paths by department.", endpoint: "/api/v1/admin/programs" },
  { label: "Buildings & Rooms", href: "/buildings", icon: Blocks, description: "Manage buildings, floors, rooms, and room capacity.", endpoint: "/api/v1/admin/buildings" },
  {
    label: "Academic Years",
    href: "/academic-years",
    icon: CalendarRange,
    description: "Manage academic years and their date ranges.",
    endpoint: "/api/v1/admin/academic-years",
  },
  {
    label: "Semesters",
    href: "/semesters",
    icon: CalendarDays,
    description: "Manage semester dates within academic years.",
    endpoint: "/api/v1/admin/semesters",
  },
  {
    label: "Class Sections",
    href: "/class-sections",
    icon: Layers,
    description: "Sections with capacity, rooms, and semesters.",
    endpoint: "/api/v1/admin/class-sections",
  },
  {
    label: "Class Timetable",
    href: "/schedules",
    icon: CalendarClock,
    description: "Weekly timetables with conflict validation.",
    endpoint: "/api/v1/admin/class-schedules",
  },
  { label: "Gradebook", href: "/gradebook", icon: ClipboardCheck, description: "Enter and review subject assessment grades." },
  { label: "Semester Results", href: "/semester-results", icon: FileSpreadsheet, description: "Review, approve, publish, and export semester results." },
  {
    label: "Attendance",
    href: "/attendance",
    icon: CheckCircle2,
    description: "Sessions, QR tokens, and every check-in.",
    endpoint: "/api/v1/admin/attendance",
  },
  {
    label: "Corrections",
    href: "/corrections",
    icon: FilePenLine,
    description: "Correction requests and admin decisions.",
    endpoint: "/api/v1/admin/attendance-corrections",
  },
  {
    label: "Reports",
    href: "/reports",
    icon: BarChart3,
    description: "Attendance rates and per-section breakdowns.",
    endpoint: "/api/v1/admin/reports/attendance",
  },
  {
    label: "Audit Logs",
    href: "/audit-logs",
    icon: ScrollText,
    description: "Every correction action, tracked end to end.",
    endpoint: "/api/v1/admin/audit-logs",
  },
  { label: "Public Website", href: "/dashboard/public-site", icon: Globe2, description: "Manage the public landing page and demo requests." },
  {
    label: "Users & accounts",
    href: "/users",
    icon: Users,
    description: "Manage login accounts and teacher access status.",
    endpoint: "/api/v1/admin/users",
  },
  {
    label: "Roles & permissions",
    href: "/roles-permissions",
    icon: ShieldCheck,
    description: "Control which modules teacher accounts can access.",
    endpoint: "/api/v1/admin/role-permissions",
  },
];

export const TEACHER_NAV_ITEMS: NavItem[] = [
  {
    label: "Dashboard",
    href: "/teacher/dashboard",
    icon: Gauge,
    description: "Your assigned classes and attendance activity.",
    permissionKey: "dashboard",
  },
  {
    label: "My classes",
    href: "/teacher/classes",
    icon: BookOpen,
    description: "Sections, rosters, schedules, and classrooms assigned to you.",
    endpoint: "/api/v1/teacher/class-sections",
    permissionKey: "classes",
  },
  {
    label: "My timetable",
    href: "/teacher/timetable",
    icon: CalendarClock,
    description: "Your assigned weekly class schedule and teaching hours.",
    endpoint: "/api/v1/teacher/class-sections",
    permissionKey: "classes",
  },
  { label: "Gradebook", href: "/teacher/gradebook", icon: ClipboardCheck, description: "Enter assessment scores for your assigned subjects.", permissionKey: "grades" },
  {
    label: "Live Attendance",
    href: "/teacher/attendance-sessions",
    icon: ClipboardList,
    description: "Open sessions, mark attendance, and review class records.",
    endpoint: "/api/v1/teacher/attendance-sessions",
    permissionKey: "attendance_sessions",
  },
  {
    label: "Attendance history",
    href: "/teacher/attendance-history",
    icon: CheckCircle2,
    description: "Review attendance records for your assigned sections.",
    endpoint: "/api/v1/teacher/attendance",
    permissionKey: "attendance_history",
  },
  {
    label: "Corrections",
    href: "/teacher/corrections",
    icon: FilePenLine,
    description: "Request and track corrections to closed session records.",
    endpoint: "/api/v1/teacher/attendance-corrections",
    permissionKey: "corrections",
  },
  {
    label: "Attendance reports",
    href: "/teacher/reports/attendance",
    icon: BarChart3,
    description: "Review attendance totals and rates for your classes.",
    endpoint: "/api/v1/teacher/reports/attendance",
    permissionKey: "attendance_reports",
  },
  {
    label: "My profile",
    href: "/teacher/profile",
    icon: UserRound,
    description: "View your signed-in teacher account details.",
    endpoint: "/api/v1/auth/me",
    permissionKey: "profile",
  },
];

export const STUDENT_NAV_ITEMS: NavItem[] = [
  { label: "Semester Results", href: "/student/results", icon: FileSpreadsheet, description: "View your published semester results." },
];

export const TEACHER_NAV_SECTIONS: NavSection[] = [
  { label: "Quick Access", icon: Zap, collapsible: false, items: TEACHER_NAV_ITEMS.filter((item) => ["/teacher/dashboard", "/teacher/classes", "/teacher/attendance-sessions", "/teacher/timetable", "/teacher/gradebook", "/teacher/reports/attendance"].includes(item.href)) },
  { label: "Teaching", icon: BookOpen, items: TEACHER_NAV_ITEMS.filter((item) => ["/teacher/attendance-history", "/teacher/corrections"].includes(item.href)) },
  { label: "Account", icon: UserRound, items: TEACHER_NAV_ITEMS.filter((item) => item.href === "/teacher/profile") },
];

const itemsAt = (hrefs: string[]) => ALL_NAV_ITEMS.filter((item) => hrefs.includes(item.href));

export const NAV_SECTIONS: NavSection[] = [
  { label: "Quick Access", icon: Zap, collapsible: false, items: itemsAt(["/dashboard", "/attendance", "/students", "/schedules", "/gradebook", "/reports", "/semester-results"]) },
  { label: "People", icon: Users, items: itemsAt(["/teachers", "/users", "/roles-permissions"]) },
  { label: "Academics", icon: GraduationCap, items: itemsAt(["/departments", "/courses", "/programs", "/buildings", "/academic-years", "/semesters", "/class-sections"]) },
  { label: "Management", icon: BriefcaseBusiness, items: itemsAt(["/corrections", "/audit-logs"]) },
];

export const STUDENT_NAV_SECTIONS: NavSection[] = [
  { label: "Quick Access", icon: Zap, collapsible: false, items: STUDENT_NAV_ITEMS },
];

export const ADMIN_ACCOUNT_NAV_ITEMS: NavItem[] = [
  {
    label: "My profile",
    href: "/profile",
    icon: UserRound,
    description: "View and update your administrator account details.",
    endpoint: "/api/v1/auth/me",
  },
  {
    label: "Settings",
    href: "/settings",
    icon: Settings,
    description: "Manage system attendance and timetable policies.",
    endpoint: "/api/v1/admin/class-schedules/configuration",
  },
];

export const ADMIN_NAV_SECTIONS: NavSection[] = [
  ...NAV_SECTIONS.map((section) => section.label === "Management"
    ? { ...section, items: [...section.items, ALL_NAV_ITEMS.find((item) => item.href === "/dashboard/public-site")!] }
    : section),
  { label: "Account", icon: UserRound, items: ADMIN_ACCOUNT_NAV_ITEMS },
];

export const MOBILE_TABS: NavItem[] = itemsAt(["/dashboard", "/attendance", "/students", "/schedules", "/reports"]);

export function findNavItem(pathname: string): NavItem | undefined {
  return ALL_NAV_ITEMS.find(
    (item) => pathname === item.href || pathname.startsWith(`${item.href}/`),
  ) ?? TEACHER_NAV_ITEMS.find(
    (item) => pathname === item.href || pathname.startsWith(`${item.href}/`),
  );
}
