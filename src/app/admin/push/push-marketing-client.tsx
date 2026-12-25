"use client";
import { useState, useCallback, useEffect } from "react";
import { useAuth } from "@/lib/auth/auth-provider";
import { pushCategoryLabel } from "@/lib/push-marketing";
import {
  type Overview,
  type Run,
  type Slot,
  type Campaign,
  call,
  plus,
  label,
  modes,
  statuses,
  audiences,
} from "./model";
import { Agenda, CampaignTable, Icon, Dialog } from "./ui";
import { Analytics, Audience, Automation, Health } from "./sections";
import { Consent } from "./consent";
import { Editor } from "./editor";
import "./push.css";
const tabs = {
  home: "Resumen",
  calendar: "Calendario",
  campaigns: "Campañas",
  settings: "Automatización",
  audience: "Audiencia",
  consent: "Consentimiento",
  analytics: "Métricas",
  system: "Sistema",
};
type Tab = keyof typeof tabs;
export function PushMarketingClient({
  initial = "home",
  campaignId,
}: {
  initial?: Tab;
  campaignId?: string;
}) {
  const { logout } = useAuth();
  const [data, setData] = useState<Overview | null>(null);
  const [tab, setTab] = useState<Tab>(initial);
  const [edit, setEdit] = useState<Campaign | null | undefined>(undefined);
  const [busy, setBusy] = useState(false),
    [msg, setMsg] = useState(""),
    [error, setError] = useState("");
  const [slots, setSlots] = useState<Slot[] | null>(null),
    [start, setStart] = useState(""),
    [audience, setAudience] = useState("all"),
    [brief, setBrief] = useState("");
  const [period, setPeriod] = useState(""),
    [monthly, setMonthly] = useState(false);
  const [batch, setBatch] = useState("");
  const [query, setQuery] = useState(""),
    [filter, setFilter] = useState(""),
    [selected, setSelected] = useState<string[]>([]);
  const load = useCallback(async () => {
    const result = await call<Overview>("/overview");
    setData(result);
    setSelected([]);
  }, []);
  const run: Run = useCallback(
    async (fn, refresh = true) => {
      setBusy(true);
      setMsg("");
      setError("");
      try {
        const text = await fn();
        setMsg(text);
        if (refresh) await load();
      } catch (e) {
        setError(
          e instanceof Error ? e.message : "No se pudo completar la operación.",
        );
      } finally {
        setBusy(false);
      }
    },
    [load],
  );
  useEffect(() => {
    void Promise.all([
      call<Overview>("/overview"),
      campaignId ? call<Campaign>("/campaigns/" + campaignId) : undefined,
    ])
      .then(([o, c]) => {
        setData(o);
        setEdit(c);
      })
      .catch((e) => setError(e.message));
  }, [campaignId]);
  function open(id: string) {
    void run(async () => {
      setEdit(await call<Campaign>("/campaigns/" + id));
      return "";
    }, false);
  }
  function close() {
    setEdit(undefined);
    setSlots(null);
    setError("");
  }
  const refresh = () => void run(async () => "");
  if (!data)
    return (
      <main className="push">
        <div className="p-wrap">
          {error ? (
            <>
              <p role="alert">{error}</p>
              <button onClick={refresh}>Reintentar</button>
            </>
          ) : (
            "Cargando campañas…"
          )}
        </div>
      </main>
    );
  const { settings: s, today, campaigns } = data;
  const tz = s.timezone;
  const from = period || today;
  const monthStart = from.slice(0, 7) + "-01";
  const monthDays = new Date(
    Date.UTC(Number(from.slice(0, 4)), Number(from.slice(5, 7)), 0),
  ).getUTCDate();
  const scheduled = campaigns
    .filter((r) => r.status === "scheduled")
    .sort((a, b) =>
      String(a.scheduled_at).localeCompare(String(b.scheduled_at)),
    );
  const rows = campaigns.filter(
    (r) =>
      (!batch || batch === r.ai_generation_id) &&
      (!filter || filter === r.status) &&
      r.name.toLowerCase().includes(query.toLowerCase()),
  );
  const selectable = rows
    .filter(
      (r) =>
        ["draft", "pending_approval", "approved", "paused"].includes(
          r.status,
        ) &&
        r.scheduled_at &&
        Date.parse(r.scheduled_at) > Date.parse(data.now),
    )
    .slice(0, 14);
  const simulate = (date = plus(today, 1)) =>
    void run(async () => {
      const result = await call<{ slots: Slot[] }>("/simulate", {
        start: date,
      });
      setStart(date);
      setSlots(result.slots);
      return "";
    }, false);
  const modalError = error && <p role="alert">{error}</p>;
  return (
    <main className="push" aria-busy={busy}>
      <header>
        <div className="p-wrap p-line">
          <div className="p-inline">
            <a href="/app">Teilen</a>
            <span>Notificaciones push</span>
          </div>
          <div className="p-inline">
            <button className="plain" aria-label="Actualizar" onClick={refresh}>
              <Icon name="refresh" />
            </button>
            <button className="plain" onClick={logout}>
              <Icon name="exit" />
              Salir
            </button>
          </div>
        </div>
      </header>
      <div className="p-wrap">
        <div className="p-line">
          <div className="p-inline">
            <h1>{tabs[tab]}</h1>
            <span
              className={
                "p-tag " +
                (s.sending_enabled && s.engine_enabled && s.mode !== "OFF"
                  ? "scheduled"
                  : "paused")
              }
            >
              <Icon name="pause" />
              {s.sending_enabled && s.engine_enabled && s.mode !== "OFF"
                ? "Envíos activos"
                : "Envíos pausados"}
            </span>
          </div>
          <div className="p-inline">
            <button onClick={() => simulate()}>
              <Icon name="calendar" />
              Simular semana
            </button>
            <button
              className="primary"
              onClick={() => {
                close();
                setEdit(null);
              }}
            >
              <Icon name="add" />
              Nueva campaña
            </button>
          </div>
        </div>
        <nav aria-label="Notificaciones push">
          {(Object.keys(tabs) as Tab[]).map((k) => (
            <button
              key={k}
              aria-current={tab === k ? "page" : undefined}
              onClick={() => {
                setTab(k);
                setMsg("");
                setError("");
              }}
            >
              <Icon name={k} />
              {tabs[k]}
            </button>
          ))}
        </nav>
        {busy && <p role="status">Procesando…</p>}
        {msg && <p role="status">{msg}</p>}
        {edit === undefined && !slots && modalError}
        {tab === "home" && (
          <section className="panel p-stats">
            {Object.entries({
              Programadas: scheduled.length,
              Borradores: campaigns.filter((r) => r.status === "draft").length,
              Elegibles: data.eligible,
              Aperturas: data.summary.opened,
            }).map(([k, v]) => (
              <div key={k}>
                {k}
                <strong>{v.toLocaleString("es-CL")}</strong>
              </div>
            ))}
          </section>
        )}
        {(tab === "home" || tab === "calendar") && (
          <section className="panel">
            <div className="p-line">
              <div>
                <h2>
                  {tab === "home"
                    ? "Próximos 7 días"
                    : monthly
                      ? "Vista mensual"
                      : "Vista semanal"}
                </h2>
                <p>
                  {modes[s.mode]} ·{" "}
                  {tz === "America/Santiago" ? "Santiago de Chile" : tz}
                  {scheduled[0]
                    ? " · Próxima prevista el " +
                      label(scheduled[0].scheduled_at, tz)
                    : ""}
                </p>
              </div>
              {tab === "calendar" && (
                <div className="p-inline">
                  <input
                    type="date"
                    value={from}
                    aria-label="Inicio"
                    onChange={(e) => setPeriod(e.target.value)}
                  />
                  <button
                    aria-pressed={monthly}
                    onClick={() => setMonthly(!monthly)}
                  >
                    {monthly ? "Ver semana" : "Ver mes"}
                  </button>
                </div>
              )}
              <button
                onClick={() => simulate()}
                disabled={!s.ai_generation_enabled}
              >
                <Icon name="ai" />
                Generar con IA
              </button>
            </div>
            <Agenda
              rows={campaigns}
              tz={tz}
              start={tab === "home" ? today : monthly ? monthStart : from}
              count={tab === "calendar" && monthly ? monthDays : 7}
              open={open}
            />
          </section>
        )}
        {(tab === "home" || tab === "campaigns") && (
          <section className="panel">
            <div className="p-line">
              <h2>
                {tab === "home" ? "Campañas recientes" : "Todas las campañas"}
              </h2>
              {tab === "campaigns" && (
                <div className="p-inline">
                  <select
                    aria-label="Lote"
                    value={batch}
                    onChange={(e) => {
                      setBatch(e.target.value);
                      setSelected([]);
                    }}
                  >
                    <option value="">Todos los lotes</option>
                    {Array.from(
                      new Set(
                        campaigns
                          .map((r) => r.ai_generation_id)
                          .filter(Boolean),
                      ),
                    ).map((id, i) => (
                      <option value={id || ""} key={id}>
                        Lote {i + 1} · {id?.slice(0, 6)}
                      </option>
                    ))}
                  </select>
                  <input
                    aria-label="Buscar"
                    placeholder="Buscar campaña"
                    value={query}
                    onChange={(e) => {
                      setQuery(e.target.value);
                      setSelected([]);
                    }}
                  />
                  <select
                    aria-label="Estado"
                    value={filter}
                    onChange={(e) => {
                      setFilter(e.target.value);
                      setSelected([]);
                    }}
                  >
                    <option value="">Todos los estados</option>
                    {Object.entries(statuses).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
            {tab === "campaigns" && (
              <div className="p-inline tools">
                <button
                  onClick={() =>
                    setSelected(
                      selected.length ? [] : selectable.map((r) => r.id),
                    )
                  }
                >
                  {selected.length
                    ? "Limpiar selección"
                    : "Seleccionar futuras (" + selectable.length + ")"}
                </button>
                <button
                  disabled={!selected.length || selected.length > 14}
                  className="primary"
                  onClick={() => {
                    if (
                      confirm(
                        "¿Aprobar y programar " +
                          selected.length +
                          " campañas?",
                      )
                    )
                      void run(async () => {
                        await call("/campaigns/approve-week", {
                          ids: selected,
                          versions: Object.fromEntries(
                            rows.map((r) => [r.id, r.updated_at]),
                          ),
                        });
                        return "Programación guardada.";
                      });
                  }}
                >
                  Aprobar y programar ({selected.length})
                </button>
              </div>
            )}
            <CampaignTable
              rows={tab === "home" ? campaigns.slice(0, 5) : rows}
              tz={tz}
              open={open}
              selection={selected}
              toggle={
                tab === "campaigns"
                  ? (id) =>
                      setSelected(
                        selected.includes(id)
                          ? selected.filter((i) => i !== id)
                          : [...selected, id],
                      )
                  : undefined
              }
            />
          </section>
        )}
        {tab === "settings" && (
          <Automation key={s.updated_at} data={data} run={run} />
        )}
        {tab === "analytics" && <Analytics data={data} />}
        {tab === "consent" && <Consent data={data} />}
        {tab === "audience" && <Audience data={data} run={run} />}
        {tab === "system" && <Health data={data} run={run} />}
      </div>
      {edit !== undefined && (
        <Dialog
          title={edit ? "Detalle de campaña" : "Nueva campaña"}
          close={close}
          busy={busy}
        >
          <Editor campaign={edit} data={data} run={run} close={close} />
          {modalError}
        </Dialog>
      )}
      {slots && (
        <Dialog title="Simulación semanal" close={close} busy={busy}>
          <p>
            {slots.length} horarios propuestos · {tz} · Sin guardar ni enviar
          </p>
          <div className="p-inline tools">
            <label>
              Desde
              <input
                type="date"
                min={plus(today, 1)}
                value={start}
                onChange={(e) => {
                  if (e.target.value) simulate(e.target.value);
                }}
              />
            </label>
            <label>
              Audiencia
              <select
                value={audience}
                onChange={(e) => setAudience(e.target.value)}
              >
                {Object.entries(audiences)
                  .slice(0, 5)
                  .map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
              </select>
            </label>
            <button onClick={() => simulate(start)}>Variar horarios</button>
          </div>
          <Agenda
            rows={slots.map((v, i) => ({
              ...v,
              id: String(i),
              name: pushCategoryLabel(v.category),
              status: "draft",
              updated_at: "",
              audience,
            }))}
            start={start}
            tz={tz}
            sim
            open={() => {}}
          />
          <label>
            Indicaciones para la IA (opcional)
            <textarea
              value={brief}
              onChange={(e) => setBrief(e.target.value)}
              maxLength={1000}
              placeholder="Tema de la semana, tono y condiciones verificadas. Omite datos personales."
            />
          </label>
          <div className="p-line">
            <p>Generar consume IA y guarda borradores para revisión.</p>
            <button
              className="primary"
              disabled={!s.ai_generation_enabled || busy}
              onClick={() =>
                void run(async () => {
                  const r = await call<{
                    generated: number;
                    generation_id: string;
                  }>("/week", {
                    start,
                    slots,
                    audience: { type: audience },
                    instructions: brief,
                  });
                  close();
                  setBatch(r.generation_id);
                  setFilter("");
                  setQuery("");
                  setPeriod(start);
                  setMonthly(false);
                  setTab("calendar");
                  return (
                    r.generated + " borradores listos para revisar en Campañas."
                  );
                })
              }
            >
              <Icon name="ai" />
              {busy ? "Generando…" : "Generar borradores con IA"}
            </button>
          </div>
          {modalError}
        </Dialog>
      )}
    </main>
  );
}
