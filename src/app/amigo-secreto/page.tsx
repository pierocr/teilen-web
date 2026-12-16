import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Caveat } from "next/font/google";
import SecretSanta from "./SecretSanta";
import "./santa.css";

const display = Bricolage_Grotesque({ subsets: ["latin"], weight: "800", variable: "--display-santa" });
const script = Caveat({ subsets: ["latin"], weight: "700", variable: "--script-santa" });

const title = "Amigo Secreto";
const description = "Abre tu invitación, anota tus deseos y descubre a quién le regalas.";
export const metadata: Metadata = {
  title, description, robots: { index: false, follow: false }, referrer: "no-referrer",
  alternates: { canonical: "/amigo-secreto" },
  openGraph: { title, description, url: "/amigo-secreto" },
  twitter: { card: "summary", title, description },
};
export const viewport: Viewport = { themeColor: "#004327" };

export default function Page() {
  return <div className={`santa ${display.variable} ${script.variable}`} lang="es-CL"><SecretSanta /></div>;
}
