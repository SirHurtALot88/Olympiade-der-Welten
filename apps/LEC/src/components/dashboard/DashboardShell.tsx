"use client";

import { useMemo } from "react";
import type { DashboardViewModel } from "@/lib/dashboard/viewModel";
import { AppShell } from "@/components/shell/AppShell";
import { DashboardBlocks } from "./DashboardBlocks";
import { TASKS, taskCounts } from "@/lib/dashboard/tasks";
import { capitalByAge } from "@/lib/dashboard/kapitalAlter";
import { findDuplicateGroups } from "@/lib/dashboard/board";

interface Props {
  viewModel: DashboardViewModel;
}


export function DashboardShell({ viewModel }: Props) {
  const age = useMemo(() => capitalByAge(viewModel.sortiment), [viewModel.sortiment]);
  const counts = useMemo(() => taskCounts(viewModel.sortiment, new Set(findDuplicateGroups(viewModel.sortiment).keys())), [viewModel.sortiment]);

  return (
    <AppShell
      title="Dashboard"
      subtitle="Was heute zu tun ist, was läuft und was Kapital bindet"
      footer={
        <>
          <span>
            Datenbasis: {viewModel.totals.cardArticleCount} Kartenartikel · Billbee 30/90/365T/Lebenszeit ·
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

      <DashboardBlocks rows={viewModel.sortiment} moversBad={viewModel.moversBad} age={age} />
    </AppShell>
  );
}
