import { useState } from "react";
import { PUSH_CAMPAIGN_CATEGORIES } from "@/lib/push-marketing";
import {
  type Campaign,
  type Overview,
  type Run,
  call,
  local,
  label,
  audiences,
  languageNames,
  statuses,
  destinations,
} from "./model";
export function Editor({
  campaign: c,
  data,
  run,
  close,
}: {
  campaign: Campaign | null;
  data: Overview;
  run: Run;
  close: () => void;
}) {
  const s = data.settings;
  const [lang, setLang] = useState("es");
  const [translations, setTranslations] = useState(
    c?.translations ?? { es: { title: "", body: "" } },
  );
  const [feature, setFeature] = useState(c?.feature_key || "");
  const [destination, setDestination] = useState(c?.deep_link_key || "home");
  const [type, setType] = useState(c?.audience_definition.type || "all");
  const [dirty, setDirty] = useState(false);
  const readOnly =
    !!c &&
    ![
      "draft",
      "approved",
      "pending_approval",
      "scheduled",
      "rejected",
    ].includes(c.status);
  const [estimate, setEstimate] = useState("");
  const copy = translations[lang] || { title: "", body: "" };
  function action(
    path: string,
    result: string,
    body: object = {},
    method = "POST",
  ) {
    void run(async () => {
      await call("/campaigns/" + c?.id + path, body, method);
      close();
      return result;
    });
  }
  return (
    <>
      {c && (
        <p>
          {statuses[c.status]} · {label(c.scheduled_at, s.timezone)}
        </p>
      )}
      <form
        onChange={() => setDirty(true)}
        onSubmit={(e) => {
          e.preventDefault();
          const fields = Object.fromEntries(new FormData(e.currentTarget));
          const audience_definition = {
            type,
            ...(type === "selected"
              ? {
                  user_ids: String(fields.ids)
                    .split(",")
                    .map(Number)
                    .filter((n) => Number.isInteger(n) && n > 0),
                }
              : {}),
            ...(type === "country" || type === "language"
              ? { [type]: fields.filter }
              : {}),
            ...(["active", "inactive"].includes(type)
              ? { days: Number(fields.days) }
              : {}),
          };
          const body = {
            name: fields.name,
            category: fields.category,
            objective: fields.objective,
            feature_key: feature || null,
            deep_link_key: destination,
            translations,
            audience_definition,
            scheduled_local: fields.when,
            scheduled_at: null,
            updated_at: c?.updated_at,
          };
          void run(async () => {
            await call(
              "/campaigns" + (c ? "/" + c.id : ""),
              body,
              c ? "PATCH" : "POST",
            );
            close();
            return "Borrador guardado. Requiere aprobación.";
          });
        }}
      >
        <fieldset disabled={readOnly}>
          <div className="p-fields">
            <label>
              Nombre interno
              <input
                name="name"
                required
                maxLength={120}
                defaultValue={c?.name}
              />
            </label>
            <label>
              Objetivo
              <input
                name="objective"
                required
                defaultValue={c?.objective || "engagement"}
              />
            </label>
            <label>
              Categoría
              <select name="category" defaultValue={c?.category}>
                {PUSH_CAMPAIGN_CATEGORIES.map((v) => (
                  <option key={v.value} value={v.value}>
                    {v.label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Funcionalidad
              <select
                value={feature}
                onChange={(e) => {
                  setFeature(e.target.value);
                  setDestination(
                    data.features.find((f) => f.key === e.target.value)
                      ?.deep_link_key || "home",
                  );
                }}
              >
                <option value="">General</option>
                {data.features.map((f) => (
                  <option key={f.key} value={f.key}>
                    {f.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Destino
              <select
                value={destination}
                onChange={(e) => setDestination(e.target.value)}
              >
                {Object.entries(destinations).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Audiencia
              <select value={type} onChange={(e) => setType(e.target.value)}>
                {Object.entries(audiences).map(([k, v]) => (
                  <option value={k} key={k}>
                    {v}
                  </option>
                ))}
              </select>
            </label>
            {type === "country" && (
              <label>
                País (ej. CL)
                <input
                  name="filter"
                  required
                  defaultValue={c?.audience_definition.country}
                />
              </label>
            )}
            {type === "language" && (
              <label>
                Idioma de audiencia
                <select
                  name="filter"
                  defaultValue={c?.audience_definition.language}
                >
                  {Object.entries(languageNames).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {type === "selected" && (
              <label>
                IDs separados por coma
                <input
                  name="ids"
                  required
                  pattern="[0-9, ]+"
                  defaultValue={c?.audience_definition.user_ids?.join(",")}
                />
              </label>
            )}
            {["active", "inactive"].includes(type) && (
              <label>
                Días de referencia
                <input
                  name="days"
                  type="number"
                  required
                  min={1}
                  max={365}
                  defaultValue={c?.audience_definition.days || 7}
                />
              </label>
            )}
            <label>
              Fecha · {s.timezone}
              <input
                name="when"
                type="datetime-local"
                step="300"
                defaultValue={local(c?.scheduled_at || null, s.timezone)}
              />
            </label>
          </div>
        </fieldset>
        <div className="p-inline">
          {Object.keys(languageNames).map((k) => (
            <button
              key={k}
              type="button"
              aria-pressed={lang === k}
              onClick={() => setLang(k)}
            >
              {k.toUpperCase()}
              {translations[k] ? " ✓" : ""}
            </button>
          ))}
        </div>
        <fieldset disabled={readOnly}>
          <div className="p-fields">
            <div>
              <label>
                Título · {languageNames[lang]}
                <input
                  maxLength={s.max_title_length}
                  value={copy.title}
                  onChange={(e) =>
                    setTranslations({
                      ...translations,
                      [lang]: { ...copy, title: e.target.value },
                    })
                  }
                />
              </label>
              <label>
                Mensaje
                <textarea
                  rows={3}
                  maxLength={s.max_body_length}
                  value={copy.body}
                  onChange={(e) =>
                    setTranslations({
                      ...translations,
                      [lang]: { ...copy, body: e.target.value },
                    })
                  }
                />
              </label>
            </div>
            <div className="phone">
              <div>
                <small>Teilen · ahora</small>
                <b>{copy.title || translations.es.title || "Título"}</b>
                {copy.body || translations.es.body || "Vista previa"}
              </div>
            </div>
          </div>
          {!readOnly && (
            <button className="primary" disabled={!!c && !dirty}>
              Guardar borrador
            </button>
          )}
        </fieldset>
      </form>
      {dirty && c && (
        <p>
          Al guardar se anula cualquier programación anterior y se solicita una
          nueva aprobación.
        </p>
      )}
      {c && !dirty && (
        <>
          <div className="p-inline tools">
            {["draft", "pending_approval", "approved", "paused"].includes(
              c.status,
            ) &&
              c.scheduled_at && (
                <button
                  className="primary"
                  onClick={() => {
                    if (confirm("¿Aprobar y programar esta campaña?"))
                      void run(async () => {
                        await call("/campaigns/approve-week", {
                          ids: [c.id],
                          versions: { [c.id]: c.updated_at },
                        });
                        close();
                        return "Campaña programada.";
                      });
                  }}
                >
                  Aprobar y programar
                </button>
              )}
            <button
              onClick={() =>
                void run(async () => {
                  const result = await call<{
                    eligible: number;
                    excluded: number;
                  }>("/campaigns/" + c.id + "/simulate", {});
                  setEstimate(
                    result.eligible +
                      " elegibles ahora · " +
                      result.excluded +
                      " excluidos por frecuencia · Sin envíos",
                  );
                  return "";
                }, false)
              }
            >
              Simular alcance
            </button>
            <button
              onClick={() => {
                if (
                  confirm(
                    "Se enviará una notificación real únicamente a tu dispositivo de administrador. ¿Continuar?",
                  )
                )
                  void run(async () => {
                    await call("/campaigns/" + c.id + "/test", {
                      confirm_test: true,
                      language: lang,
                    });
                    setEstimate(
                      "Expo aceptó la prueba individual. Comprueba tu dispositivo.",
                    );
                    return "";
                  }, false);
              }}
            >
              Probar en mi dispositivo
            </button>
            <button onClick={() => action("/duplicate", "Copia guardada.")}>
              Duplicar
            </button>
            {[
              "draft",
              "scheduled",
              "approved",
              "pending_approval",
              "paused",
              "failed",
              "partially_sent",
            ].includes(c.status) && (
              <button
                onClick={() => {
                  if (confirm("¿Cancelar esta campaña?"))
                    action("/cancel", "Campaña cancelada.");
                }}
              >
                Cancelar campaña
              </button>
            )}
            {["draft", "cancelled", "rejected", "pending_approval"].includes(
              c.status,
            ) && (
              <button
                onClick={() => {
                  if (confirm("¿Eliminar esta campaña y su historial?"))
                    action("", "Campaña eliminada.", {}, "DELETE");
                }}
              >
                Eliminar
              </button>
            )}
          </div>
          {estimate && <p role="status">{estimate}</p>}
          <details>
            <summary>Historial y resultados</summary>
            {c.delivery_summary.map((d) => (
              <p key={d.status}>
                {statuses[d.status] || d.status} · {d.count}
              </p>
            ))}
            {c.history.map((h, i) => (
              <p key={i}>
                {label(h.created_at, s.timezone)} · {h.action}
              </p>
            ))}
          </details>
        </>
      )}
    </>
  );
}
