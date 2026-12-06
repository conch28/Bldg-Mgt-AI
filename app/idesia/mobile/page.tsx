import { redirect } from "next/navigation";
import { demoMode } from "@/lib/env";
import IdesiaDemo from "@/components/idesia/IdesiaDemo";

// Same Idesia demo, opened straight in the Mobile layout (tabs at the top). Share this link to force the phone view.
export const metadata = {
  title: "Idesia Dasmariñas · Mobile · Anabuki × Property Mgt AI",
  description: "Concept demo, phone layout: AI community management for Idesia Dasmariñas, in English and Japanese. Sample data.",
  applicationName: "Idesia demo", appleWebApp: { title: "Idesia demo" },
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";

export default function IdesiaMobile() {
  if (!demoMode()) redirect("/login");
  const googleKey = process.env.GOOGLE_MAPS_API_KEY || process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY || undefined;
  return <IdesiaDemo googleKey={googleKey} forceMobile />;
}
