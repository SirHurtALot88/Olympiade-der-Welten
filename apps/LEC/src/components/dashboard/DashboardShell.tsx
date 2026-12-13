"use client";

import type { Startseite } from "@/lib/dashboard/startseite";
import { AppShell } from "@/components/shell/AppShell";
import { DashboardBlocks } from "./DashboardBlocks";
import { TASKS } from "@/lib/dashboard/tasks";

interface Props {
  data: Startseite;
}

/** Startseite; alle Zahlen kommen fertig vom Server (`baueStartseite`), damit nicht das ganze Sortiment an den Browser geht. */
export function DashboardShell({ data }: Props) {
  const counts = data.counts;

  return (
    <AppShell
      title="Dashboard"
      subtitle="Was heute zu tun ist, was läuft und was Kapital bindet"
      footer={
        <>
          <span>
            Datenbasis: {data.cardArticleCount} Kartenartikel · Billbee 30/90/365T/Lebenszeit ·
            eBay-Report
          </span>
          <span>Alle Zahlen serverseitig aus den importierten Exporten berechnet.</span>
        </>
      }
    >
      <nav className="today-row" aria-label="Heute zu tun">
        <b>Heute</b>
        {TASKS.filter((t) => t.key !== "alle").map((t) => (
          <a key={t.key} href={`/sortiment?aufgabe=${t.key}`} className={`today-chip${counts[t.key] > 0 ? " todo" : " zero"}`} title={t.hint}>
            {t.label} <i>{counts[t.key] > 0 ? counts[t.key].toLocaleString("de-DE") : "✓"}</i>
          </a>
        ))}
      </nav>

      <DashboardBlocks data={data} />
    </AppShell>
  );
}
