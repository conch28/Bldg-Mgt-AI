import LoginForm from "./LoginForm";
import { demoMode } from "@/lib/env";

export const dynamic = "force-dynamic";
export default async function Login(
  props: { searchParams: Promise<{ client?: string; callbackUrl?: string }> }
) {
  const searchParams = await props.searchParams;
  // /login?client=ncc, pax or bcda opens straight onto that client's sustainability demo.
  const client = ["ncc", "pax", "bcda"].includes(searchParams.client ?? "") ? searchParams.client : undefined;
  return <LoginForm demo={demoMode()} client={client} next={searchParams.callbackUrl} />;
}
