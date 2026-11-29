/**
 * Supplier bills: who approves the payment (same peso limits as purchases), how much tax to withhold,
 * and the BIR 2307 each supplier gets. Rates follow BIR RR 2-98 as amended (RR 11-2018); the accountant
 * confirms each supplier's rate once, when the supplier is set up.
 */
import type { Role } from "@prisma/client";
import { LIMITS } from "./procurement";
import { peso } from "./format";

export const CATEGORIES = {
  SERVICES: { label: "Services or contractor (repairs, security, cleaning agencies)", rate: 0.02, atc: "WC120 / WI120" },
  PROFESSIONAL: { label: "Professional fees (lawyer, auditor, engineer)", rate: 0.1, atc: "WC011 / WI011" },
  RENTAL: { label: "Rent of equipment or space", rate: 0.05, atc: "WC100 / WI100" },
  GOODS: { label: "Goods and supplies", rate: 0, atc: "none (only for top withholding agents)" },
  UTILITIES: { label: "Utilities (Meralco, water, internet)", rate: 0, atc: "none" },
} as const;
export type Category = keyof typeof CATEGORIES;
export const isCategory = (c: string): c is Category => c in CATEGORIES;

/** Tax base excludes 12% VAT when the supplier is VAT-registered. Returns pesos rounded to centavos. */
export function withholding(amount: number, category: Category, vendorVat: boolean, rate = CATEGORIES[category].rate) {
  const base = vendorVat ? amount / 1.12 : amount;
  const ewt = Math.round(base * rate * 100) / 100;
  return { base: Math.round(base * 100) / 100, rate, ewt, netPay: Math.round((amount - ewt) * 100) / 100 };
}

export type BillApproval = { id: string; name: string; role: Role; at: string };
export const billApprovals = (b: { approvals: unknown }) => (Array.isArray(b.approvals) ? (b.approvals as BillApproval[]) : []);

/** Same limits as purchases: manager up to ₱10k; manager + 1 board member (the treasurer) up to ₱50k; 2 board members above. */
export function payRule(amount: number) {
  if (amount <= LIMITS.manager) return { manager: 1, board: 0, label: `Up to ${peso(LIMITS.manager)}: the manager approves` };
  if (amount <= LIMITS.board1) return { manager: 1, board: 1, label: `${peso(LIMITS.manager + 1)} to ${peso(LIMITS.board1)}: manager + 1 board member (Finance & audit committee)` };
  return { manager: 0, board: 2, label: `Over ${peso(LIMITS.board1)}: 2 board members` };
}
export function billProgress(b: { amount: unknown; approvals: unknown }) {
  const rule = payRule(Number(b.amount));
  const a = billApprovals(b);
  const mgr = a.filter((x) => x.role === "MANAGER" || x.role === "ADMIN").length, brd = a.filter((x) => x.role === "BOARD").length;
  const needs = [rule.manager > mgr ? "the manager" : null, rule.board > brd ? (rule.board - brd === 2 ? "2 board members" : "1 board member") : null].filter(Boolean) as string[];
  return { rule, mgr, brd, done: mgr >= rule.manager && brd >= rule.board, needs };
}
export function canApproveBill(b: { status: string; enteredBy: string; amount: unknown; approvals: unknown }, user: { id: string; name: string; role: Role }): { ok: boolean; why?: string } {
  if (b.status !== "FOR_APPROVAL") return { ok: false, why: "Not waiting for approval." };
  if (b.enteredBy === user.name) return { ok: false, why: "You entered this bill, so someone else approves it." };
  if (billApprovals(b).some((a) => a.id === user.id)) return { ok: false, why: "You already approved this." };
  const { rule, mgr, brd } = billProgress(b);
  if ((user.role === "MANAGER" || user.role === "ADMIN") && mgr < rule.manager) return { ok: true };
  if (user.role === "BOARD" && brd < rule.board) return { ok: true };
  return { ok: false, why: user.role === "BOARD" ? "No board approval needed at this amount." : "Waiting for the board." };
}
