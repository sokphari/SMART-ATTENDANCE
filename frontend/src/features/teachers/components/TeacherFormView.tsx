"use client";

import { useLocale } from "@/i18n/LocaleProvider";

import { useEffect, useState, type FormEvent } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { AlertCircle, ArrowLeft, Eye, EyeOff, RefreshCw, Save } from "lucide-react";
import { ApiError } from "@/lib/api/client";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { PageHeader } from "@/components/ui/PageHeader";
import { createTeacher, fetchTeacher, fetchTeacherDepartments, updateTeacher } from "../api";
import type { DepartmentOption, TeacherInput } from "../types";

const blankForm: TeacherInput = { name: "", email: "", password: "", teacher_code: "", department_id: 0, phone: "", gender: null, qualifications: "", status: "active" };
const NOTICE_KEY = "sa_teacher_notice";

export function TeacherFormView({ mode }: { mode: "create" | "edit" }) {
  const { t } = useLocale();
  const params = useParams<{ id?: string }>();
  const router = useRouter();
  const id = Number(params.id);
  const [form, setForm] = useState<TeacherInput>(blankForm);
  const [departments, setDepartments] = useState<DepartmentOption[]>([]);
  const [departmentsLoading, setDepartmentsLoading] = useState(true);
  const [departmentsError, setDepartmentsError] = useState("");
  const [departmentReload, setDepartmentReload] = useState(0);
  const [loading, setLoading] = useState(mode === "edit");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  useEffect(() => {
    if (mode === "create") {
      setDepartmentsLoading(true);
      setDepartmentsError("");
      fetchTeacherDepartments()
        .then((result) => setDepartments(result.data))
        .catch((caught) => setDepartmentsError(caught instanceof Error ? caught.message : t("Could not load departments.")))
        .finally(() => setDepartmentsLoading(false));
      return;
    }
    if (!Number.isInteger(id) || id < 1) { setError("Teacher was not found."); setLoading(false); return; }
    setDepartmentsLoading(true);
    setDepartmentsError("");
    Promise.all([fetchTeacher(id), fetchTeacherDepartments()]).then(([teacherResponse, departmentResponse]) => {
      const teacher = teacherResponse.data;
      setDepartments(departmentResponse.data);
      setForm({ name: teacher.user?.name ?? "", email: teacher.user?.email ?? "", teacher_code: teacher.teacher_code, department_id: teacher.department_id, phone: teacher.phone ?? "", gender: teacher.gender, qualifications: teacher.qualifications ?? "", status: teacher.user?.status ?? "active", password: "" });
    }).catch((caught) => {
      const message = caught instanceof ApiError ? caught.message : t("Could not load teacher.");
      setError(message);
      setDepartmentsError(message);
    }).finally(() => { setLoading(false); setDepartmentsLoading(false); });
  }, [departmentReload, id, mode, t]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setSaving(true); setError("");
    const payload = { ...form, department_id: Number(form.department_id) };
    if (mode === "edit" && !payload.password) delete payload.password;
    try {
      if (mode === "create") await createTeacher(payload);
      else await updateTeacher(id, payload);
      try {
        window.sessionStorage.setItem(NOTICE_KEY, mode === "create" ? "Teacher created successfully." : "Teacher updated successfully.");
      } catch {
        // Storage can be unavailable in privacy modes; a saved teacher should
        // still navigate back instead of appearing to fail after the API succeeds.
      }
      router.replace("/teachers");
    } catch (caught) {
      setError(caught instanceof ApiError ? Object.values(caught.errors).flat()[0] ?? caught.message : `Could not ${mode} teacher.`);
      setSaving(false);
    }
  }

  const title = mode === "create" ? "Create teacher" : "Edit teacher";
  return <>
    <PageHeader title={title} description={mode === "create" ? "Add a teacher profile and login account." : "Update teacher profile and account information."} actions={<Button variant="secondary" size="sm" onClick={() => router.push("/teachers")}><ArrowLeft className="size-4" />{t("Back to teachers")}</Button>} />
    {loading ? <Card className="w-full p-8 text-sm text-muted">Loading teacher…</Card> : <Card className="w-full p-5 sm:p-7"><form onSubmit={submit} className="grid gap-5 sm:grid-cols-2">
      <Input label={t("Full name")} placeholder={t("e.g. Sok Dara")} required autoComplete="name" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} />
      <Input label={t("Email")} type="email" placeholder={t("e.g. dara.sok@example.com")} required autoComplete="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} />
      <Input label={t("Teacher ID")} placeholder={t("e.g. TCH-2026-001")} required value={form.teacher_code} onChange={(event) => setForm({ ...form, teacher_code: event.target.value.toUpperCase() })} />
      <Input label={mode === "create" ? "Temporary password" : "New password (optional)"} type={showPassword ? "text" : "password"} placeholder={mode === "create" ? "At least 8 characters" : "Leave blank to keep current password"} minLength={8} required={mode === "create"} autoComplete="new-password" value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} action={<button type="button" onClick={() => setShowPassword((visible) => !visible)} aria-label={t(showPassword ? "Hide password" : "Show password")} aria-pressed={showPassword} className="flex size-8 cursor-pointer items-center justify-center rounded-[10px] text-slate-400 transition-colors hover:bg-brand-50 hover:text-brand-600 dark:hover:bg-slate-800 dark:hover:text-brand-300">{showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}</button>} />
      <label className="space-y-1.5 text-sm font-semibold">{t("Department")}<select required disabled={departmentsLoading || departments.length === 0} value={form.department_id || ""} onChange={(event) => setForm({ ...form, department_id: Number(event.target.value) })} className="h-11 w-full rounded-control border border-hairline bg-card px-3.5 text-sm font-normal text-ink disabled:cursor-not-allowed disabled:opacity-70"><option value="" disabled>{departmentsLoading ? t("Loading departments…") : departments.length === 0 ? t("No active departments available") : t("Select department")}</option>{departments.map((department) => <option key={department.id} value={department.id}>{department.name} ({department.code})</option>)}</select>
        {!departmentsLoading && departmentsError && <span role="alert" className="flex items-start gap-2 text-xs font-medium text-danger"><AlertCircle className="mt-0.5 size-4 shrink-0" />{departmentsError}<button type="button" onClick={() => setDepartmentReload((value) => value + 1)} className="inline-flex shrink-0 items-center gap-1 underline underline-offset-2"><RefreshCw className="size-3" />{t("Retry")}</button></span>}
        {!departmentsLoading && !departmentsError && departments.length === 0 && <span className="block text-xs font-medium text-warning">{t("Create an active department before adding a teacher.")} <Link href="/departments/create" className="text-brand-600 underline underline-offset-2">{t("Create department")}</Link></span>}
      </label>
      <Input label={t("Phone (optional)")} type="tel" placeholder={t("e.g. +855 12 345 678")} autoComplete="tel" value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} />
      <label className="space-y-1.5 text-sm font-semibold">{t("Gender")}<select value={form.gender ?? ""} onChange={(event) => setForm({ ...form, gender: (event.target.value || null) as TeacherInput["gender"] })} className="h-11 w-full rounded-control border border-hairline bg-card px-3.5 text-sm font-normal text-ink"><option value="">{t("Select gender")}</option><option value="male">{t("Male")}</option><option value="female">{t("Female")}</option></select></label>
      <label className="space-y-1.5 text-sm font-semibold sm:col-span-2">{t("Qualifications")}<span className="font-normal text-muted">(optional)</span><textarea rows={3} placeholder={t("Degrees, certifications, or teaching credentials")} value={form.qualifications ?? ""} onChange={event => setForm({ ...form, qualifications: event.target.value })} className="w-full rounded-control border border-hairline bg-card px-3.5 py-3 text-sm font-normal text-ink outline-none focus-visible:ring-4 focus-visible:ring-brand-100" /></label>
      {mode === "edit" && <label className="space-y-1.5 text-sm font-semibold">{t("Account status")}<select value={form.status} onChange={(event) => setForm({ ...form, status: event.target.value })} className="h-11 w-full rounded-control border border-hairline bg-card px-3.5 text-sm font-normal text-ink"><option value="active">{t("Active")}</option><option value="inactive">{t("Inactive")}</option><option value="suspended">{t("Suspended")}</option></select></label>}
      {error && <p role="alert" className="rounded-control bg-danger-soft px-3 py-2 text-sm text-danger sm:col-span-2">{error}</p>}
      <div className="flex flex-col-reverse justify-end gap-2 border-t border-hairline pt-4 sm:col-span-2 sm:flex-row"><Button type="button" variant="secondary" onClick={() => router.push("/teachers")}>{t("Cancel")}</Button><Button type="submit" loading={saving} disabled={mode === "create" && (departmentsLoading || departments.length === 0 || Boolean(departmentsError))}><Save className="size-4" />{mode === "create" ? "Create teacher" : "Save changes"}</Button></div>
    </form></Card>}
  </>;
}
