import Link from "next/link";
import { prisma } from "@/lib/db/client";
import { dayKey } from "@/lib/orders/days";
import { openFilings } from "@/lib/tax/quarter";
import { loadFiled } from "@/lib/tax/load";
import { loadUstRegel } from "@/lib/forecast/store";
import { STANDARD_UST_REGEL } from "@/lib/tax/zahlung";

const dmy = (d: string) => `${d.slice(8, 10)}.${d.slice(5, 7)}.${d.slice(0, 4)}`;

/** Hinweis auf fällige Umsatzsteuer-Voranmeldungen (ab dem 1. nach Quartalsende bis „abgegeben“). */
export async function TaxDueBanner() {
  const regel = await loadUstRegel(prisma).catch(() => STANDARD_UST_REGEL);
  const open = openFilings(dayKey(new Date().toISOString()), await loadFiled(prisma).catch(() => ({})), regel);
  if (open.length === 0) return null;
  return (
    <div className={`tax-banner${open.some((o) => o.overdue) ? " crit" : ""}`}>
      {open.map((o) => (
        <span key={o.key}>
          Umsatzsteuer-Voranmeldung {o.label} {o.overdue ? "war fällig am" : "fällig bis"} <b>{dmy(o.due)}</b>.{" "}
        </span>
      ))}
      <Link href="/steuer">Zum Steuer-Reiter</Link>
    </div>
  );
}
