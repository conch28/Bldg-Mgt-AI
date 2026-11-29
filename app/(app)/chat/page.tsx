import { redirect } from "next/navigation";
import { requireRole } from "@/lib/auth";

// The helpdesk chat and Ask AI are now one helper: it answers questions, checks balances, files repairs and books things.
export default async function ChatPage() {
  await requireRole("OWNER");
  redirect("/ask");
}
