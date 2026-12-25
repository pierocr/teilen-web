import { useState } from "react";
import type { Overview } from "./model";
import "./consent.css";

type Segment = {
  label: string;
  accounts: number;
  accepted: number;
  declined: number;
  pending: number;
  unseen: number;
  other: number;
  active: number;
  revoked: number;
  blocked: number;
  unverified: number;
};
export type ConsentReport = {
  total: Segment;
  platforms: Segment[];
  versions: Segment[];
  daily: { day: string; activations: number }[];
};

const number = new Intl.NumberFormat("es-CL");
const percent = new Intl.NumberFormat("es-CL", {
  style: "percent",
  maximumFractionDigits: 1,
});
const dateLabel = (day: string) => day.slice(5).split("-").reverse().join("/");
const outcomes = [
  ["accepted", "Aceptaron", "#008551"],
  ["declined", "Ahora no", "#b34c51"],
  ["pending", "Vieron sin responder", "#bc7509"],
  ["unseen", "Sin vista registrada", "#9cacc1"],
  ["other", "Sin respuesta atribuible", "#7160a8"],
] as const;
function rate(row: Segment) {
  const responses = row.accepted + row.declined;
  return responses ? percent.format(row.accepted / responses) : "—";
}

function Trend({
  daily,
  zone,
}: {
  daily: ConsentReport["daily"];
  zone: string;
}) {
  const [days, setDays] = useState(30);
  const [hover, setHover] = useState("");
  const series = daily.slice(-days);
  const selected = series.find((d) => d.day === hover) ?? series.at(-1);
  if (!selected) return null;
  const peak = Math.max(1, ...series.map((d) => d.activations));
  const total = series.reduce((sum, d) => sum + d.activations, 0);
  return (
    <section className="panel">
      <div className="p-line">
        <h2>Primeras activaciones</h2>
        <div className="p-inline">
          {[7, 30].map((n) => (
            <button
              key={n}
              aria-pressed={days === n}
              onClick={() => {
                setDays(n);
                setHover("");
              }}
            >
              {n} días
            </button>
          ))}
        </div>
      </div>
      <p>
        Incluye las altas desde Configuración. Cada cuenta suma una sola vez.
      </p>
      <div className="p-line pc-readout">
        <b>{number.format(total)} en el período</b>
        <span>
          {dateLabel(selected.day)} · {number.format(selected.activations)}
        </span>
      </div>
      <div
        className="pc-chart"
        role="group"
        aria-label="Activaciones por día"
        onMouseLeave={() => setHover("")}
      >
        {series.map((d) => (
          <button
            key={d.day}
            aria-label={d.day + " · " + d.activations + " activaciones"}
            onClick={() => setHover(d.day)}
            onFocus={() => setHover(d.day)}
            onMouseEnter={() => setHover(d.day)}
            data-selected={selected.day === d.day}
          >
            <span style={{ height: (d.activations / peak) * 100 + "%" }} />
          </button>
        ))}
        {!total && (
          <span className="pc-empty">
            Aún no hay activaciones en este período
          </span>
        )}
      </div>
      <p className="p-line">
        <span>{dateLabel(series[0].day)}</span>
        <span>{zone}</span>
        <span>{dateLabel(series[series.length - 1].day)}</span>
      </p>
    </section>
  );
}

function Breakdown({ report }: { report: ConsentReport }) {
  const [version, setVersion] = useState(false);
  const rows = version ? report.versions : report.platforms;
  return (
    <section className="panel">
      <div className="p-line">
        <h2>Comparación por {version ? "versión" : "sistema"}</h2>
        <div className="p-inline">
          <button aria-pressed={!version} onClick={() => setVersion(false)}>
            Sistema
          </button>
          <button aria-pressed={version} onClick={() => setVersion(true)}>
            Versión
          </button>
        </div>
      </div>
      <p>
        Cada cuenta se atribuye al último teléfono observado o, si falta ese
        dato, al último dispositivo activo.
      </p>
      <div
        className="pc-scroll"
        tabIndex={0}
        role="region"
        aria-label="Desglose por cuenta"
      >
        <table>
          <thead>
            <tr>
              {[
                version ? "Versión" : "Sistema",
                "Cuentas",
                "Aceptaron",
                "Ahora no",
                "Sin respuesta",
                "Sin vista",
                "Otros",
                "Conversión",
                "Activas",
                "Bloqueadas",
              ].map((label) => (
                <th key={label}>{label}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.label}>
                <th scope="row">
                  {r.label === "unknown"
                    ? "Sin datos"
                    : r.label === "ios"
                      ? "iOS"
                      : r.label === "android"
                        ? "Android"
                        : r.label}
                </th>
                {[
                  r.accounts,
                  r.accepted,
                  r.declined,
                  r.pending,
                  r.unseen,
                  r.other,
                ].map((n, i) => (
                  <td key={i}>{number.format(n)}</td>
                ))}
                <td>{rate(r)}</td>
                <td>{number.format(r.active)}</td>
                <td>{number.format(r.blocked)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export function Consent({ data }: { data: Overview }) {
  const report = data.consent;
  if (!report)
    return (
      <section className="panel">
        El servidor aún no entrega el informe de consentimiento. Actualiza el
        panel más tarde.
      </section>
    );
  const t = report.total;
  const replies = t.accepted + t.declined;
  return (
    <div className="pc">
      <section className="panel">
        <div className="p-line">
          <div>
            <h2>Consentimiento y conversión</h2>
            <p>
              {number.format(t.accounts)} cuentas registradas ·{" "}
              {number.format(replies)} respuestas al aviso
            </p>
          </div>
          <div className="pc-rate">
            <b>{rate(t)}</b> de aceptación entre quienes respondieron
          </div>
        </div>
        <div className="pc-bar" aria-hidden>
          {outcomes.map(([key, , color]) => (
            <span
              key={key}
              style={{ flexGrow: t[key], backgroundColor: color }}
            />
          ))}
        </div>
        <div className="pc-legend">
          {outcomes.map(([key, label, color]) => (
            <div key={key}>
              <span>
                <i style={{ backgroundColor: color }} />
                {label}
              </span>
              <strong>{number.format(t[key])}</strong>
            </div>
          ))}
        </div>
        <p>
          La primera respuesta se conserva aunque cambie el permiso. «Sin vista
          registrada» incluye versiones anteriores. «Sin respuesta atribuible»
          agrupa marcas antiguas y preferencias sin una vista confirmada.
        </p>
      </section>
      <div className="pc-pair">
        <Trend daily={report.daily} zone={data.settings.timezone} />
        <section className="panel">
          <h2>Permisos actuales</h2>
          <dl>
            {(
              [
                ["Consentimiento activo", t.active],
                ["Activas con bloqueo del sistema", t.blocked],
                ["Activas sin permiso del sistema confirmado", t.unverified],
                ["Desactivaron después de aceptar", t.revoked],
                ["Elegibles para campañas", data.eligible],
              ] as const
            ).map(([label, n]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{number.format(n)}</dd>
              </div>
            ))}
          </dl>
          <p>
            El bloqueo refleja la última lectura de la app. La elegibilidad
            técnica depende también del token y no garantiza la entrega.
          </p>
        </section>
      </div>
      <Breakdown report={report} />
    </div>
  );
}
