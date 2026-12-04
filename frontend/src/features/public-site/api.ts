import { ApiError, apiFetch } from "@/lib/api/client";
import { getToken } from "@/lib/api/session";
import type { DemoLead, PaginatedResult, PublicFeature, PublicLandingConfig, PublicPartner, PublicSettingKey } from "./types";

const ADMIN_URL = "/api/admin/public-site";

export function fetchPublicLandingConfig() {
  return apiFetch<{ data: PublicLandingConfig }>("/api/public/landing-config", { auth: false });
}

export function fetchPublicHealth() {
  return apiFetch<{ status: "online" | "degraded"; timestamp: string }>("/api/public/health", { auth: false });
}

export function publicPartnerLogoUrl(partner: PublicPartner) {
  return partner.logo_url?.startsWith("/storage/public-partners/")
    ? `/api/public/partners/${partner.id}/logo`
    : partner.logo_url;
}

export function submitDemoRequest(input: {
  school_name: string;
  contact_name: string;
  role: string;
  phone_or_telegram: string;
  student_count: number;
}) {
  return apiFetch<{ message: string }>("/api/public/demo-requests", { method: "POST", body: input, auth: false });
}

export function fetchPublicSettings() {
  return apiFetch<{ data: Array<{ key: PublicSettingKey; value_en: string | null; value_kh: string | null }> }>(`${ADMIN_URL}/settings`);
}

export function savePublicSettings(settings: Array<{ key: PublicSettingKey; value_en: string; value_kh: string }>) {
  return apiFetch<{ data: Array<{ key: PublicSettingKey; value_en: string | null; value_kh: string | null }> }>(`${ADMIN_URL}/settings`, {
    method: "PUT", body: { settings },
  });
}

export function fetchPublicFeatures() {
  return apiFetch<{ data: PaginatedResult<PublicFeature> }>(`${ADMIN_URL}/features?per_page=50`);
}

export function savePublicFeature(input: Partial<PublicFeature> & Pick<PublicFeature, "icon" | "title_en" | "title_kh" | "description_en" | "description_kh">, id?: number) {
  return apiFetch<{ data: PublicFeature }>(`${ADMIN_URL}/features${id ? `/${id}` : ""}`, { method: id ? "PUT" : "POST", body: input });
}

export function deletePublicFeature(id: number) {
  return apiFetch<void>(`${ADMIN_URL}/features/${id}`, { method: "DELETE" });
}

export function fetchPublicPartners() {
  return apiFetch<{ data: PaginatedResult<PublicPartner> }>(`${ADMIN_URL}/partners?per_page=50`);
}

export function savePublicPartner(input: { name: string; logo_url?: string | null; sort_order: number; is_active: boolean }, id?: number) {
  return apiFetch<{ data: PublicPartner }>(`${ADMIN_URL}/partners${id ? `/${id}` : ""}`, { method: id ? "PUT" : "POST", body: input });
}

export async function uploadPublicPartner(input: { name: string; sort_order: number; is_active: boolean; logo?: File | null }, id?: number) {
  const body = new FormData();
  body.set("name", input.name);
  body.set("sort_order", String(input.sort_order));
  body.set("is_active", String(input.is_active));
  if (input.logo) body.set("logo", input.logo);
  const token = getToken();
  const response = await fetch(`${ADMIN_URL}/partners${id ? `/${id}/logo` : ""}`, {
    method: "POST",
    headers: { Accept: "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body,
  });
  const payload = await response.json().catch(() => null) as { data?: PublicPartner; message?: string; errors?: Record<string, string[]> } | null;
  if (!response.ok || !payload?.data) {
    throw new ApiError(payload?.message ?? "Could not save partner school.", response.status, payload?.errors ?? {});
  }
  return { data: payload.data };
}

export function deletePublicPartner(id: number) {
  return apiFetch<void>(`${ADMIN_URL}/partners/${id}`, { method: "DELETE" });
}

export function fetchDemoLeads(status = "all", page = 1) {
  const query = new URLSearchParams({ status, page: String(page), per_page: "25" });
  return apiFetch<{ data: PaginatedResult<DemoLead> }>(`${ADMIN_URL}/leads?${query}`);
}

export function updateDemoLead(id: number, input: { status?: DemoLead["status"]; notes?: string | null }) {
  return apiFetch<{ data: DemoLead }>(`${ADMIN_URL}/leads/${id}`, { method: "PATCH", body: input });
}
