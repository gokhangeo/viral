import type { Metadata } from "next";
import { headers } from "next/headers";
import "./globals.css";

export async function generateMetadata(): Promise<Metadata> {
  const requestHeaders = await headers();
  const host = requestHeaders.get("x-forwarded-host") || requestHeaders.get("host") || "localhost:3000";
  const protocol = requestHeaders.get("x-forwarded-proto") || (host.startsWith("localhost") ? "http" : "https");
  const origin = `${protocol}://${host}`;
  const title = "VİRAL — Günün Sosyal Medya Gündemi";
  const description = "Türkiye'nin güncel YouTube videoları, gündem radarı ve önemli gelişmeleri tek hızlı akışta.";
  return {
    title,
    description,
    manifest: "/manifest.json",
    icons: { icon: "/favicon.svg", shortcut: "/favicon.svg" },
    openGraph: { title: "VİRAL — Bugün internette neler patladı?", description, type: "website", locale: "tr_TR", url: origin, images: [{ url: `${origin}/og.png`, width: 1732, height: 909, alt: "VİRAL sosyal medya gündem merkezi" }] },
    twitter: { card: "summary_large_image", title, description, images: [`${origin}/og.png`] },
  };
}

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="tr"><body>{children}</body></html>;
}
