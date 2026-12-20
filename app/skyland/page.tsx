import QRCode from "qrcode";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { demoMode } from "@/lib/env";
import SkylandDemo from "./SkylandDemo";

// The link to share with the Skyland board: two one-tap choices (unit owner or board), shown inside a phone on laptops.
export const metadata = { title: "Skyland Plaza · app demo", description: "Try the Skyland Plaza resident and board app. One tap, no password.", applicationName: "Skyland demo", appleWebApp: { title: "Skyland demo" } };
export const dynamic = "force-dynamic";

export default async function Skyland(props: { searchParams: Promise<{ embed?: string }> }) {
  const searchParams = await props.searchParams;
  if (!demoMode()) redirect("/login");
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "bldg-mgt-ai.vercel.app";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  const url = `${proto}://${host}/skyland`;
  const qr = await QRCode.toDataURL(url, { margin: 1, width: 360, color: { dark: "#0e2725", light: "#ffffff" } });
  return <SkylandDemo embed={searchParams.embed === "1"} qr={qr} url={url} />;
}
