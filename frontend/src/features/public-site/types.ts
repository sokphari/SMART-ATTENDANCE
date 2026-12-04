export type PublicSettingKey = "hero_badge" | "hero_title" | "hero_subtitle" | "show_live_stats" | "maintenance_mode";
export type LocalizedValue = { en: string; kh: string };
export type PublicSettings = Record<PublicSettingKey, LocalizedValue>;

export type PublicFeature = {
  id: number;
  icon: string;
  title_en: string;
  title_kh: string;
  description_en: string;
  description_kh: string;
  badge_en: string | null;
  badge_kh: string | null;
  sort_order: number;
  is_active: boolean;
};

export type PublicPartner = {
  id: number;
  name: string;
  logo_url: string | null;
  sort_order: number;
  is_active: boolean;
};

export type PublicLiveStats = { students: number; teachers: number; departments: number; classrooms: number };
export type PublicLandingConfig = {
  settings: Partial<PublicSettings>;
  features: PublicFeature[];
  features_configured?: boolean;
  partners: PublicPartner[];
  live_stats: PublicLiveStats | null;
};

export type DemoLead = {
  id: number;
  school_name: string;
  contact_name: string;
  role: string;
  phone_or_telegram: string;
  student_count: number;
  status: "new" | "contacted" | "converted" | "archived";
  notes: string | null;
  created_at: string;
};

export type PaginatedResult<T> = { data: T[]; current_page: number; last_page: number; total: number };
