"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import {
  ArrowDown,
  ArrowRight,
  BarChart3,
  BookOpen,
  Building2,
  CalendarDays,
  Check,
  ChevronDown,
  GraduationCap,
  MapPin,
  Menu,
  QrCode,
  ShieldCheck,
  Smartphone,
  UsersRound,
} from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { PublicApiStatus } from "@/components/shared/PublicApiStatus";
import { LanguageSwitcher } from "@/components/shared/LanguageSwitcher";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { useLocale } from "@/i18n/LocaleProvider";
import { fetchPublicLandingConfig, publicPartnerLogoUrl, submitDemoRequest } from "@/features/public-site/api";
import type { PublicFeature, PublicLandingConfig } from "@/features/public-site/types";

const FALLBACK_FEATURES = [
  { icon: "QrCode", title_en: "Dynamic Rotating QR", title_kh: "QR កូដប្តូរជាបន្តបន្ទាប់", description_en: "Create live class sessions with a QR code that refreshes while attendance is open.", description_kh: "បង្កើតវគ្គសិក្សាសកម្មជាមួយ QR កូដដែលប្តូរថ្មីនៅពេលបើកកត់ត្រាវត្តមាន។", badge_en: "Live check-in", badge_kh: "ចុះវត្តមានផ្ទាល់" },
  { icon: "MapPin", title_en: "GPS Geofencing", title_kh: "ការផ្ទៀងផ្ទាត់ទីតាំង GPS", description_en: "Check-ins can be verified against the classroom location configured for the class.", description_kh: "អាចផ្ទៀងផ្ទាត់ការចុះវត្តមានតាមទីតាំងថ្នាក់រៀនដែលបានកំណត់។", badge_en: "Location check", badge_kh: "ពិនិត្យទីតាំង" },
  { icon: "Smartphone", title_en: "Device Binding", title_kh: "ការភ្ជាប់ឧបករណ៍", description_en: "Optional device controls help schools apply their attendance policies during check-in.", description_kh: "ការគ្រប់គ្រងឧបករណ៍ជាជម្រើស ជួយសាលាអនុវត្តគោលការណ៍វត្តមានពេលចុះឈ្មោះ។", badge_en: "School policy", badge_kh: "គោលការណ៍សាលា" },
];

const FEATURE_ICONS: Record<string, typeof QrCode> = { QrCode, MapPin, Smartphone, ShieldCheck, BarChart3, UsersRound };

export default function Home() {
  const { t, locale } = useLocale();
  const [config, setConfig] = useState<PublicLandingConfig | null>(null);
  const [demoOpen, setDemoOpen] = useState(false);
  const [demoState, setDemoState] = useState<"idle" | "sending" | "success" | "error">("idle");
  const [demoError, setDemoError] = useState("");
  const [secondsLeft, setSecondsLeft] = useState(15);
  const [qrCycle, setQrCycle] = useState(0);
  const [scanNotice, setScanNotice] = useState(false);
  const [teacherCount, setTeacherCount] = useState(25);
  const [workflow, setWorkflow] = useState<"teacher" | "student" | "admin">("teacher");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const demoDialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    void fetchPublicLandingConfig().then((result) => { if (active) setConfig(result.data); }).catch(() => { if (active) setConfig(null); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => setSecondsLeft((value) => {
      if (value <= 1) { setQrCycle((cycle) => cycle + 1); return 15; }
      return value - 1;
    }), 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!demoOpen) return;
    const previouslyFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    demoDialogRef.current?.querySelector<HTMLElement>("input")?.focus();
    const handleKeys = (event: KeyboardEvent) => {
      if (event.key === "Escape") { setDemoOpen(false); return; }
      if (event.key !== "Tab" || !demoDialogRef.current) return;
      const focusable = Array.from(demoDialogRef.current.querySelectorAll<HTMLElement>("button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href]"));
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    };
    window.addEventListener("keydown", handleKeys);
    return () => { window.removeEventListener("keydown", handleKeys); previouslyFocused?.focus(); };
  }, [demoOpen]);

  const localSetting = (key: "hero_badge" | "hero_title" | "hero_subtitle", fallback: string) => config?.settings?.[key]?.[locale === "km" ? "kh" : "en"] || fallback;
  const maintenanceMode = config?.settings?.maintenance_mode?.en === "true";
  const features = useMemo(() => {
    const remote = !config || (!config.features_configured && config.features.length === 0)
      ? FALLBACK_FEATURES as PublicFeature[]
      : config.features;
    return remote.map((feature) => ({
      icon: FEATURE_ICONS[feature.icon] ?? QrCode,
      title: locale === "km" ? feature.title_kh : feature.title_en,
      description: locale === "km" ? feature.description_kh : feature.description_en,
      badge: locale === "km" ? feature.badge_kh : feature.badge_en,
    }));
  }, [config, locale]);

  const steps = [
    { number: "01", icon: CalendarDays, title: t("Open a class session"), description: t("A teacher starts attendance for an assigned class.") },
    { number: "02", icon: QrCode, title: t("Students scan to check in"), description: t("Students scan the session QR code while they are in the classroom.") },
    { number: "03", icon: Check, title: t("Review the results"), description: t("Attendance records are ready for teachers and administrators to review.") },
  ];

  const roles = [
    { icon: GraduationCap, title: t("For teachers"), description: t("See your classes, take attendance, and review class history.") },
    { icon: UsersRound, title: t("For students"), description: t("Check in to class and review your attendance records.") },
    { icon: Building2, title: t("For administrators"), description: t("Manage academic records, schedules, access, and attendance reporting.") },
  ];

  async function sendDemoRequest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setDemoState("sending"); setDemoError("");
    const form = new FormData(event.currentTarget);
    try {
      await submitDemoRequest({
        school_name: String(form.get("school_name") ?? ""),
        contact_name: String(form.get("contact_name") ?? ""),
        role: String(form.get("role") ?? ""),
        phone_or_telegram: String(form.get("phone_or_telegram") ?? ""),
        student_count: Number(form.get("student_count")),
      });
      setDemoState("success");
    } catch (caught) {
      setDemoState("error");
      setDemoError(caught instanceof Error ? caught.message : t("Could not send demo request."));
    }
  }

  return (
    <main className="relative isolate min-h-dvh overflow-hidden bg-canvas text-ink">
      {maintenanceMode && <div role="status" className="bg-amber-500 px-4 py-2 text-center text-sm font-bold text-slate-950">{t("The website is undergoing scheduled maintenance. Please contact us to arrange a demo.")}</div>}
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[46rem] overflow-hidden">
        <div className="absolute -top-56 left-[8%] size-[36rem] rounded-full bg-blue-400/15 blur-[100px] dark:bg-blue-500/10" />
        <div className="absolute -top-40 right-[2%] size-[32rem] rounded-full bg-indigo-400/15 blur-[100px] dark:bg-indigo-500/10" />
        <div className="absolute inset-x-0 top-0 h-full bg-gradient-to-b from-white/60 via-transparent to-transparent dark:from-slate-950/20" />
      </div>

      <header className="sticky top-0 z-30 border-b border-hairline/80 bg-canvas/95 backdrop-blur-xl supports-[backdrop-filter]:bg-canvas/85">
        <div className="relative mx-auto flex h-16 max-w-7xl items-center justify-between gap-2 px-3 sm:h-[4.5rem] sm:gap-4 sm:px-7">
          <Link href="/" aria-label={t("Smart Attendance home")} className="min-w-0 shrink"><BrandLogo iconSize={34} /></Link>
          <nav aria-label={t("Main navigation")} className="hidden items-center gap-4 lg:flex">
            <details className="group relative"><summary className="flex cursor-pointer list-none items-center gap-1 text-sm font-semibold text-muted hover:text-ink">{t("Features")}<ChevronDown className="size-3.5 transition-transform group-open:rotate-180" /></summary><div className="absolute left-0 top-full z-40 mt-3 w-64 rounded-panel border border-hairline bg-card p-2 shadow-lift">{features.map(({ title }, index) => <a key={title} href="#features" className="block rounded-control px-3 py-2 text-sm font-medium text-ink hover:bg-canvas">{title}{index === 0 && <span className="ml-2 rounded-pill bg-brand-500/10 px-2 py-0.5 text-[10px] font-bold text-brand-600 dark:text-brand-300">{t("New")}</span>}</a>)}</div></details>
            <span className="rounded-pill bg-brand-500/10 px-2 py-1 text-[10px] font-bold text-brand-600 dark:text-brand-300">{t("New features")}</span>
            <details className="group relative"><summary className="flex cursor-pointer list-none items-center gap-1 text-sm font-semibold text-muted hover:text-ink">{t("Solutions")}<ChevronDown className="size-3.5 transition-transform group-open:rotate-180" /></summary><div className="absolute left-0 top-full z-40 mt-3 w-52 rounded-panel border border-hairline bg-card p-2 shadow-lift"><a href="#for-your-school" className="block rounded-control px-3 py-2 text-sm hover:bg-canvas">{t("For teachers")}</a><a href="#for-your-school" className="block rounded-control px-3 py-2 text-sm hover:bg-canvas">{t("For students")}</a><a href="#for-your-school" className="block rounded-control px-3 py-2 text-sm hover:bg-canvas">{t("For administrators")}</a></div></details>
            <a href="#pricing" className="text-sm font-semibold text-muted transition-colors hover:text-ink">{t("Pricing")}</a>
            <a href="#how-it-works" className="text-sm font-semibold text-muted transition-colors hover:text-ink">{t("How it works")}</a>
            <a href="#for-your-school" className="text-sm font-semibold text-muted transition-colors hover:text-ink">{t("For your school")}</a>
          </nav>
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-3">
            <LanguageSwitcher compact />
            <Button size="sm" variant="secondary" className="hidden xl:inline-flex" onClick={() => { setDemoState("idle"); setDemoOpen(true); }}>{t("Book a demo")}</Button>
            <Link href="/login" className="hidden sm:block"><Button size="sm">{t("Sign in")}<ArrowRight className="size-4" /></Button></Link>
            <button type="button" aria-label={mobileMenuOpen ? t("Close menu") : t("Open menu")} aria-expanded={mobileMenuOpen} aria-controls="public-mobile-menu" onClick={() => setMobileMenuOpen((open) => !open)} className="inline-flex size-9 shrink-0 items-center justify-center rounded-control border border-hairline bg-card text-ink transition-colors hover:bg-canvas focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 lg:hidden">
              {mobileMenuOpen ? <span aria-hidden="true" className="text-xl leading-none">×</span> : <Menu aria-hidden="true" className="size-4.5" />}
            </button>
          </div>
          {mobileMenuOpen && <nav id="public-mobile-menu" aria-label={t("Main navigation")} className="absolute inset-x-3 top-[calc(100%+0.5rem)] z-50 grid gap-1 rounded-panel border border-hairline bg-card p-2 shadow-lift sm:inset-x-7 lg:hidden">
            {[["#features", t("Features")], ["#for-your-school", t("Solutions")], ["#pricing", t("Pricing")], ["#how-it-works", t("How it works")], ["#for-your-school", t("For your school")]].map(([href, label]) => <a key={`${href}-${label}`} href={href} onClick={() => setMobileMenuOpen(false)} className="flex min-h-11 items-center rounded-control px-3 text-sm font-semibold text-ink transition-colors hover:bg-canvas focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500">{label}</a>)}
            <div className="mt-1 grid grid-cols-2 gap-2 border-t border-hairline pt-2">
              <Button size="sm" variant="secondary" className="w-full" onClick={() => { setMobileMenuOpen(false); setDemoState("idle"); setDemoOpen(true); }}>{t("Book a demo")}</Button>
              <Link href="/login" onClick={() => setMobileMenuOpen(false)}><Button size="sm" className="w-full">{t("Sign in")}<ArrowRight className="size-4" /></Button></Link>
            </div>
          </nav>}
        </div>
      </header>

      <section className="mx-auto grid max-w-7xl items-center gap-12 px-4 pb-20 pt-14 sm:px-7 sm:pt-20 lg:grid-cols-[1.05fr_0.95fr] lg:gap-16 lg:pb-28 lg:pt-24">
        <div className="animate-fade-up">
          <div className="inline-flex items-center gap-2 rounded-pill border border-brand-200/70 bg-brand-50/80 px-3 py-1.5 text-xs font-bold text-brand-700 dark:border-brand-400/20 dark:bg-brand-500/10 dark:text-brand-300">
            <span className="size-2 rounded-full bg-success" />{localSetting("hero_badge", t("Attendance made simpler"))}
          </div>
          <h1 className="font-display mt-6 max-w-2xl text-4xl leading-[1.07] font-extrabold tracking-tight text-balance sm:text-6xl lg:text-[4.25rem]">
            {localSetting("hero_title", t("Make every class count."))}<br /><span className="text-gradient-brand">{t("Skip the roll call.")}</span>
          </h1>
          <p className="mt-6 max-w-xl text-base leading-7 text-muted sm:text-lg sm:leading-8">
            {localSetting("hero_subtitle", t("A simpler way for schools to take attendance. Teachers start a class session, students scan a live QR code, and attendance is ready to review."))}
          </p>
          <div className="mt-8 flex flex-col items-start gap-3 sm:flex-row sm:items-center">
            <Button size="lg" onClick={() => { setDemoState("idle"); setDemoOpen(true); }}>{t("Book a demo")}<ArrowRight className="size-4.5" /></Button>
            <a href="#how-it-works" className="inline-flex min-h-12 items-center gap-2 rounded-control px-4 text-sm font-bold text-ink transition-colors hover:bg-card">
              {t("See how it works")}<ArrowDown className="size-4 text-muted" />
            </a>
          </div>
          <div className="mt-7"><PublicApiStatus /></div>
        </div>

        <div className="relative mx-auto min-w-0 w-full max-w-xl lg:ml-auto">
          <div aria-hidden="true" className="absolute -inset-5 rounded-[2rem] bg-gradient-to-br from-brand-400/20 via-indigo-400/10 to-emerald-400/15 blur-2xl" />
          <Card className="relative min-w-0 overflow-hidden rounded-[1.75rem] border-slate-700/70 bg-slate-950 p-4 text-white shadow-2xl shadow-blue-950/20 dark:bg-slate-900 sm:p-7">
            <div className="flex items-center justify-between gap-3 border-b border-white/10 pb-5">
              <div className="flex items-center gap-3"><span className="flex size-10 items-center justify-center rounded-xl bg-blue-500/15 text-blue-300"><BookOpen className="size-5" /></span><div><p className="text-sm font-bold">{t("Class attendance")}</p><p className="mt-0.5 text-xs text-slate-400">{t("A simple check-in flow")}</p></div></div>
              <span className="inline-flex items-center gap-1.5 rounded-pill border border-emerald-400/20 bg-emerald-400/10 px-2.5 py-1 text-[11px] font-semibold text-emerald-300"><span className="size-1.5 rounded-full bg-emerald-400" />{t("QR check-in")}</span>
            </div>
            <div className="grid items-center gap-5 py-6 sm:grid-cols-[1fr_auto] sm:gap-7">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.16em] text-blue-300">{t("Student check-in")}</p>
                <h2 className="font-display mt-2 text-2xl font-bold leading-tight sm:text-3xl">{t("Scan. Verify. Done.")}</h2>
                <p className="mt-3 max-w-xs text-sm leading-6 text-slate-400">{t("A rotating code helps keep each class check-in tied to its live session.")}</p>
              </div>
              <div className="mx-auto flex size-36 items-center justify-center rounded-2xl border border-white/10 bg-white p-3 shadow-lg shadow-blue-950/30 sm:size-40">
                <QRCodeSVG value={`smart-attendance-demo-${qrCycle}`} title={t("Illustrative demo QR code")} className="size-full" fgColor="#0F172A" bgColor="#FFFFFF" level="M" />
              </div>
            </div>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2.5">
              <span className="text-xs font-medium text-slate-300">{t("Demo code refreshes in")} <strong className="font-mono text-white">00:{String(secondsLeft).padStart(2, "0")}</strong></span>
              <button type="button" onClick={() => { setScanNotice(true); window.setTimeout(() => setScanNotice(false), 4000); }} className="min-h-9 rounded-lg bg-blue-600 px-3 text-xs font-bold text-white transition-colors hover:bg-blue-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-300">{t("Simulate student scan")}</button>
            </div>
            <div aria-live="polite" className="min-h-0">{scanNotice && <p role="status" className="mb-4 animate-fade-up rounded-xl border border-emerald-400/25 bg-emerald-400/10 px-3 py-2 text-xs font-semibold text-emerald-300">✓ {t("Ry Ranuth checked in. GPS and QR verified.")}</p>}</div>
            <div className="grid grid-cols-3 gap-2 border-t border-white/10 pt-4">
              {[t("Live QR"), t("Class location"), t("Attendance record")].map((label, index) => <div key={label} className="flex min-h-10 items-center justify-center gap-1.5 rounded-lg bg-white/[0.04] px-2 text-center text-[10px] font-semibold text-slate-300 sm:text-xs"><Check className={`size-3.5 shrink-0 ${index === 1 ? "text-emerald-400" : "text-blue-300"}`} />{label}</div>)}
            </div>
          </Card>
          <div className="absolute -bottom-5 -left-2 hidden items-center gap-2 rounded-xl border border-hairline bg-card px-3 py-2.5 shadow-lift sm:flex lg:-left-8">
            <span className="flex size-9 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"><ShieldCheck className="size-5" /></span>
            <div><p className="text-xs font-bold">{t("Verified at check-in")}</p><p className="mt-0.5 text-[10px] text-muted">{t("QR and location checks")}</p></div>
          </div>
        </div>
      </section>

      <section id="features" className="scroll-mt-24 border-y border-hairline bg-card/55">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-7 sm:py-20">
          <div className="max-w-2xl"><p className="text-xs font-bold uppercase tracking-[0.16em] text-brand-600 dark:text-brand-400">{t("Built for the classroom")}</p><h2 className="font-display mt-3 text-3xl font-extrabold tracking-tight sm:text-4xl">{t("Attendance tools that fit the school day.")}</h2><p className="mt-4 leading-7 text-muted">{t("Keep the routine simple for students and give staff a clearer view of attendance activity.")}</p></div>
          <div className="mt-9 grid gap-4 md:grid-cols-3">
            {features.map(({ icon: Icon, title, description, badge }, index) => <Card key={title} className="group p-6 transition-all duration-200 hover:-translate-y-1 hover:border-brand-300 hover:shadow-lift"><span className={`flex size-12 items-center justify-center rounded-xl ${index === 1 ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400" : index === 2 ? "bg-violet-500/10 text-violet-600 dark:text-violet-400" : "bg-brand-500/10 text-brand-600 dark:text-brand-400"}`}><Icon className="size-5.5" /></span>{badge && <span className="mt-4 inline-flex rounded-pill bg-brand-500/10 px-2.5 py-1 text-[10px] font-bold text-brand-600 dark:text-brand-300">{badge}</span>}<h3 className="font-display mt-3 text-lg font-bold">{title}</h3><p className="mt-2 text-sm leading-6 text-muted">{description}</p></Card>)}
          </div>
        </div>
      </section>

      {config?.live_stats && <section aria-label={t("Live campus statistics")} className="border-b border-hairline bg-card/30"><div className="mx-auto grid max-w-7xl grid-cols-2 gap-3 px-4 py-8 sm:grid-cols-4 sm:px-7">{([ ["students", t("Students")], ["teachers", t("Teachers")], ["departments", t("Departments")], ["classrooms", t("Classrooms")] ] as const).map(([key, label]) => <div key={key} className="rounded-control border border-hairline bg-card px-4 py-3"><p className="text-xs font-semibold text-muted">{label}</p><p className="mt-1 font-display text-2xl font-extrabold">{config.live_stats?.[key].toLocaleString()}</p></div>)}</div></section>}

      <section id="how-it-works" className="scroll-mt-24 mx-auto max-w-7xl px-4 py-16 sm:px-7 sm:py-20">
        <div className="mx-auto max-w-2xl text-center"><p className="text-xs font-bold uppercase tracking-[0.16em] text-brand-600 dark:text-brand-400">{t("Three simple steps")}</p><h2 className="font-display mt-3 text-3xl font-extrabold tracking-tight sm:text-4xl">{t("From class start to clear records.")}</h2></div>
        <div className="mt-10 grid gap-4 md:grid-cols-3">
          {steps.map(({ number, icon: Icon, title, description }) => <Card key={number} className="relative p-6 sm:p-7"><div className="flex items-center justify-between"><span className="font-display text-sm font-extrabold tracking-widest text-brand-600 dark:text-brand-400">{number}</span><span className="flex size-11 items-center justify-center rounded-xl bg-canvas text-brand-600 dark:text-brand-400"><Icon className="size-5" /></span></div><h3 className="font-display mt-6 text-lg font-bold">{title}</h3><p className="mt-2 text-sm leading-6 text-muted">{description}</p></Card>)}
        </div>
      </section>

      <section id="for-your-school" className="scroll-mt-24 border-y border-hairline bg-card/55">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 py-16 sm:px-7 sm:py-20 lg:grid-cols-[0.8fr_1.2fr] lg:items-center">
          <div><p className="text-xs font-bold uppercase tracking-[0.16em] text-brand-600 dark:text-brand-400">{t("One workspace, clear roles")}</p><h2 className="font-display mt-3 text-3xl font-extrabold tracking-tight sm:text-4xl">{t("The right tools for every role.")}</h2><p className="mt-4 leading-7 text-muted">{t("Each person gets a workspace built around the attendance work they need to do.")}</p><Link href="/login" className="mt-6 inline-flex items-center gap-2 text-sm font-bold text-brand-600 transition-colors hover:text-brand-700 dark:text-brand-400">{t("Open your workspace")}<ArrowRight className="size-4" /></Link></div>
          <div className="grid gap-3 sm:grid-cols-3">{roles.map(({ icon: Icon, title, description }) => <Card key={title} className="p-5"><span className="flex size-10 items-center justify-center rounded-lg bg-brand-500/10 text-brand-600 dark:text-brand-400"><Icon className="size-5" /></span><h3 className="font-display mt-4 text-sm font-bold">{title}</h3><p className="mt-2 text-xs leading-5 text-muted">{description}</p></Card>)}</div>
        </div>
      </section>

      <section id="pricing" className="scroll-mt-24 mx-auto grid max-w-7xl gap-8 px-4 py-16 sm:px-7 sm:py-20 lg:grid-cols-2">
        <Card className="p-6 sm:p-8"><p className="text-xs font-bold uppercase tracking-[0.16em] text-brand-600 dark:text-brand-400">{t("Attendance planning")}</p><h2 className="font-display mt-3 text-2xl font-extrabold">{t("Estimate time saved each week")}</h2><p className="mt-2 text-sm leading-6 text-muted">{t("Adjust the teacher count to estimate time saved compared with taking a roll call.")}</p><label className="mt-6 block text-sm font-semibold">{t("Number of teachers")}: <span className="text-brand-600 dark:text-brand-400">{teacherCount}</span><input type="range" min="1" max="100" value={teacherCount} onChange={(event) => setTeacherCount(Number(event.target.value))} className="mt-3 w-full accent-brand-600" /></label><div className="mt-5 rounded-control bg-brand-500/10 p-4"><p className="text-sm text-muted">{t("Estimated time saved per week")}</p><p className="font-display mt-1 text-3xl font-extrabold text-brand-600 dark:text-brand-300">{Math.round(teacherCount * 5 * 5 / 60 * 10) / 10} {t("hours")}</p><p className="mt-1 text-xs text-muted">{t("Estimate assumes five minutes saved per teacher, five class days per week.")}</p></div></Card>
        <Card className="p-6 sm:p-8"><p className="text-xs font-bold uppercase tracking-[0.16em] text-brand-600 dark:text-brand-400">{t("Built for your school")}</p><h2 className="font-display mt-3 text-2xl font-extrabold">{t("See the workflow for each role")}</h2><div role="tablist" aria-label={t("Choose a role")} className="mt-5 flex flex-wrap gap-2">{([ ["teacher", t("Teachers")], ["student", t("Students")], ["admin", t("Administrators")] ] as const).map(([role, label]) => <button key={role} type="button" role="tab" aria-selected={workflow === role} onClick={() => setWorkflow(role)} className={`min-h-10 rounded-control px-3 text-sm font-semibold ${workflow === role ? "bg-brand-600 text-white" : "bg-canvas text-muted hover:text-ink"}`}>{label}</button>)}</div><p role="tabpanel" className="mt-5 min-h-20 text-sm leading-7 text-muted">{workflow === "teacher" ? t("Teachers open assigned classes, start attendance, and review class records.") : workflow === "student" ? t("Students scan a class session QR code and review their attendance history.") : t("Administrators manage academic records, user access, attendance policies, and reports.")}</p><Button type="button" variant="secondary" onClick={() => { setDemoState("idle"); setDemoOpen(true); }}>{t("Book a demo")}<ArrowRight className="size-4" /></Button></Card>
      </section>

      {config?.partners?.length ? <section className="border-y border-hairline bg-card/55"><div className="mx-auto max-w-7xl px-4 py-12 text-center sm:px-7"><h2 className="font-display text-xl font-bold">{t("Schools using Smart Attendance")}</h2><div className="mt-7 flex flex-wrap items-center justify-center gap-4">{config.partners.map((partner) => <div key={partner.id} className="flex min-h-16 min-w-36 items-center justify-center gap-3 rounded-control border border-hairline bg-card px-5 py-3">{publicPartnerLogoUrl(partner) && <img src={publicPartnerLogoUrl(partner)!} alt="" className="max-h-9 max-w-20 object-contain" />}<span className="text-sm font-bold">{partner.name}</span></div>)}</div></div></section> : null}

      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-7 sm:py-20">
        <div className="relative overflow-hidden rounded-[1.75rem] bg-gradient-to-br from-brand-700 via-blue-700 to-indigo-700 p-7 text-white shadow-xl shadow-blue-950/15 sm:p-10 lg:p-12">
          <div aria-hidden="true" className="absolute -right-20 -top-32 size-80 rounded-full border-[50px] border-white/[0.06]" />
          <div className="relative flex flex-col gap-7 sm:flex-row sm:items-center sm:justify-between"><div className="max-w-2xl"><h2 className="font-display text-2xl font-extrabold tracking-tight sm:text-3xl">{t("Ready to take attendance the simpler way?")}</h2><p className="mt-3 text-sm leading-6 text-blue-100 sm:text-base">{t("Talk with us about bringing Smart Attendance to your school.")}</p></div><Button size="lg" className="shrink-0 bg-white text-brand-700 hover:bg-blue-50" onClick={() => { setDemoState("idle"); setDemoOpen(true); }}>{t("Book a demo")}<ArrowRight className="size-4.5" /></Button></div>
        </div>
      </section>

      <footer className="border-t border-hairline">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-7 text-xs text-muted sm:flex-row sm:items-center sm:justify-between sm:px-7"><BrandLogo iconSize={30} /><p>{t("A clearer way to manage class attendance.")}</p><Link href="/login" className="font-bold text-brand-600 hover:underline dark:text-brand-400">{t("Sign in")}</Link></div>
      </footer>

      {demoOpen && <div role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setDemoOpen(false); }} className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"><section ref={demoDialogRef} role="dialog" aria-modal="true" aria-labelledby="demo-dialog-title" className="max-h-[92dvh] w-full max-w-xl overflow-y-auto rounded-panel border border-hairline bg-card p-5 shadow-lift sm:p-7"><div className="mb-5 flex items-start justify-between gap-4"><div><h2 id="demo-dialog-title" className="font-display text-xl font-extrabold">{t("Book a demo")}</h2><p className="mt-1 text-sm text-muted">{t("Tell us a little about your school and we will follow up.")}</p></div><button type="button" aria-label={t("Close")} onClick={() => setDemoOpen(false)} className="rounded-control px-3 py-2 text-muted hover:bg-canvas">×</button></div>
        {demoState === "success" ? <div role="status" className="rounded-control border border-success/20 bg-success-soft p-5 text-success"><p className="font-bold">{t("Your demo request has been received.")}</p><p className="mt-1 text-sm">{t("Our team will contact you using the details you provided.")}</p><Button type="button" className="mt-4" onClick={() => setDemoOpen(false)}>{t("Done")}</Button></div> : <form onSubmit={sendDemoRequest} className="grid gap-4 sm:grid-cols-2">
          <DemoInput name="school_name" label={t("School name")} required />
          <DemoInput name="contact_name" label={t("Contact person")} required />
          <label className="block text-sm font-semibold">{t("Your role")}<select name="role" required defaultValue="" className="mt-1 block h-11 w-full rounded-control border border-hairline bg-canvas px-3 text-sm"><option value="" disabled>{t("Choose a role")}</option><option>{t("School administrator")}</option><option>{t("Teacher")}</option><option>{t("Other")}</option></select></label>
          <DemoInput name="phone_or_telegram" label={t("Phone or Telegram") } required />
          <DemoInput name="student_count" label={t("Approximate student count")} type="number" min="1" max="1000000" required />
          {demoState === "error" && <p role="alert" className="rounded-control bg-danger-soft p-3 text-sm text-danger sm:col-span-2">{demoError}</p>}
          <div className="flex justify-end gap-3 sm:col-span-2"><Button type="button" variant="secondary" onClick={() => setDemoOpen(false)}>{t("Cancel")}</Button><Button type="submit" loading={demoState === "sending"}>{t("Send demo request")}</Button></div>
        </form>}
      </section></div>}
    </main>
  );
}

function DemoInput({ name, label, type = "text", min, max, required = false }: { name: string; label: string; type?: string; min?: string; max?: string; required?: boolean }) {
  return <label className="block text-sm font-semibold">{label}<input name={name} type={type} min={min} max={max} required={required} className="mt-1 block h-11 w-full rounded-control border border-hairline bg-canvas px-3 text-sm font-normal text-ink outline-none focus:border-brand-500" /></label>;
}
