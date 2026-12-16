"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { Invitation } from "@/lib/amigo-secreto/model";
import { EventView } from "./Event";
import Organizer from "./Panel";
import { api, Icon, Mascot, Modal, Snow } from "./ui";

const steps = [
  ["link", "Abre tu enlace", "Usa el enlace personal que te compartió la organización del evento."],
  ["list", "Anota tus deseos", "Crea tu lista de regalos para dar ideas y facilitar la elección."],
  ["gift", "Descubre a quién regalas", "Conoce en secreto a tu amigo o amiga secreta ¡y a preparar su regalo!"],
] as const;

type Access = { token: string; event: Invitation; code: string };

function Unlock({ token, close, onOpen }: { token: string; close: () => void; onOpen: (data: Access) => void }) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  return <Modal title="Tu código personal" close={close}>
    <form onSubmit={async e => {
      e.preventDefault();
      const code = String(new FormData(e.currentTarget).get("code")).trim();
      setBusy(true);
      setError("");
      try {
        const event = await api<Invitation>({ action: "open", token, code });
        if (location.hash === "#" + token && e.target instanceof HTMLFormElement && e.target.isConnected)
          onOpen({ event, code, token });
      } catch (e) { setError((e as Error).message); }
      finally { setBusy(false); }
    }}>
      <p>Busca el código de 4 dígitos en el mismo mensaje de tu invitación. No lo compartas con el grupo.</p>
      <label>Código personal<input name="code" type="password" inputMode="numeric" pattern="[0-9]{4}([0-9]{4})?" placeholder="4 dígitos" maxLength={8} required autoComplete="one-time-code"/></label>
      {error && <p role="alert">{error}</p>}
      <button className="ss-primary" disabled={busy}>Entrar a mi invitación</button>
    </form>
  </Modal>;
}

function Enter({ close }: { close: () => void }) {
  const [error, setError] = useState("");
  return <Modal title="Ingresar con mi enlace" close={close}>
    <form onSubmit={e => {
      e.preventDefault();
      const value = String(new FormData(e.currentTarget).get("link")).trim();
      const token = value.split("#").at(-1)!;
      if (!/^[\w-]{43}$/.test(token)) return setError("Copia el enlace completo, incluida la parte después del #.");
      if (location.hash === "#" + token) location.reload();
      else location.replace("/amigo-secreto#" + token);
      close();
    }}>
      <label>Pega el enlace que recibiste<input name="link" required autoComplete="off" spellCheck={false}/></label>
      {error && <p role="alert">{error}</p>}
      <button className="ss-primary">Abrir invitación</button>
    </form>
  </Modal>;
}

export default function SecretSanta() {
  const [panelOpen, setPanelOpen] = useState(false);
  const [mode, setMode] = useState<"admin" | "enter" | null>(null);
  const [data, setData] = useState<Access>();
  const [locked, setLocked] = useState("");
  const [status, setStatus] = useState("");
  useEffect(() => {
    let version = 0;
    async function open() {
      const id = ++version;
      setData(undefined);
      setLocked("");
      setMode(null);
      setPanelOpen(false);
      const token = location.hash.slice(1);
      if (!token) { setStatus(""); return; }
      setStatus("Abriendo tu invitación…");
      try {
        const event = await api<Invitation | { locked: true }>({ action:"open", token });
        if (version !== id) return;
        if ("locked" in event) setLocked(token);
        else setData({token, event, code: ""});
        setStatus("");
      } catch (e) { if (version === id) setStatus((e as Error).message); }
    }
    open();
    window.addEventListener("hashchange", open);
    return () => { version++; window.removeEventListener("hashchange", open); };
  }, []);

  const event = data?.event;
  const close = () => setMode(null);
  const scroll = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
  return <>
    {!panelOpen && <>
    <div className={event ? "ss-top ss-invited" : "ss-top"}>
      <Snow/>
      <header className="ss-container">
        <Link href="/" prefetch={false} className="ss-brand" aria-label="Teilen">
          <svg width="55" height="40" viewBox="0 0 66 44" fill="none" stroke="#19cd64" strokeWidth="6.5" strokeLinecap="round" aria-hidden="true">
            <path d="M33 18C12-15-10 23 14 24Q24 24 33 18C52-14 77 24 52 25Q43 25 33 18Q27 33 12 40M33 18Q39 32 51 40"/>
          </svg>teilen
        </Link>
        <nav>
          <button onClick={() => scroll(event ? "deseos" : "pasos")}>{event ? "Lista de deseos" : "Cómo funciona"}</button>
          {data?.code ? <button onClick={() => location.replace("/amigo-secreto")}><Icon name="lock"/>Cerrar invitación</button>
            : <button onClick={() => setMode("admin")}><Icon name="lock"/>Panel de organización</button>}
        </nav>
      </header>
      <div className="ss-hero ss-container">
        <div>
          <h1>Amigo<span>Secreto</span></h1>
          <svg className="ss-line" viewBox="0 0 470 40" aria-hidden="true"><path fill="#ff2c3f" d="M5 28Q190-11 405 11Q419 18 408 26Q206 8 9 35Q-3 35 5 28M429 25q16-28 20-16l-14 17q-9 5-6-1M442 31q24-22 26-11l-21 14q-9 3-5-3"/></svg>
          {event ? <h2>{event.me === null ? event.group : "¡Hola, " + event.people[event.me].name + "!"}</h2> : <>
            <p>Un enlace por persona, ideas de regalo<br className="ss-break"/> y el secreto bien guardado.</p>
            <button className="ss-enter" onClick={() => setMode("enter")}><Icon name="link"/>Ingresar con mi enlace<Icon name="arrow"/></button>
            {status && <small role="status">{status}</small>}
          </>}
        </div>
        <Mascot/>
      </div>
    </div>
    <div className="ss-container ss-content">
      {data ? <EventView key={data.token} token={data.token} initial={data.event} code={data.code}/> :
        <section id="pasos" className="ss-steps">
          <h2>Cómo funciona</h2>
          <div>{steps.map(([icon,title,desc]) => <div key={icon}><Icon name={icon}/><h3>{title}</h3><p>{desc}</p></div>)}</div>
        </section>}
    </div>
    </>}
    {mode === "admin" && <Organizer onLogin={() => setPanelOpen(true)} close={() => {
      if (panelOpen && location.hash) location.replace("/amigo-secreto");
      setPanelOpen(false);
      close();
    }}/>}
    {mode === "enter" && <Enter close={close}/>}
    {locked && <Unlock key={locked} token={locked}
      close={() => { setLocked(""); location.replace("/amigo-secreto"); }}
      onOpen={access => { setLocked(""); setData(access); }}/>}
  </>;
}
