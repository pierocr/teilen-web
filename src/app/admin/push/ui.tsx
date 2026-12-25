import {
  addOutline,
  refreshOutline,
  logOutOutline,
  homeOutline,
  calendarOutline,
  megaphoneOutline,
  flashOutline,
  peopleOutline,
  checkmarkCircleOutline,
  statsChartOutline,
  settingsOutline,
  sunnyOutline,
  moonOutline,
  sparklesOutline,
  chevronForwardOutline,
  pause,
  closeOutline,
} from "ionicons/icons";
import { useEffect, useRef, type ReactNode } from "react";
import { type Row, local, label, statuses, audiences, plus } from "./model";
export const icons = {
  add: addOutline,
  refresh: refreshOutline,
  exit: logOutOutline,
  home: homeOutline,
  calendar: calendarOutline,
  campaigns: megaphoneOutline,
  settings: flashOutline,
  audience: peopleOutline,
  consent: checkmarkCircleOutline,
  analytics: statsChartOutline,
  system: settingsOutline,
  sun: sunnyOutline,
  moon: moonOutline,
  ai: sparklesOutline,
  arrow: chevronForwardOutline,
  pause,
  close: closeOutline,
};
export function Icon({ name }: { name: keyof typeof icons }) {
  // Ionicons v8 ships stroke styles separately from its SVG data.
  const image = icons[name].replace(
    "</svg>",
    "<style>.ionicon-fill-none{fill:none}.ionicon-stroke-width{stroke:black;stroke-width:34px}</style></svg>",
  );
  return (
    <span
      className="pi"
      aria-hidden
      style={{ maskImage: 'url("' + image + '")' }}
    />
  );
}
export function Dialog({
  title,
  close,
  children,
  busy,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
  busy: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current;
    el?.showModal();
    return () => el?.close();
  }, []);
  return (
    <dialog
      aria-label={title}
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) close();
      }}
    >
      <div className="p-line">
        <h2>{title}</h2>
        <button
          type="button"
          onClick={close}
          disabled={busy}
          aria-label="Cerrar"
          className="plain"
        >
          <Icon name="close" />
        </button>
      </div>
      {children}
    </dialog>
  );
}
export function Agenda({
  rows,
  start,
  tz,
  open,
  count = 7,
  sim = false,
}: {
  rows: Row[];
  start: string;
  tz: string;
  open: (id: string) => void;
  count?: number;
  sim?: boolean;
}) {
  const byDay: Record<string, Row[]> = {};
  for (const row of rows) {
    if (!row.scheduled_at || ["cancelled", "rejected"].includes(row.status))
      continue;
    const key = local(row.scheduled_at, tz).slice(0, 10);
    (byDay[key] ??= []).push(row);
  }
  return (
    <div className={"p-grid" + (count > 7 ? " monthly" : "")}>
      {Array.from({ length: count }, (_, i) => {
        const date = plus(start, i),
          d = new Date(date + "T12:00Z");
        const entries = (byDay[date] || []).sort((a, b) =>
          String(a.scheduled_at).localeCompare(String(b.scheduled_at)),
        );
        return (
          <div className="p-day" key={date}>
            <div className="p-dayhead">
              <b>
                {d
                  .toLocaleDateString("es-CL", {
                    weekday: "short",
                    timeZone: "UTC",
                  })
                  .replace(".", "")}
              </b>
              {d.toLocaleDateString("es-CL", {
                day: "numeric",
                month: "short",
                timeZone: "UTC",
              })}
            </div>
            {entries.length ? (
              entries.map((row) => {
                const time = local(row.scheduled_at, tz).slice(11);
                const late = time >= "15:00";
                const contents = (
                  <>
                    <b>
                      <Icon name={late ? "moon" : "sun"} />
                      {time}
                    </b>
                    <span>{row.name}</span>
                    {!sim && <small>{statuses[row.status]}</small>}
                  </>
                );
                return sim ? (
                  <div key={row.id} className={"slot " + (late ? "late" : "")}>
                    {contents}
                  </div>
                ) : (
                  <button
                    key={row.id}
                    className={"slot " + (late ? "late" : "")}
                    onClick={() => open(row.id)}
                  >
                    {contents}
                  </button>
                );
              })
            ) : (
              <span className="p-empty">Sin campañas</span>
            )}
          </div>
        );
      })}
    </div>
  );
}
export function CampaignTable({
  rows,
  tz,
  open,
  selection,
  toggle,
}: {
  rows: Row[];
  tz: string;
  open: (id: string) => void;
  selection?: string[];
  toggle?: (id: string) => void;
}) {
  return rows.length ? (
    <div className="p-table">
      <div className="p-row headings">
        <span>Campaña</span>
        <span>Audiencia</span>
        <span>Fecha</span>
        <span>Estado</span>
      </div>
      {rows.map((r) => (
        <div key={r.id} className="p-row">
          <div className="p-inline">
            {toggle &&
            ["draft", "pending_approval", "approved", "paused"].includes(
              r.status,
            ) ? (
              <input
                aria-label={"Seleccionar " + r.name}
                checked={selection?.includes(r.id)}
                onChange={() => toggle(r.id)}
                type="checkbox"
              />
            ) : (
              <Icon name="campaigns" />
            )}
            <button className="plain name" onClick={() => open(r.id)}>
              {r.name}
            </button>
          </div>
          <span>{audiences[r.audience] || r.audience}</span>
          <span>{label(r.scheduled_at, tz)}</span>
          <span>
            <span className={"p-tag " + r.status}>
              {statuses[r.status] || r.status}
            </span>
          </span>
          <button
            className="plain"
            onClick={() => open(r.id)}
            aria-label={"Abrir " + r.name}
          >
            <Icon name="arrow" />
          </button>
        </div>
      ))}
    </div>
  ) : (
    <p>No hay campañas en esta vista.</p>
  );
}
