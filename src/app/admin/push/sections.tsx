import { useState } from "react";
import {
  PUSH_CAMPAIGN_CATEGORIES,
  pushCategoryLabel,
} from "@/lib/push-marketing";
import {
  call,
  type Overview,
  type Run,
  modes,
  label,
  audiences,
  languageNames,
} from "./model";
export function Automation({ data, run }: { data: Overview; run: Run }) {
  const [s, set] = useState(data.settings);
  const total = Object.values(s.category_distribution).reduce(
    (n, v) => n + v,
    0,
  );
  const fields = {
    max_push_per_user_per_day: "Máximo diario",
    max_push_per_user_per_week: "Máximo en 7 días",
    minimum_hours_between_pushes: "Separación en horas",
    feature_cooldown_days: "Días sin repetir función",
    concept_cooldown_days: "Días sin repetir título",
  };
  return (
    <form
      className="panel"
      onSubmit={(e) => {
        e.preventDefault();
        void run(async () => {
          const patch = Object.fromEntries(
            Object.entries(s).filter(
              ([k, v]) =>
                JSON.stringify(v) !==
                JSON.stringify(data.settings[k as keyof typeof s]),
            ),
          );
          if (!Object.keys(patch).length) return "Sin cambios.";
          await call("/settings", patch, "PATCH");
          return "Configuración guardada.";
        });
      }}
    >
      <h2>Control del motor</h2>
      <div className="p-fields">
        <label>
          Modo
          <select
            value={s.mode}
            onChange={(e) =>
              set({
                ...s,
                mode: e.target.value,
                approval_required: e.target.value !== "AUTOMATIC",
              })
            }
          >
            {Object.entries(modes).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </label>
        <label>
          Zona horaria
          <input
            value={s.timezone}
            onChange={(e) => set({ ...s, timezone: e.target.value })}
          />
        </label>
        {(
          [
            "engine_enabled",
            "ai_generation_enabled",
            "planning_enabled",
          ] as const
        ).map((k, i) => (
          <label key={k} className="check">
            <input
              type="checkbox"
              checked={s[k]}
              onChange={(e) => set({ ...s, [k]: e.target.checked })}
            />
            {
              [
                "Motor activo",
                "Generación con IA",
                "Preparar cada viernes la semana siguiente",
              ][i]
            }
          </label>
        ))}
      </div>
      <p>
        La planificación recurrente consume IA aunque los envíos estén pausados.
        En modo semiautomático cada semana queda en borrador hasta tu
        aprobación.
      </p>
      <h3>Frecuencia y horario</h3>
      <div className="p-inline">
        {["Lu", "Ma", "Mi", "Ju", "Vi", "Sá", "Do"].map((day, i) => (
          <button
            type="button"
            key={day}
            aria-pressed={s.weekdays.includes(i + 1)}
            onClick={() =>
              set({
                ...s,
                weekdays: s.weekdays.includes(i + 1)
                  ? s.weekdays.filter((d) => d !== i + 1)
                  : [...s.weekdays, i + 1],
              })
            }
          >
            {day}
          </button>
        ))}
      </div>
      <div className="p-fields">
        {Object.entries(fields).map(([k, l]) => (
          <label key={k}>
            {l}
            <input
              type="number"
              min={k.includes("cooldown") ? 0 : 1}
              max={
                k.endsWith("day")
                  ? 2
                  : k.endsWith("week")
                    ? 14
                    : k.includes("hours")
                      ? 10
                      : 90
              }
              required
              value={Number(s[k as keyof typeof s])}
              onChange={(e) => set({ ...s, [k]: Number(e.target.value) })}
            />
          </label>
        ))}
        {(["allowed_start_time", "allowed_end_time"] as const).map((k, i) => (
          <label key={k}>
            {i ? "Cierre" : "Inicio"}
            <input
              type="time"
              required
              step={300}
              value={s[k].slice(0, 5)}
              onChange={(e) => set({ ...s, [k]: e.target.value })}
            />
          </label>
        ))}
        {s.windows.slice(0, s.max_push_per_user_per_day).map((w, i) => (
          <div key={i}>
            <b>Franja {i + 1}</b>
            <div className="p-fields">
              {w.map((v, j) => (
                <input
                  key={j}
                  aria-label={"Franja " + (i + 1) + (j ? " fin" : " inicio")}
                  required
                  type="time"
                  step={300}
                  value={v}
                  onChange={(e) =>
                    set({
                      ...s,
                      windows: s.windows.map((a, b) =>
                        b === i
                          ? a.map((x, y) => (y === j ? e.target.value : x))
                          : a,
                      ),
                    })
                  }
                />
              ))}
            </div>
          </div>
        ))}
      </div>
      <h3>Distribución editorial · {total} %</h3>
      {s.mode === "AUTOMATIC" && (
        <p>
          Marca las categorías que se pueden programar sin revisión en el plan
          recurrente. Las demás quedarán en borrador.
        </p>
      )}
      <div className="p-fields">
        {PUSH_CAMPAIGN_CATEGORIES.filter((c) => c.value !== "cyberday").map(
          ({ label, value }) => (
            <div key={value}>
              <label>
                {label} (%)
                <input
                  type="number"
                  min="0"
                  max="100"
                  value={s.category_distribution[value] || 0}
                  onChange={(e) =>
                    set({
                      ...s,
                      category_distribution: {
                        ...s.category_distribution,
                        [value]: Number(e.target.value),
                      },
                    })
                  }
                />
              </label>
              {s.mode === "AUTOMATIC" && (
                <label className="check">
                  <input
                    type="checkbox"
                    checked={s.auto_approval_categories.includes(value)}
                    onChange={(e) =>
                      set({
                        ...s,
                        auto_approval_categories: e.target.checked
                          ? [...s.auto_approval_categories, value]
                          : s.auto_approval_categories.filter(
                              (x) => x !== value,
                            ),
                      })
                    }
                  />
                  Autoaprobar
                </label>
              )}
            </div>
          ),
        )}
      </div>
      <div className="p-line">
        <p>
          {s.delivery_unlocked
            ? "Control de envíos disponible en Sistema."
            : "Envíos masivos bloqueados durante las pruebas."}
        </p>
        <button disabled={total !== 100} className="primary">
          Guardar cambios
        </button>
      </div>
    </form>
  );
}
export function Audience({ data, run }: { data: Overview; run: Run }) {
  const [type, setType] = useState("all"),
    [filter, setFilter] = useState(""),
    [n, setN] = useState<number | null>(null);
  return (
    <section className="panel">
      <h2>Audiencia con consentimiento</h2>
      <p>
        {data.devices.devices} dispositivos distintos · {data.devices.shared}{" "}
        compartidos excluidos · {data.devices.opted_in} cuentas con permiso ·{" "}
        {data.eligible} elegibles
      </p>
      <form
        className="p-fields"
        onSubmit={(e) => {
          e.preventDefault();
          void run(async () => {
            const r = await call<{ eligible: number }>("/audience", {
              audience: { type, [type]: filter },
            });
            setN(r.eligible);
            return "";
          }, false);
        }}
      >
        <label>
          Segmento
          <select
            value={type}
            onChange={(e) => {
              setType(e.target.value);
              setFilter("");
              setN(null);
            }}
          >
            {Object.entries(audiences)
              .filter(([k]) => k !== "selected")
              .map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
          </select>
        </label>
        {type === "country" && (
          <label>
            País (ej. CL)
            <input
              required
              value={filter}
              onChange={(e) => {
                setFilter(e.target.value);
                setN(null);
              }}
            />
          </label>
        )}
        {type === "language" && (
          <label>
            Idioma
            <select
              required
              value={filter}
              onChange={(e) => {
                setFilter(e.target.value);
                setN(null);
              }}
            >
              <option value="">Seleccionar</option>
              {Object.entries(languageNames).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </label>
        )}
        <button>Estimar alcance</button>
      </form>
      {n !== null && <h3>{n} cuentas elegibles antes de aplicar frecuencia</h3>}
      <p>
        La actividad se calcula sobre los últimos 7 días de uso del dispositivo
        registrado.
      </p>
    </section>
  );
}
export function Analytics({ data }: { data: Overview }) {
  const s = data.summary;
  return (
    <>
      <section className="panel">
        <h2>Rendimiento acumulado</h2>
        <div className="p-fields">
          {Object.entries({
            "Aceptadas por Expo": s.tickets,
            "Aceptadas por Apple o Google": s.accepted,
            Aperturas: s.opened,
            "Visitas al destino": s.visits,
            "Tasa de apertura": s.tickets
              ? ((s.opened * 100) / s.tickets).toFixed(1) + " %"
              : "—",
            Fallidas: s.failed,
            Omitidas: s.skipped,
          }).map(([k, v]) => (
            <div key={k}>
              {k}
              <h2>{v}</h2>
            </div>
          ))}
        </div>
        <p>
          La tasa usa las aceptadas por Expo como base. El proveedor no confirma
          la visualización en pantalla.
        </p>
      </section>
      <section className="panel">
        <h2>Evolución · últimos 30 días</h2>
        {data.daily.length ? (
          <table>
            <thead>
              <tr>
                <th>Día</th>
                <th>Expo</th>
                <th>Proveedor</th>
                <th>Abiertas</th>
                <th>Fallidas</th>
              </tr>
            </thead>
            <tbody>
              {data.daily.map((r) => (
                <tr key={r.day}>
                  <td>{r.day}</td>
                  <td>{r.tickets}</td>
                  <td>{r.accepted}</td>
                  <td>{r.opened}</td>
                  <td>{r.failed}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p>Sin envíos en este período.</p>
        )}
      </section>
      <section className="panel">
        <h2>Categoría e idioma</h2>
        {data.segments.length ? (
          data.segments.map((r) => (
            <p key={r.category + r.language}>
              {pushCategoryLabel(r.category)} · {languageNames[r.language]} ·{" "}
              {r.tickets} aceptadas · {r.opened} aperturas · {r.visits} visitas
            </p>
          ))
        ) : (
          <p>Sin actividad registrada.</p>
        )}
      </section>
    </>
  );
}
export function Health({ data, run }: { data: Overview; run: Run }) {
  const s = data.settings;
  return (
    <section className="panel">
      <h2>Salud del motor</h2>
      <p>
        {s.engine_enabled ? modes[s.mode] : "Detenido"} ·{" "}
        {s.delivery_unlocked
          ? "Control habilitado"
          : "Bloqueo de envíos activo"}
      </p>
      <p>
        Última ejecución del proceso ·{" "}
        {s.last_tick_at
          ? label(s.last_tick_at, s.timezone)
          : "Aún sin registro"}
      </p>
      <p>Última semana automática · {s.last_plan_key || "Sin generar"}</p>
      <p>
        {data.summary.awaiting} comprobantes pendientes · {data.summary.invalid}{" "}
        tokens inválidos
      </p>
      <p>
        {s.last_worker_error ||
          s.plan_error ||
          "Sin errores de proceso registrados"}
      </p>
      {data.errors.map((r) => (
        <p key={r.error_code}>
          {r.error_code} · {r.total}
        </p>
      ))}
      {s.delivery_unlocked && (
        <button
          onClick={() => {
            if (
              s.sending_enabled ||
              window.confirm(
                "¿Activar los envíos masivos de las campañas programadas?",
              )
            )
              void run(async () => {
                await call(
                  "/settings",
                  {
                    sending_enabled: !s.sending_enabled,
                    confirm_delivery: true,
                  },
                  "PATCH",
                );
                return "Estado actualizado.";
              });
          }}
        >
          {s.sending_enabled ? "Pausar envíos" : "Activar envíos masivos"}
        </button>
      )}
    </section>
  );
}
