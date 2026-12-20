import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { demoMode } from "@/lib/env";
import IdesiaDemo from "@/components/idesia/IdesiaDemo";

// Share link for the Idesia concept demo (Anabuki brand, powered by Property Mgt AI).
// Pure sample data with no sign-in at all, so there is nothing to tap through and no password anywhere.
export const metadata = {
  title: "Idesia Dasmariñas · Anabuki × Property Mgt AI",
  description: "Concept demo: AI community management for Idesia Dasmariñas, in English and Japanese. Sample data.",
  applicationName: "Idesia demo", appleWebApp: { title: "Idesia demo" },
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";

export default async function Idesia() {
  if (!demoMode()) redirect("/login");
  // Optional Google Photorealistic 3D Tiles flyover (same key as the city map). Without it the page opens on our model.
  const googleKey = process.env.GOOGLE_MAPS_API_KEY || process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY || undefined;
  // Phones open in the Mobile layout (tabs at the top); the Desktop / Mobile switch beside the language switch changes it.
  const phone = /Mobi|iPhone|Android/i.test((await headers()).get("user-agent") ?? "");
  return <IdesiaDemo googleKey={googleKey} phone={phone} />;
}
