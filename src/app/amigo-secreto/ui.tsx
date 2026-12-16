import { useEffect, useRef, type ReactNode } from "react";
import Image from "next/image";

const paths = {
  lock: "M6 10V7a6 6 0 0 1 12 0v3 M5 10h14q2 0 2 2v8q0 2-2 2H5q-2 0-2-2v-8q0-2 2-2z M12 15v2",
  arrow: "M3 12h18m-7-7 7 7-7 7",
  link: "M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7L12 5 M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7L12 19",
  list: "M2 5h20v14H2z M13 9h6m-6 3h6M5 16h14",
  gift: "M2 8h20v5H2z M4 13v8h16v-8",
  close: "M5 5l14 14M19 5 5 19",
  pin: "M20 10q0 5-8 12Q4 15 4 10a8 8 0 1 1 16 0M15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0",
  calendar: "M3 5h18v16H3z M7 2v6m10-6v6M3 11h18m-14 5h4",
  search: "M17 17l5 5M19 11a8 8 0 1 1-16 0 8 8 0 1 1 16 0",
  copy: "M8 8h13v13H8zM4 16H3V3h13v1",
  share: "M12 15V2m-5 5 5-5 5 5M5 11H3v10h18V11h-2",
};
export function Icon({ name }: { name: keyof typeof paths }) {
  return <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round">
    <path d={paths[name]}/>
    {name === "list" && <path stroke="#f4253e" strokeWidth="1" d="M8 13l-2.7-2.6Q4 7.4 8 9q4-1.6 2.7 1.4Z"/>}
    {name === "gift" && <path stroke="#f4253e" d="M12 21V8C-1 7 8-4 12 8c4-12 13-1 0 0"/>}
  </svg>;
}

export function Modal({ title, close, children }: { title: string; close: () => void; children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return <dialog ref={dialog} onCancel={close} aria-label={title}>
    <div className="ss-row"><h2>{title}</h2><button aria-label="Cerrar" onClick={close}><Icon name="close"/></button></div>
    {children}
  </dialog>;
}

export async function api<T>(body: object): Promise<T> {
  const response = await fetch("/api/amigo-secreto", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body), cache: "no-store", credentials: "omit",
  }).catch(() => null);
  if (!response) throw Error("Revisa tu conexión y vuelve a intentarlo.");
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) throw Error(data?.error || "No pudimos completar la solicitud.");
  return data;
}

export function Mascot() {
  const photo = process.env.NEXT_PUBLIC_AMIGO_SECRETO_PHOTO;
  return <div className="ss-mascot">
    <div className="ss-portrait">
      <Image src={photo || "/amigo-secreto/luna.webp"} className={photo ? "ss-photo" : "ss-luna"} unoptimized
        alt={photo ? "" : "Luna con su gorro navideño y un regalo entre las patitas"} width={1024} height={1024} priority/>
    </div>
    <div className="ss-bubble">¡Ni al Viejito<br/>le cuento!</div>
  </div>;
}

export function Snow() {
  return <>
    <svg aria-hidden="true" className="ss-sky" viewBox="0 0 1500 690" preserveAspectRatio="xMidYMid slice">
      <defs>
        <path id="ss-star" d="M0-30 3-4 19-14 5-2 32 0 4 3 15 15 2 5 0 30-3 4-18 14-5 2-30 0-4-3-14-15-2-5Z"/>
        <g id="ss-flake" stroke="currentColor" fill="none" strokeWidth="2">
          {[0,60,120,180,240,300].map(n=><path key={n} transform={`rotate(${n})`} d="M0 0V28M-7 13 0 19 7 13"/>)}
        </g>
      </defs>
      {[[65,200],[815,105],[704,254],[1430,472],[605,574],[65,552],[675,102],[1412,326],[1300,560]].map(([x,y],i)=>
        <use key={i} href={i<5?"#ss-star":"#ss-flake"} transform={`translate(${x} ${y}) scale(${i%3===0?1:.67})`}/>)}
      {Array.from({length:65},(_,i)=><circle key={i} cx={(i*337)%1499} cy={(i*i*47)%657} r={i%3===0?2:1.3} fill="white" opacity=".7"/>)}
    </svg>
    <svg aria-hidden="true" className="ss-drift" viewBox="0 0 1500 70" preserveAspectRatio="none">
      <path fill="#e9f4ff" d="M0 22C160-26 258 65 406 33S610 43 726 15 938 67 1100 25 1215 57 1360 12Q1430 0 1500 11V70H0Z"/>
      <path fill="white" d="M0 62C247-19 346 74 526 41S717 74 880 31 990 81 1150 48Q1340 10 1500 68V70H0Z"/>
    </svg>
  </>;
}
