import { useState } from "react";
import type { Panel, Settings } from "@/lib/amigo-secreto/model";
import { invitationMessage } from "@/lib/amigo-secreto/invitation";
import { api, Icon, Modal } from "./ui";
import { Ticket } from "./Event";

function Share({ name, token, code, viewed }: { name: string; token: string; code?: string; viewed?: boolean | null }) {
  const [message, setMessage] = useState("");
  const [showCode, setShowCode] = useState(false);
  async function send(action: "share" | "copy" | "code") {
    const url = location.origin + "/amigo-secreto?v=luna#" + token;
    const text = invitationMessage(name, url, code);
    const content = action === "code" ? code! : action === "copy" && !code ? url : text;
    try {
      if (action === "share" && navigator.share) {
        await navigator.share({ text });
        setMessage("");
      } else {
        await navigator.clipboard.writeText(content);
        setMessage(action === "code" ? "Código copiado" : action === "share" || code ? "Mensaje copiado para WhatsApp" : "Enlace copiado");
      }
    } catch (e) {
      if ((e as Error).name !== "AbortError") window.prompt("Copia para compartir por privado", content);
    }
  }
  return <article className="ss-share">
    <div className="ss-row">
      <strong>{name}</strong>
      {code && <span className={viewed ? "ss-viewed" : "ss-pending"}>{viewed ? "Ya vio su resultado" : viewed === false ? "Aún no lo ha visto" : "Sin registro anterior"}</span>}
      <div className="ss-actions">
        <button onClick={() => send("share")}><Icon name="share"/>{code ? "Compartir invitación" : "Compartir enlace"}</button>
        <button onClick={() => send("copy")}><Icon name="copy"/>{code ? "Copiar mensaje" : "Copiar enlace"}</button>
        {code && <button aria-expanded={showCode} onClick={() => { setShowCode(!showCode); setMessage(""); }}>
          <Icon name="lock"/>{showCode ? "Ocultar código" : "Ver código"}
        </button>}
      </div>
    </div>
    {showCode && <div className="ss-code ss-actions"><b>{code}</b>
      <button onClick={() => send("code")}>Copiar código</button>
      <span>Este código ya va incluido en el mensaje de {name}.</span>
    </div>}
    <small role="status">{message}</small>
  </article>;
}

type Removal = "event" | "draw";

function RemoveDialog({ scope, name, busy, error, close, submit }: {
  scope: Removal; name: string; busy: boolean; error: string;
  close: () => void; submit: (confirmation: string) => void;
}) {
  const [word, setWord] = useState("");
  const all = scope === "event";
  return <Modal title={all ? "¿Eliminar evento?" : "¿Eliminar sorteo?"} close={close}>
    <form onSubmit={e => { e.preventDefault(); submit(word.trim()); }}>
      <strong>{name}</strong>
      <p>{all
        ? "Se borrarán el evento, los participantes, los deseos y los resultados."
        : "Se borrarán los resultados. Conservarás los datos del evento, los participantes, las exclusiones y los deseos."}</p>
      <p>Todos los enlaces dejarán de funcionar, incluido el del grupo. Esta acción no se puede deshacer.</p>
      <label>Escribe ELIMINAR para confirmar
        <input required value={word} autoComplete="off" onChange={e => setWord(e.target.value)}/>
      </label>
      {error && <p role="alert">{error}</p>}
      <div className="ss-actions">
        <button type="button" onClick={close} disabled={busy}>Cancelar</button>
        <button className="ss-delete" disabled={busy || word.trim() !== "ELIMINAR"}>Confirmar eliminación</button>
      </div>
    </form>
  </Modal>;
}

type Pair = [string, string];
function Setup({ settings, save, cancel, busy }: {
  settings: Settings | null; save: (s: Settings, reset: boolean) => void; cancel: () => void; busy: boolean;
}) {
  const previous = settings?.people.map(p => p.name) ?? [];
  const [list, setList] = useState(previous.join("\n"));
  const names = list.split("\n").map(n => n.trim()).filter(Boolean);
  const [pairs, setPairs] = useState<Pair[]>(settings?.exclusions.map(([a,b]) => [previous[a], previous[b]]) ?? []);
  const [wishes, setWishes] = useState<Record<string,string>>({});
  const [error, setError] = useState("");
  const unique = Array.from(new Set(names));
  const inputs = [
    ["group","Nombre del grupo","text",80], ["title","Nombre del evento","text",100],
    ["date","Fecha","date",10], ["time","Hora de Santiago","time",5], ["address","Dirección","text",240],
  ] as const;
  return <form onSubmit={e => {
    e.preventDefault();
    setError("");
    if (names.length < 2 || names.length > 100 || names.some(n => n.length > 60))
      return setError("Ingresa entre 2 y 100 nombres de hasta 60 caracteres.");
    if (unique.length !== names.length) return setError("Distingue los nombres repetidos con una inicial.");
    const exclusions: [number,number][] = pairs.map(([a,b]) => [names.indexOf(a), names.indexOf(b)]);
    if (exclusions.some(([a,b]) => a < 0 || b < 0 || a === b)) return setError("Revisa las parejas seleccionadas.");
    const people = names.map(name => ({ name, wishes: Object.hasOwn(wishes, name) ? wishes[name] : "" }));
    const reset = !!settings && (JSON.stringify(previous) !== JSON.stringify(names) || JSON.stringify(settings.exclusions) !== JSON.stringify(exclusions));
    if (reset && !window.confirm("Cambiar la lista o las exclusiones anulará el sorteo y todos los enlaces. Solo se conservarán los deseos de quienes mantengan su nombre. ¿Continuar?")) return;
    const form = new FormData(e.currentTarget);
    const field = (name: string) => String(form.get(name));
    save({ group: field("group"), title: field("title"), date: field("date"), time: field("time"),
      address: field("address"), people, exclusions }, reset);
  }}>
    <h2>Datos del evento</h2>
    <div className="ss-fields">
      {inputs.map(([key,label,type,max]) => <label key={key}>{label}<input required name={key} type={type} maxLength={max} defaultValue={settings?.[key]}/></label>)}
    </div>
    <label>Participantes · un nombre por línea<textarea rows={5} value={list} onChange={e => setList(e.target.value)} required maxLength={6200}/></label>
    <h3>Personas que no pueden sacarse entre sí</h3>
    {pairs.map((pair,i) => <div className="ss-pair" key={i}>
      {pair.map((name,j) => <select key={j} aria-label={`Pareja ${i+1}, persona ${j+1}`} value={unique.includes(name) ? name : ""} required onChange={e => {
        const next: Pair = [...pair];
        next[j] = e.target.value;
        setPairs(pairs.map((p,k) => i === k ? next : p));
      }}><option value="">Elegir</option>{unique.map(n => <option disabled={pair[1-j] === n} key={n}>{n}</option>)}</select>)}
      <button type="button" aria-label="Quitar exclusión" onClick={() => setPairs(pairs.filter((_,j) => j !== i))}><Icon name="close"/></button>
    </div>)}
    <button type="button" disabled={unique.length < 2} onClick={() => setPairs([...pairs, ["",""]])}>Agregar exclusión</button>
    <details><summary>Deseos iniciales para participantes nuevos</summary>
      {unique.filter(n => !previous.includes(n)).map(n => <label key={n}>{n}<textarea maxLength={600} rows={2} onChange={e => setWishes({...wishes,[n]:e.target.value})} defaultValue={Object.hasOwn(wishes,n) ? wishes[n] : ""}/></label>)}
      <p>Después de guardar, cada persona podrá editar sus deseos con su enlace personal.</p>
    </details>
    {error && <p role="alert">{error}</p>}
    <div className="ss-actions"><button disabled={busy} className="ss-primary">Guardar evento</button>
      {settings && <button type="button" onClick={cancel} disabled={busy}>Cancelar</button>}</div>
  </form>;
}

export default function Organizer({ close, onLogin }: { close: () => void; onLogin: () => void }) {
  const [removal, setRemoval] = useState<Removal>();
  const [notice, setNotice] = useState("");
  const [panel, setPanel] = useState<Panel>();
  const [session, setSession] = useState("");
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function run(data: object) {
    setNotice("");
    setBusy(true);
    setError("");
    try {
      const next = await api<Panel & {session?: string}>({ ...data, session, revision: panel?.revision });
      if (next.session) { setSession(next.session); onLogin(); }
      if (removal) {
        setNotice(removal === "event" ? "Evento eliminado. Puedes crear uno nuevo." : "Sorteo eliminado. Comparte el nuevo enlace del grupo.");
        setRemoval(undefined);
      }
      setPanel(next);
      setEditing(!next.settings);
      window.scrollTo(0,0);
    } catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  }

  if (!panel) return <Modal title="Panel de organización" close={close}>
    <form onSubmit={e => {
      e.preventDefault();
      run({ action: "login", password: new FormData(e.currentTarget).get("password") });
    }}>
      <label>Clave de organización<input type="password" name="password" autoComplete="current-password" required maxLength={256}/></label>
      {error && <p role="alert">{error}</p>}
      <button className="ss-primary" disabled={busy}>Ingresar</button>
    </form>
  </Modal>;

  const repeat = panel.tokens.length > 0;
  return <div className="ss-panel">
    <div className="ss-row"><h1>Panel de organización</h1><button onClick={close}>Salir</button></div>
    {notice && <p role="status">{notice}</p>}
    {editing ? <Setup settings={panel.settings} busy={busy} cancel={() => { setEditing(false); setError(""); }}
      save={(settings, reset) => run({action:"save", settings, reset})}/> :
      panel.settings && <>
        <Ticket event={panel.settings} instant={panel.instant!}/>
        <div className="ss-actions">
          <button disabled={busy} className="ss-primary" onClick={() => {
            if (!repeat || window.confirm("¿Repetir el sorteo? Todos los enlaces actuales dejarán de funcionar, incluido el del grupo.")) run({ action: "draw", repeat });
          }}>{repeat ? "Repetir sorteo" : "Sortear"}</button>
          <button disabled={busy} onClick={() => { setEditing(true); setNotice(""); }}>Editar evento</button>
          {repeat && <button className="ss-danger" disabled={busy} onClick={() => { setError(""); setRemoval("draw"); }}>Eliminar sorteo</button>}
          <button className="ss-danger" disabled={busy} onClick={() => { setError(""); setRemoval("event"); }}>Eliminar evento</button>
        </div>
        <p>La portada del grupo muestra la dirección y los deseos. Puedes compartirla en el chat grupal.</p>
        {repeat && <p>Pulsa <b>Compartir invitación</b> y elige el chat privado en WhatsApp. El mensaje incluye el enlace y el código de 4 dígitos. Quien lo reciba podrá ver el resultado y editar los deseos de esa persona.</p>}
        {repeat && <div className="ss-actions"><p>El estado indica si abrió el regalo. Las visitas anteriores a esta función no quedaron registradas.</p><button disabled={busy} onClick={() => run({action:"status"})}>Actualizar estados</button></div>}
        <Share key={panel.groupToken} name="Portada del grupo" token={panel.groupToken!}/>
        <h2>Participantes ({panel.settings.people.length})</h2>
        {panel.settings.people.map((p,i) => repeat ? <Share key={panel.tokens[i]} name={p.name} token={panel.tokens[i]} code={panel.codes[i]} viewed={panel.viewed[i]}/> : <p key={i}>{p.name}</p>)}
      </>}
    {removal && panel.settings && <RemoveDialog scope={removal} name={panel.settings.title}
      busy={busy} error={error} close={() => { if (!busy) { setRemoval(undefined); setError(""); } }}
      submit={confirmation => run({ action: "remove", scope: removal, confirmation })}/>}
    {!removal && error && <p role="alert">{error}</p>}
  </div>;
}
