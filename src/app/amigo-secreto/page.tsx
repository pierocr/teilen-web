import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Caveat } from "next/font/google";
import SecretSanta from "./SecretSanta";
import "./santa.css";

const display = Bricolage_Grotesque({ subsets: ["latin"], weight: "800", variable: "--display-santa" });
const script = Caveat({ subsets: ["latin"], weight: "700", variable: "--script-santa" });

const title = "Amigo Secreto";
const description = "Abre tu invitación, anota tus deseos y descubre a quién le regalas.";
const url = "https://www.teilen.cl/amigo-secreto";
const preview = {
  url: url + "/luna-amigo-secreto.jpg",
  type: "image/jpeg", width: 800, height: 800,
  alt: "Amigo Secreto con Luna y su gorro navideño",
};
export const metadata: Metadata = {
  title: { absolute: title }, description, robots: { index: false, follow: false }, referrer: "no-referrer",
  alternates: { canonical: "/amigo-secreto" },
  icons: { icon: preview.url, apple: preview.url },
  openGraph: { type: "website", title, description, url, siteName: title, locale: "es_CL", images: [preview] },
  twitter: { card: "summary", title, description, images: [preview] },
};
export const viewport: Viewport = { themeColor: "#004327" };

export default function Page() {
  return <div className={`santa ${display.variable} ${script.variable}`} lang="es-CL"><SecretSanta /></div>;
}
