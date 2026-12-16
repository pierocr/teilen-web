import { useEffect, useState } from "react";
import type { EventData, Invitation, Participant } from "@/lib/amigo-secreto/model";
import { zone } from "@/lib/amigo-secreto/model";
import { api, Icon } from "./ui";

function calendar(event: EventData, instant: string) {
  const escape = (s: string) => s.replace(/[\\,;]/g, "\\$&").replace(/[\r\n]+/g, "\\n");
  const stamp = (s: string) => s.replace(/[-:]/g, "").replace(/\.\d+Z/, "Z");
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Teilen//Amigo Secreto//ES",
    "BEGIN:VEVENT", "UID:amigo-secreto-" + stamp(instant) + "@teilen.cl",
    "DTSTAMP:" + stamp(new Date().toISOString()), "DTSTART:" + stamp(instant),
    "SUMMARY:" + escape(event.title + " · " + event.group), "LOCATION:" + escape(event.address),
    "END:VEVENT", "END:VCALENDAR", ""];
  const url = URL.createObjectURL(new Blob([lines.join("\r\n")], { type: "text/calendar;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = "amigo-secreto.ics";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

function Countdown({ instant }: { instant: string }) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  const seconds = Math.floor((Date.parse(instant) - now) / 1000);
  if (seconds <= 0) return <strong>¡Llegó la hora de los regalos!</strong>;
  return <div className="ss-clock">{[86400, 3600, 60, 1].map((d, i) =>
    <div key={d}><b>{String(Math.floor(seconds / d) % [Infinity, 24, 60, 60][i]).padStart(2, "0")}</b>
      {["días","hrs","min","seg"][i]}</div>)}</div>;
}

export function Ticket({ event, instant }: { event: EventData; instant: string }) {
  const date = new Date(instant).toLocaleDateString("es-CL", { timeZone: zone, dateStyle: "full" });
  return <section className="ss-ticket">
    <div>
      <b>{event.group}</b>
      <h2>{event.title}</h2>
      <p>{date} · {event.time} hrs (Santiago)</p>
      <p>{event.address}</p>
    </div>
    <div>
      <Countdown instant={instant}/>
      <div className="ss-actions">
        <button onClick={() => calendar(event, instant)}><Icon name="calendar"/>Agregar al calendario</button>
        <a href={"https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(event.address)} target="_blank" rel="noreferrer"><Icon name="pin"/>Abrir en Maps</a>
      </div>
    </div>
  </section>;
}

function Wishes({ person }: { person: Participant }) {
  return <p className="ss-wishes">{person.wishes || "Todavía está pensando qué pedirle al Viejito."}</p>;
}

const normalize = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

function Directory({ people }: { people: Participant[] }) {
  const [search, setSearch] = useState("");
  const [focus, setFocus] = useState(-1);
  const results = people.map((p,i) => ({...p, i})).filter(p =>
    normalize(p.name + " " + p.wishes).includes(normalize(search.trim())));
  return <section className="ss-directory" id="deseos">
    <div className="ss-row"><h2>Lista de deseos</h2>
      <label className="ss-search"><Icon name="search"/><input type="search" aria-label="Buscar por nombre o regalo" placeholder="Buscar por nombre o regalo" value={search} onChange={e => setSearch(e.target.value)}/></label>
    </div>
    <div className="ss-actions">{results.map(p => <button key={p.i} onClick={() => {
      setFocus(p.i);
      document.getElementById("wish-" + p.i)?.scrollIntoView({
        behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth", block: "center",
      });
    }}>{p.name}</button>)}</div>
    {!results.length && <p role="status">No encontramos coincidencias. Prueba con otra palabra.</p>}
    <div className="ss-grid">{results.map(p => <article id={"wish-" + p.i} key={p.i} className={focus === p.i ? "selected" : ""}>
      <h3>{p.name}</h3><Wishes person={p}/>
    </article>)}</div>
  </section>;
}

function Personal({ event, token, code, update }: { event: Invitation; token: string; code: string; update: (e: Invitation) => void }) {
  const person = event.people[event.me!];
  const [recipient, setRecipient] = useState<Participant>();
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  useEffect(() => {
    const hide = () => { if (document.hidden) setRecipient(undefined); };
    document.addEventListener("visibilitychange", hide);
    return () => document.removeEventListener("visibilitychange", hide);
  }, []);
  async function request(wishes?: string) {
    setBusy(true);
    setMessage("");
    try {
      if (wishes === undefined) {
        const result = await api<Participant>({ action: "reveal", token, code });
        if (!document.hidden) setRecipient(result);
      } else {
        update(await api<Invitation>({ action: "edit", token, code, wishes }));
        setEditing(false);
        setMessage("¡Listo! Tus deseos quedaron guardados.");
      }
    } catch (e) { setMessage((e as Error).message); }
    finally { setBusy(false); }
  }
  return <section className="ss-personal">
    <div className="ss-grid">
      <article className={recipient ? "ss-reveal open" : "ss-reveal"}>
        <div className="ss-box" aria-hidden="true"><i/></div>
        {recipient ? <><p>Le regalas a</p><h2>{recipient.name}</h2><Wishes person={recipient}/>
          <button onClick={() => setRecipient(undefined)}>Ocultar</button></> :
          <button className="ss-primary" disabled={busy} onClick={() => request()}>Ver a quién le regalo</button>}
      </article>
      <article>
        <h3>Mis deseos</h3>
        {editing ? <form onSubmit={e => {
          e.preventDefault();
          request(String(new FormData(e.currentTarget).get("wishes")));
        }}>
          <label>Ideas para compartir con el grupo<textarea name="wishes" defaultValue={person.wishes} maxLength={600} rows={4}/></label>
          <div className="ss-actions"><button className="ss-primary" disabled={busy}>Guardar</button>
            <button type="button" disabled={busy} onClick={() => setEditing(false)}>Cancelar</button></div>
        </form> : <><Wishes person={person}/><button onClick={() => { setEditing(true); setMessage(""); }}>Editar mis deseos</button></>}
      </article>
    </div>
    <p role="status">{message}</p>
  </section>;
}

export function EventView({ initial, token, code }: { initial: Invitation; token: string; code: string }) {
  const [event, setEvent] = useState(initial);
  return <>
    {event.me !== null && <Personal event={event} update={setEvent} token={token} code={code}/>}
    <Ticket event={event} instant={event.instant}/>
    <Directory people={event.people}/>
  </>;
}
