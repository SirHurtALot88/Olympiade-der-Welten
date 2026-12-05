import Link from "next/link";
import { prisma } from "@/lib/db/client";
import { dayKey } from "@/lib/orders/days";
import { openFilings, quarterLabel } from "@/lib/tax/quarter";
import { loadFiled } from "@/lib/tax/load";
import { loadUstRegel } from "@/lib/forecast/store";

const dmy = (d: string) => `${d.slice(8, 10)}.${d.slice(5, 7)}.${d.slice(0, 4)}`;

/** Hinweis auf fällige Umsatzsteuer-Voranmeldungen (ab dem 1. nach Quartalsende bis „abgegeben“). */
export async function TaxDueBanner() {
  const regel = await loadUstRegel(prisma).catch(() => ({ dfv: false }));
  const open = openFilings(dayKey(new Date().toISOString()), await loadFiled(prisma).catch(() => ({})), regel.dfv);
  if (open.length === 0) return null;
  return (
    <div className={`tax-banner${open.some((o) => o.overdue) ? " crit" : ""}`}>
      {open.map((o) => (
        <span key={`${o.id.year}-${o.id.q}`}>
          Umsatzsteuer-Voranmeldung {quarterLabel(o.id)} {o.overdue ? "war fällig am" : "fällig bis"} <b>{dmy(o.due)}</b>.{" "}
        </span>
      ))}
      <Link href="/steuer">Zum Steuer-Reiter</Link>
    </div>
  );
}
