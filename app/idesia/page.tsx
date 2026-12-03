import { redirect } from "next/navigation";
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

export default function Idesia() {
  if (!demoMode()) redirect("/login");
  return <IdesiaDemo />;
}
