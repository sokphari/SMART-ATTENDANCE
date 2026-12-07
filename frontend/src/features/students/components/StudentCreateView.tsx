"use client";

import { useLocale } from "@/i18n/LocaleProvider";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Plus } from "lucide-react";
import { ApiError, apiFetch } from "@/lib/api/client";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { PageHeader } from "@/components/ui/PageHeader";
import { createStudent, fetchDepartments } from "../api";
import type { DepartmentOption, StudentInput } from "../types";
import { fetchSemesterOptions } from "@/features/schedules/api";

const initialForm: StudentInput = { name: "", email: "", password: "", department_id: 0, year_level: 1, phone: "", gender: null, status: "active" };

export function StudentCreateView() {
  const { t } = useLocale();
  const router = useRouter();
  const [form, setForm] = useState<StudentInput>(initialForm);
  const [departments, setDepartments] = useState<DepartmentOption[]>([]);
  const [programs, setPrograms] = useState<{ id: number; department_id: number; name: string; code: string }[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [activeSemesterCount, setActiveSemesterCount] = useState<number | null>(null);
  const [semesterCheckFailed, setSemesterCheckFailed] = useState(false);

  useEffect(() => {
    fetchDepartments().then((result) => setDepartments(result.data)).catch(() => setError("Could not load departments. Please refresh and try again."));
    apiFetch<{ data: { id: number; department_id: number; name: string; code: string }[] }>("/api/v1/admin/programs?status=active&per_page=100").then(result => setPrograms(result.data)).catch(() => setPrograms([]));
    fetchSemesterOptions()
      .then(({ data }) => setActiveSemesterCount(data.filter((semester) => semester.status === "active").length))
      .catch(() => setSemesterCheckFailed(true));
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    if (form.status === "active" && activeSemesterCount !== 1) {
      setError(semesterCheckFailed
        ? t("Could not verify the active semester. Refresh the page or create this account as inactive.")
        : t("An active student needs exactly one active semester. Set up the academic year and semester before creating an active student."));
      setSaving(false);
      return;
    }
    try {
      const result = await createStudent({ ...form, department_id: Number(form.department_id), year_level: Number(form.year_level) });
      router.replace(`/students/${result.data.id}`);
    } catch (caught) {
      if (caught instanceof ApiError && Object.values(caught.errors).flat()[0]) {
        setError(Object.values(caught.errors).flat()[0]);
      } else if (caught instanceof ApiError && caught.status >= 500) {
        setError(`${t("The server could not create the student. Check the production server logs; the request was not confirmed.")}${caught.requestId ? ` ${t("Request ID")}: ${caught.requestId}` : ""}`);
      } else if (caught instanceof ApiError && caught.status === 0) {
        setError(t("The request timed out or the server is waking up. Check the student list before retrying to avoid a duplicate."));
      } else {
        setError(caught instanceof ApiError ? caught.message : t("Could not create student."));
      }
      setSaving(false);
    }
  }

  return (
    <>
      <PageHeader title={t("Create student")} description="Add a student profile and create their sign-in account." actions={<Button variant="secondary" size="sm" onClick={() => router.push("/students")}><ArrowLeft className="size-4" />{t("Back to students")}</Button>} />
      <Card className="w-full p-5 sm:p-7">
        {form.status === "active" && activeSemesterCount !== 1 && <p role="status" className="mb-5 rounded-control border border-amber-500/25 bg-amber-500/10 px-4 py-3 text-sm leading-6 text-amber-800 dark:text-amber-200">
          {semesterCheckFailed
            ? t("Could not verify the active semester. Refresh the page or create this account as inactive.")
            : activeSemesterCount === null
              ? t("Checking academic setup…")
              : t("An active student needs exactly one active semester and an active class section in the selected department. Set up academic terms and classes before creating an active student.")}
          {activeSemesterCount === 0 && !semesterCheckFailed && <span className="ml-2 inline-flex gap-3 font-semibold"><a href="/semesters" className="underline underline-offset-2">{t("Semesters")}</a><a href="/class-sections" className="underline underline-offset-2">{t("Class Sections")}</a></span>}
        </p>}
        <form onSubmit={submit} className="grid gap-5 sm:grid-cols-2">
          <Input label={t("Full name")} placeholder={t("e.g. Dara Sok")} required autoComplete="name" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} />
          <Input label={t("Email")} type="email" placeholder={t("e.g. dara.sok@example.com")} required autoComplete="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} />
          <Input label={t("Temporary password")} type="password" placeholder={t("At least 8 characters")} minLength={8} required autoComplete="new-password" value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} />
          <label className="space-y-1.5 text-sm font-semibold">{t("Department")}<select required value={form.department_id || ""} onChange={(event) => setForm({ ...form, department_id: Number(event.target.value), program_id: null })} className="h-11 w-full rounded-control border border-hairline bg-card px-3.5 text-sm font-normal text-ink"><option value="" disabled>{t("Select department")}</option>{departments.map((department) => <option key={department.id} value={department.id}>{department.name} ({department.code})</option>)}</select></label>
          <label className="space-y-1.5 text-sm font-semibold">{t("Program")}<span className="font-normal text-muted">(optional)</span><select value={form.program_id ?? ""} onChange={event => setForm({ ...form, program_id: event.target.value ? Number(event.target.value) : null })} className="h-11 w-full rounded-control border border-hairline bg-card px-3.5 text-sm font-normal text-ink"><option value="">{t("Select program")}</option>{programs.filter(p => p.department_id === form.department_id).map(p => <option key={p.id} value={p.id}>{p.name} ({p.code})</option>)}</select></label>
          <label className="space-y-1.5 text-sm font-semibold">{t("Year level")}<select value={form.year_level} onChange={(event) => setForm({ ...form, year_level: Number(event.target.value) })} className="h-11 w-full rounded-control border border-hairline bg-card px-3.5 text-sm font-normal text-ink">{Array.from({ length: 10 }, (_, index) => <option key={index + 1} value={index + 1}>Year {index + 1}</option>)}</select></label>
          <Input label={t("Phone (optional)")} type="tel" placeholder={t("e.g. +855 12 345 678")} autoComplete="tel" value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} />
          <label className="space-y-1.5 text-sm font-semibold">{t("Gender")}<select required value={form.gender ?? ""} onChange={(event) => setForm({ ...form, gender: event.target.value })} className="h-11 w-full rounded-control border border-hairline bg-card px-3.5 text-sm font-normal text-ink"><option value="" disabled>{t("Select gender")}</option><option value="male">{t("Male")}</option><option value="female">{t("Female")}</option></select></label>
          <label className="space-y-1.5 text-sm font-semibold">{t("Account status")}<select value={form.status} onChange={(event) => { setForm({ ...form, status: event.target.value }); setError(""); }} className="h-11 w-full rounded-control border border-hairline bg-card px-3.5 text-sm font-normal text-ink"><option value="active">{t("Active")}</option><option value="inactive">{t("Inactive")}</option></select></label>
          {error && <p role="alert" className="rounded-control bg-danger-soft px-3 py-2 text-sm text-danger sm:col-span-2">{error}</p>}
          <div className="flex justify-end gap-2 border-t border-hairline pt-4 sm:col-span-2"><Button type="button" variant="secondary" onClick={() => router.push("/students")}>{t("Cancel")}</Button><Button type="submit" loading={saving} disabled={saving || (form.status === "active" && activeSemesterCount !== 1)}><Plus className="size-4" />{t("Create student")}</Button></div>
        </form>
      </Card>
    </>
  );
}
