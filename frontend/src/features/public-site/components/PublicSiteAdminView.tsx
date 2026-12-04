"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Check, ChevronDown, ChevronUp, ImagePlus, LoaderCircle, Pencil, Plus, Save, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { useLocale } from "@/i18n/LocaleProvider";
import { ApiError } from "@/lib/api/client";
import {
  deletePublicFeature, deletePublicPartner, fetchDemoLeads, fetchPublicFeatures, fetchPublicPartners,
  fetchPublicSettings, savePublicFeature, savePublicPartner, savePublicSettings, updateDemoLead,
  uploadPublicPartner, publicPartnerLogoUrl,
} from "@/features/public-site/api";
import type { DemoLead, PublicFeature, PublicPartner, PublicSettingKey } from "@/features/public-site/types";

type Tab = "hero" | "features" | "partners" | "leads";
type SettingDraft = Record<PublicSettingKey, { value_en: string; value_kh: string }>;
const EMPTY_SETTINGS: SettingDraft = {
  hero_badge: { value_en: "", value_kh: "" },
  hero_title: { value_en: "", value_kh: "" },
  hero_subtitle: { value_en: "", value_kh: "" },
  show_live_stats: { value_en: "true", value_kh: "true" },
  maintenance_mode: { value_en: "false", value_kh: "false" },
};

const tabs: Array<{ id: Tab; label: string }> = [
  { id: "hero", label: "Hero & settings" },
  { id: "features", label: "Feature cards" },
  { id: "partners", label: "Partner schools" },
  { id: "leads", label: "Demo leads" },
];

export function PublicSiteAdminView() {
  const { t } = useLocale();
  const [tab, setTab] = useState<Tab>("hero");
  const [settings, setSettings] = useState<SettingDraft>(EMPTY_SETTINGS);
  const [features, setFeatures] = useState<PublicFeature[]>([]);
  const [partners, setPartners] = useState<PublicPartner[]>([]);
  const [leads, setLeads] = useState<DemoLead[]>([]);
  const [leadStatus, setLeadStatus] = useState("all");
  const [newLeadCount, setNewLeadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [featureDraft, setFeatureDraft] = useState<Partial<PublicFeature> | null>(null);
  const [partnerDraft, setPartnerDraft] = useState<Partial<PublicPartner> | null>(null);
  const [partnerFile, setPartnerFile] = useState<File | null>(null);
  const [notesDraft, setNotesDraft] = useState<Record<number, string>>({});

  const load = useCallback(async () => {
    setError("");
    try {
      const [settingsResult, featureResult, partnerResult, leadResult, newLeadsResult] = await Promise.all([
        fetchPublicSettings(), fetchPublicFeatures(), fetchPublicPartners(), fetchDemoLeads("all"), fetchDemoLeads("new"),
      ]);
      const next = { ...EMPTY_SETTINGS };
      for (const item of settingsResult.data) {
        if (item.key in next) next[item.key] = { value_en: item.value_en ?? "", value_kh: item.value_kh ?? "" };
      }
      setSettings(next);
      setFeatures(featureResult.data.data);
      setPartners(partnerResult.data.data);
      setLeads(leadResult.data.data);
      setNewLeadCount(newLeadsResult.data.total);
      setNotesDraft(Object.fromEntries(leadResult.data.data.map((lead) => [lead.id, lead.notes ?? ""])));
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : t("Could not load public website settings."));
    } finally { setLoading(false); }
  }, [t]);

  useEffect(() => { void load(); }, [load]);

  async function saveSettings(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError(""); setNotice("");
    try {
      await savePublicSettings((Object.keys(settings) as PublicSettingKey[]).map((key) => ({ key, ...settings[key] })));
      setNotice(t("Public website settings saved."));
    } catch (caught) { setError(caught instanceof ApiError ? caught.message : t("Could not save public website settings.")); }
    finally { setBusy(false); }
  }

  async function saveFeature(event: FormEvent) {
    event.preventDefault(); if (!featureDraft) return;
    setBusy(true); setError("");
    try {
      const result = await savePublicFeature(featureDraft as Pick<PublicFeature, "icon" | "title_en" | "title_kh" | "description_en" | "description_kh"> & Partial<PublicFeature>, featureDraft.id);
      setFeatures((current) => featureDraft.id ? current.map((item) => item.id === result.data.id ? result.data : item) : [...current, result.data]);
      setFeatureDraft(null); setNotice(t("Feature card saved."));
    } catch (caught) { setError(caught instanceof ApiError ? Object.values(caught.errors).flat()[0] ?? caught.message : t("Could not save feature card.")); }
    finally { setBusy(false); }
  }

  async function removeFeature(id: number) {
    setBusy(true); setError("");
    try { await deletePublicFeature(id); setFeatures((current) => current.filter((item) => item.id !== id)); setNotice(t("Feature card deleted.")); }
    catch (caught) { setError(caught instanceof ApiError ? caught.message : t("Could not delete feature card.")); }
    finally { setBusy(false); }
  }

  async function toggleFeature(feature: PublicFeature) {
    try {
      const result = await savePublicFeature({ ...feature, is_active: !feature.is_active }, feature.id);
      setFeatures((current) => current.map((item) => item.id === feature.id ? result.data : item));
    } catch (caught) { setError(caught instanceof ApiError ? caught.message : t("Could not update feature card.")); }
  }

  async function savePartner(event: FormEvent) {
    event.preventDefault(); if (!partnerDraft) return;
    setBusy(true); setError("");
    try {
      const payload = { name: partnerDraft.name ?? "", logo_url: partnerDraft.logo_url || null, sort_order: partnerDraft.sort_order ?? partners.length + 1, is_active: partnerDraft.is_active ?? true };
      let result;
      if (partnerFile && partnerDraft.id) {
        const uploaded = await uploadPublicPartner({ ...payload, logo: partnerFile }, partnerDraft.id);
        result = await savePublicPartner({ ...payload, logo_url: uploaded.data.logo_url }, partnerDraft.id);
      } else if (partnerFile) {
        result = await uploadPublicPartner({ ...payload, logo: partnerFile });
      } else {
        result = await savePublicPartner(payload, partnerDraft.id);
      }
      setPartners((current) => partnerDraft.id ? current.map((item) => item.id === result.data.id ? result.data : item) : [...current, result.data]);
      setPartnerDraft(null); setPartnerFile(null); setNotice(t("Partner school saved."));
    } catch (caught) { setError(caught instanceof ApiError ? Object.values(caught.errors).flat()[0] ?? caught.message : t("Could not save partner school.")); }
    finally { setBusy(false); }
  }

  async function togglePartner(partner: PublicPartner) {
    try {
      const result = await savePublicPartner({ name: partner.name, logo_url: partner.logo_url, sort_order: partner.sort_order, is_active: !partner.is_active }, partner.id);
      setPartners((current) => current.map((item) => item.id === partner.id ? result.data : item));
    } catch (caught) { setError(caught instanceof ApiError ? caught.message : t("Could not update partner school.")); }
  }

  async function removePartner(id: number) {
    try { await deletePublicPartner(id); setPartners((current) => current.filter((item) => item.id !== id)); setNotice(t("Partner school deleted.")); }
    catch (caught) { setError(caught instanceof ApiError ? caught.message : t("Could not delete partner school.")); }
  }

  async function updateLead(lead: DemoLead, input: { status?: DemoLead["status"]; notes?: string }) {
    try {
      const result = await updateDemoLead(lead.id, input);
      setLeads((current) => input.status && leadStatus !== "all" && input.status !== leadStatus
        ? current.filter((item) => item.id !== lead.id)
        : current.map((item) => item.id === lead.id ? result.data : item));
      setNewLeadCount((current) => Math.max(0, current + (lead.status === "new" && input.status !== "new" ? -1 : lead.status !== "new" && input.status === "new" ? 1 : 0)));
      setNotice(t("Demo lead updated."));
    } catch (caught) { setError(caught instanceof ApiError ? caught.message : t("Could not update demo lead.")); }
  }

  const toggleSetting = (key: "show_live_stats" | "maintenance_mode") => {
    const enabled = settings[key].value_en === "true";
    const value = String(!enabled);
    setSettings((current) => ({ ...current, [key]: { value_en: value, value_kh: value } }));
  };

  return <div className="w-full">
    <PageHeader title={t("Public Website")} description={t("Manage the public landing page and review demo requests.")} />
    {error && <p role="alert" className="mb-4 rounded-control bg-danger-soft px-4 py-3 text-sm text-danger">{error}</p>}
    {notice && <p role="status" className="mb-4 flex items-center gap-2 rounded-control bg-success-soft px-4 py-3 text-sm text-success"><Check className="size-4" />{notice}</p>}
    <Card className="overflow-hidden">
      <div role="tablist" aria-label={t("Public website sections")} className="flex flex-wrap gap-1 border-b border-hairline p-2">
        {tabs.map((item) => <button key={item.id} id={`public-tab-${item.id}`} type="button" role="tab" aria-selected={tab === item.id} onClick={() => setTab(item.id)} className={`min-h-10 rounded-control px-3 text-sm font-semibold ${tab === item.id ? "bg-brand-600 text-white" : "text-muted hover:bg-canvas hover:text-ink"}`}>{t(item.label)}{item.id === "leads" && newLeadCount > 0 && <span className="ml-2 rounded-pill bg-danger px-2 py-0.5 text-[10px] text-white">{newLeadCount}</span>}</button>)}
      </div>
      {loading ? <div className="flex min-h-52 items-center justify-center gap-2 text-sm text-muted"><LoaderCircle className="size-4 animate-spin" />{t("Loading public website settings…")}</div> : <div role="tabpanel" aria-labelledby={`public-tab-${tab}`} className="p-4 sm:p-6">
        {tab === "hero" && <form onSubmit={saveSettings} className="space-y-5">
          <div className="grid gap-4 lg:grid-cols-2">
            {(["hero_title", "hero_subtitle", "hero_badge"] as const).map((key) => <div key={key} className="rounded-panel border border-hairline p-4">
              <h2 className="mb-3 text-sm font-bold">{t(key === "hero_title" ? "Hero headline" : key === "hero_subtitle" ? "Hero subtitle" : "Announcement badge")}</h2>
              <label className="mb-3 block text-xs font-semibold text-muted">{t("English (EN)")}<textarea required value={settings[key].value_en} onChange={(event) => setSettings((current) => ({ ...current, [key]: { ...current[key], value_en: event.target.value } }))} className="mt-1.5 min-h-20 w-full rounded-control border border-hairline bg-canvas p-3 text-sm text-ink outline-none focus:border-brand-500" /></label>
              <label className="block text-xs font-semibold text-muted">{t("Khmer (KH)")}<textarea required value={settings[key].value_kh} onChange={(event) => setSettings((current) => ({ ...current, [key]: { ...current[key], value_kh: event.target.value } }))} className="mt-1.5 min-h-20 w-full rounded-control border border-hairline bg-canvas p-3 text-sm text-ink outline-none focus:border-brand-500" /></label>
            </div>)}
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {(["show_live_stats", "maintenance_mode"] as const).map((key) => { const label = t(key === "show_live_stats" ? "Show live campus statistics" : "Maintenance mode"); return <div key={key} className="flex min-h-14 items-center justify-between gap-4 rounded-control border border-hairline px-4 text-sm font-semibold"><span>{label}</span><Toggle label={label} checked={settings[key].value_en === "true"} onChange={() => toggleSetting(key)} /></div>; })}
          </div>
          <div className="flex justify-end"><Button type="submit" loading={busy}><Save className="size-4" />{t("Save changes")}</Button></div>
        </form>}

        {tab === "features" && <section aria-label={t("Feature cards")}>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-display text-lg font-bold">{t("Feature cards")}</h2><p className="text-sm text-muted">{t("Control which product features appear on the landing page.")}</p></div><Button type="button" onClick={() => setFeatureDraft({ icon: "QrCode", title_en: "", title_kh: "", description_en: "", description_kh: "", badge_en: "", badge_kh: "", sort_order: features.length + 1, is_active: true })}><Plus className="size-4" />{t("Add feature")}</Button></div>
          <div className="space-y-3">{features.map((feature) => <div key={feature.id} className="flex flex-wrap items-center gap-3 rounded-control border border-hairline p-3"><div className="min-w-0 flex-1"><p className="font-semibold">{feature.title_en}</p><p className="text-sm text-muted">{feature.title_kh}</p></div><div className="flex items-center gap-2 text-xs"><Toggle label={t("Visible")} checked={feature.is_active} onChange={() => void toggleFeature(feature)} /></div><span className="text-xs text-muted">#{feature.sort_order}</span><Button type="button" size="icon" variant="secondary" aria-label={t("Move up")} onClick={() => void savePublicFeature({ ...feature, sort_order: Math.max(0, feature.sort_order - 1) }, feature.id).then((result) => setFeatures((items) => items.map((item) => item.id === feature.id ? result.data : item))).catch((caught) => setError(caught instanceof Error ? caught.message : t("Could not update feature card.")))}><ChevronUp className="size-4" /></Button><Button type="button" size="icon" variant="secondary" aria-label={t("Move down")} onClick={() => void savePublicFeature({ ...feature, sort_order: feature.sort_order + 1 }, feature.id).then((result) => setFeatures((items) => items.map((item) => item.id === feature.id ? result.data : item))).catch((caught) => setError(caught instanceof Error ? caught.message : t("Could not update feature card.")))}><ChevronDown className="size-4" /></Button><Button type="button" size="icon" variant="secondary" aria-label={t("Edit")} onClick={() => setFeatureDraft(feature)}><Pencil className="size-4" /></Button><Button type="button" size="icon" variant="danger" aria-label={t("Delete")} onClick={() => void removeFeature(feature.id)}><Trash2 className="size-4" /></Button></div>)}</div>
        </section>}

        {tab === "partners" && <section aria-label={t("Partner schools")}>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-display text-lg font-bold">{t("Partner schools")}</h2><p className="text-sm text-muted">{t("Add school names and logos shown on the public page.")}</p></div><Button type="button" onClick={() => setPartnerDraft({ name: "", logo_url: "", sort_order: partners.length + 1, is_active: true })}><Plus className="size-4" />{t("Add partner")}</Button></div>
          {partners.length === 0 ? <p className="rounded-control border border-dashed border-hairline p-8 text-center text-sm text-muted">{t("No partner schools have been added yet.")}</p> : <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{partners.map((partner) => <div key={partner.id} className="flex items-center gap-3 rounded-control border border-hairline p-4"><span className="flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-canvas text-sm font-bold text-brand-600">{publicPartnerLogoUrl(partner) ? <img src={publicPartnerLogoUrl(partner)!} alt="" className="size-full object-contain" /> : partner.name.slice(0, 2).toUpperCase()}</span><div className="min-w-0 flex-1"><p className="truncate font-semibold">{partner.name}</p><p className="text-xs text-muted">{partner.is_active ? t("Visible") : t("Hidden")}</p></div><Button type="button" size="icon" variant="secondary" aria-label={t("Edit")} onClick={() => { setPartnerDraft(partner); setPartnerFile(null); }}><Pencil className="size-4" /></Button><Button type="button" size="icon" variant="danger" aria-label={t("Delete")} onClick={() => void removePartner(partner.id)}><Trash2 className="size-4" /></Button></div>)}</div>}
        </section>}

        {tab === "leads" && <section aria-label={t("Demo leads")}>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-display text-lg font-bold">{t("Demo leads")}</h2><p className="text-sm text-muted">{t("Review school inquiries and track follow-up.")}</p></div><select value={leadStatus} onChange={async (event) => { const value = event.target.value; setLeadStatus(value); setBusy(true); try { const result = await fetchDemoLeads(value); setLeads(result.data.data); setNotesDraft(Object.fromEntries(result.data.data.map((lead) => [lead.id, lead.notes ?? ""]))); } catch (caught) { setError(caught instanceof Error ? caught.message : t("Could not load demo leads.")); } finally { setBusy(false); } }} className="h-10 rounded-control border border-hairline bg-canvas px-3 text-sm"><option value="all">{t("All statuses")}</option>{(["new", "contacted", "converted", "archived"] as const).map((status) => <option key={status} value={status}>{t(status[0].toUpperCase() + status.slice(1))}</option>)}</select></div>
          {leads.length === 0 ? <p className="rounded-control border border-dashed border-hairline p-8 text-center text-sm text-muted">{t("No demo requests yet.")}</p> : <div className="space-y-3">{leads.map((lead) => <article key={lead.id} className="grid gap-4 rounded-control border border-hairline p-4 xl:grid-cols-[minmax(180px,1fr)_minmax(180px,1fr)_160px_minmax(220px,1.4fr)]"><div><p className="font-bold">{lead.school_name}</p><p className="text-sm text-muted">{lead.student_count.toLocaleString()} {t("students")}</p><p className="mt-2 text-xs text-muted">{new Date(lead.created_at).toLocaleString()}</p></div><div><p className="font-semibold">{lead.contact_name}</p><p className="text-sm text-muted">{lead.role}</p><a className="text-sm text-brand-600 hover:underline dark:text-brand-400" href={`tel:${lead.phone_or_telegram}`}>{lead.phone_or_telegram}</a></div><select aria-label={t("Lead status")} value={lead.status} onChange={(event) => void updateLead(lead, { status: event.target.value as DemoLead["status"] })} className="h-10 rounded-control border border-hairline bg-canvas px-3 text-sm">{(["new", "contacted", "converted", "archived"] as const).map((status) => <option key={status} value={status}>{t(status[0].toUpperCase() + status.slice(1))}</option>)}</select><div className="flex gap-2"><textarea aria-label={t("Follow-up notes")} value={notesDraft[lead.id] ?? ""} onChange={(event) => setNotesDraft((current) => ({ ...current, [lead.id]: event.target.value }))} placeholder={t("Internal follow-up notes")} className="min-h-16 min-w-0 flex-1 rounded-control border border-hairline bg-canvas p-2 text-sm" /><Button type="button" size="icon" aria-label={t("Save note")} onClick={() => void updateLead(lead, { notes: notesDraft[lead.id] ?? "" })}><Save className="size-4" /></Button></div></article>)}</div>}
        </section>}
      </div>}
    </Card>

    {featureDraft && <Modal title={t(featureDraft.id ? "Edit feature" : "Add feature")} onClose={() => setFeatureDraft(null)}>
      <form onSubmit={saveFeature} className="grid gap-4 sm:grid-cols-2">
        <label className="text-sm font-semibold">{t("Icon")}<select value={featureDraft.icon ?? "QrCode"} onChange={(event) => setFeatureDraft((current) => current ? { ...current, icon: event.target.value } : current)} className="mt-1 block h-11 w-full rounded-control border border-hairline bg-canvas px-3"><option>QrCode</option><option>MapPin</option><option>Smartphone</option><option>ShieldCheck</option><option>BarChart3</option><option>UsersRound</option></select></label>
        <label className="text-sm font-semibold">{t("Sort order")}<input required type="number" min="0" value={featureDraft.sort_order ?? 0} onChange={(event) => setFeatureDraft((current) => current ? { ...current, sort_order: Number(event.target.value) } : current)} className="mt-1 block h-11 w-full rounded-control border border-hairline bg-canvas px-3" /></label>
        <TextField label={`${t("Title")} · EN`} value={featureDraft.title_en ?? ""} onChange={(value) => setFeatureDraft((current) => current ? { ...current, title_en: value } : current)} required />
        <TextField label={`${t("Title")} · KH`} value={featureDraft.title_kh ?? ""} onChange={(value) => setFeatureDraft((current) => current ? { ...current, title_kh: value } : current)} required />
        <TextField label={`${t("Description")} · EN`} value={featureDraft.description_en ?? ""} onChange={(value) => setFeatureDraft((current) => current ? { ...current, description_en: value } : current)} required multiline />
        <TextField label={`${t("Description")} · KH`} value={featureDraft.description_kh ?? ""} onChange={(value) => setFeatureDraft((current) => current ? { ...current, description_kh: value } : current)} required multiline />
        <TextField label={`${t("Badge")} · EN`} value={featureDraft.badge_en ?? ""} onChange={(value) => setFeatureDraft((current) => current ? { ...current, badge_en: value } : current)} />
        <TextField label={`${t("Badge")} · KH`} value={featureDraft.badge_kh ?? ""} onChange={(value) => setFeatureDraft((current) => current ? { ...current, badge_kh: value } : current)} />
        <div className="flex items-center gap-2 text-sm sm:col-span-2"><Toggle label={t("Visible on public page")} checked={featureDraft.is_active ?? true} onChange={() => setFeatureDraft((current) => current ? { ...current, is_active: !(current.is_active ?? true) } : current)} />{t("Visible on public page")}</div>
        <div className="flex justify-end gap-2 sm:col-span-2"><Button type="button" variant="secondary" onClick={() => setFeatureDraft(null)}>{t("Cancel")}</Button><Button type="submit" loading={busy}>{t("Save feature")}</Button></div>
      </form>
    </Modal>}

    {partnerDraft && <Modal title={t(partnerDraft.id ? "Edit partner" : "Add partner")} onClose={() => { setPartnerDraft(null); setPartnerFile(null); }}>
      <form onSubmit={savePartner} className="space-y-4">
        <TextField label={t("School name")} value={partnerDraft.name ?? ""} onChange={(value) => setPartnerDraft((current) => current ? { ...current, name: value } : current)} required />
        <TextField label={t("Logo URL (optional)")} value={partnerDraft.logo_url ?? ""} onChange={(value) => setPartnerDraft((current) => current ? { ...current, logo_url: value } : current)} />
        <label className="flex cursor-pointer items-center gap-3 rounded-control border border-dashed border-hairline p-4 text-sm"><ImagePlus className="size-5 text-brand-600" /><span className="flex-1">{partnerFile?.name ?? t("Or upload a logo image (PNG, JPG, WEBP; max 3 MB)")}</span><input type="file" accept="image/png,image/jpeg,image/webp" onChange={(event) => setPartnerFile(event.target.files?.[0] ?? null)} className="max-w-40 text-xs" /></label>
        <div className="flex items-center gap-2 text-sm"><Toggle label={t("Visible on public page")} checked={partnerDraft.is_active ?? true} onChange={() => setPartnerDraft((current) => current ? { ...current, is_active: !(current.is_active ?? true) } : current)} />{t("Visible on public page")}</div>
        <div className="flex justify-end gap-2"><Button type="button" variant="secondary" onClick={() => setPartnerDraft(null)}>{t("Cancel")}</Button><Button type="submit" loading={busy}>{t("Save partner")}</Button></div>
      </form>
    </Modal>}
  </div>;
}

function TextField({ label, value, onChange, required = false, multiline = false }: { label: string; value: string; onChange: (value: string) => void; required?: boolean; multiline?: boolean }) {
  const className = "mt-1 block w-full rounded-control border border-hairline bg-canvas px-3 py-2 text-sm text-ink outline-none focus:border-brand-500";
  return <label className="block text-sm font-semibold">{label}{multiline ? <textarea required={required} value={value} onChange={(event) => onChange(event.target.value)} className={`${className} min-h-24`} /> : <input required={required} value={value} onChange={(event) => onChange(event.target.value)} className={`${className} h-11`} />}</label>;
}

function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: () => void }) {
  return <button type="button" role="switch" aria-label={label} aria-checked={checked} onClick={onChange} className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-pill transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 ${checked ? "bg-emerald-500" : "bg-slate-300 dark:bg-slate-700"}`}><span className={`size-4 rounded-full bg-white shadow transition-transform ${checked ? "translate-x-6" : "translate-x-1"}`} /></button>;
}

function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  useEffect(() => {
    const close = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [onClose]);
  return <div role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }} className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"><section role="dialog" aria-modal="true" aria-labelledby="public-site-modal-title" className="max-h-[90dvh] w-full max-w-2xl overflow-y-auto rounded-panel border border-hairline bg-card p-5 shadow-lift sm:p-7"><div className="mb-5 flex items-center justify-between gap-3"><h2 id="public-site-modal-title" className="font-display text-lg font-bold">{title}</h2><button type="button" onClick={onClose} className="rounded-control px-3 py-2 text-sm text-muted hover:bg-canvas">×</button></div>{children}</section></div>;
}
