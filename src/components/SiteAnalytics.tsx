"use client";

import { usePathname } from "next/navigation";
import Script from "next/script";
import { Analytics } from "@vercel/analytics/next";

const GA_MEASUREMENT_ID = "G-KZ0R9BG6N5";

export function SiteAnalytics() {
  if (usePathname() === "/amigo-secreto") return null;
  return (
      <>
        <Script
          src={`https://www.googletagmanager.com/gtag/js?id=${GA_MEASUREMENT_ID}`}
          // ga-init queues events in dataLayer while this network-heavy script loads.
          strategy="lazyOnload"
        />
        <Script id="ga-init" strategy="afterInteractive">
          {`
            window.dataLayer = window.dataLayer || [];
            function gtag(){dataLayer.push(arguments);}
            gtag('js', new Date());
            gtag('config', '${GA_MEASUREMENT_ID}', {
              page_location: window.location.origin + window.location.pathname
            });
          `}
        </Script>
        <Analytics />
      </>
  );
}
