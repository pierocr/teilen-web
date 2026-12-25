import { apiRequest } from "@/lib/api-client";
export const call = <T>(
  path: string,
  body?: unknown,
  method = body === undefined ? "GET" : "POST",
) =>
  apiRequest<T>("/admin/push" + path, {
    method,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
export type Settings = {
  mode: string;
  engine_enabled: boolean;
  ai_generation_enabled: boolean;
  planning_enabled: boolean;
  sending_enabled: boolean;
  delivery_unlocked: boolean;
  approval_required: boolean;
  timezone: string;
  windows: string[][];
  weekdays: number[];
  max_push_per_user_per_day: number;
  max_push_per_user_per_week: number;
  minimum_hours_between_pushes: number;
  feature_cooldown_days: number;
  concept_cooldown_days: number;
  category_distribution: Record<string, number>;
  auto_approval_categories: string[];
  allowed_start_time: string;
  allowed_end_time: string;
  last_tick_at: string | null;
  last_worker_error: string | null;
  plan_error: string | null;
  last_plan_key: string | null;
  updated_at: string;
  max_title_length: number;
  max_body_length: number;
};
export type Row = {
  ai_generation_id?: string | null;
  id: string;
  name: string;
  category: string;
  status: string;
  audience: string;
  scheduled_at: string | null;
  updated_at: string;
};
export type Campaign = Row & {
  objective: string;
  feature_key: string | null;
  translations: Record<string, { title: string; body: string }>;
  deep_link_key: string;
  audience_definition: {
    type: string;
    days?: number;
    country?: string;
    language?: string;
    user_ids?: number[];
  };
  history: { created_at: string; action: string }[];
  delivery_summary: { status: string; count: number }[];
};
export type Slot = {
  date: string;
  time: string;
  category: string;
  scheduled_at: string;
};
export type Overview = {
  consent?: import("./consent").ConsentReport;
  now: string;
  settings: Settings;
  today: string;
  features: { key: string; name: string; deep_link_key: string }[];
  eligible: number;
  devices: { devices: number; shared: number; opted_in: number };
  summary: {
    tickets: number;
    accepted: number;
    failed: number;
    opened: number;
    visits: number;
    skipped: number;
    awaiting: number;
    invalid: number;
  };
  daily: {
    day: string;
    tickets: number;
    accepted: number;
    opened: number;
    failed: number;
  }[];
  segments: {
    category: string;
    language: string;
    tickets: number;
    opened: number;
    visits: number;
  }[];
  errors: { error_code: string; total: number }[];
  campaigns: Row[];
};
export const audiences: Record<string, string> = {
  all: "Todos con permiso",
  active: "Activos",
  inactive: "Inactivos",
  free: "Plan gratuito",
  premium: "Premium",
  country: "País",
  language: "Idioma",
  selected: "Cuentas seleccionadas",
};
export const statuses: Record<string, string> = {
  draft: "Borrador",
  pending_approval: "En revisión",
  approved: "Aprobada",
  scheduled: "Programada",
  processing: "En curso",
  sent: "Procesada",
  partially_sent: "Parcial",
  failed: "Fallida",
  rejected: "Rechazada",
  cancelled: "Cancelada",
  paused: "Pausada",
};
export const modes: Record<string, string> = {
  SEMI_AUTOMATIC: "Semiautomático",
  MANUAL: "Manual",
  AUTOMATIC: "Automático",
  OFF: "Detenido",
};
export const plus = (d: string, i: number) =>
  new Date(Date.parse(d + "T12:00Z") + i * 86400000).toISOString().slice(0, 10);
export const local = (iso: string | null, timeZone: string) =>
  iso
    ? new Intl.DateTimeFormat("sv-SE", {
        timeZone,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23",
      })
        .format(new Date(iso))
        .replace(" ", "T")
    : "";
export const label = (iso: string | null, timeZone: string) =>
  iso
    ? new Intl.DateTimeFormat("es-CL", {
        timeZone,
        dateStyle: "medium",
        timeStyle: "short",
        hourCycle: "h23",
      }).format(new Date(iso))
    : "Sin fecha";
export const languageNames: Record<string, string> = {
  es: "Español",
  en: "Inglés",
  pt: "Portugués",
  fr: "Francés",
  it: "Italiano",
  de: "Alemán",
};
export const destinations: Record<string, string> = {
  home: "Inicio",
  groups: "Grupos",
  friends: "Amigos",
  personal_finance: "Finanzas personales",
  reminders: "Recordatorios",
  savings: "Ahorros",
  reports: "Reportes de grupos",
  receipt_ai: "Escáner en finanzas",
  crypto: "Cripto",
  currencies: "Conversor",
  notifications: "Notificaciones",
  arcade: "Juegos",
  premium: "Premium",
};
export type Run = (
  fn: () => Promise<string>,
  refresh?: boolean,
) => Promise<void>;
