"use client";

import { useState } from "react";
import { AppShell } from "@/components/shell/AppShell";
import { ImportHistoryCard, type ImportBatchRow } from "./ImportHistoryCard";
import { ImageSyncCard } from "./ImageSyncCard";
import { BillbeeSyncCard } from "./BillbeeSyncCard";
import { EbayApiCard } from "./EbayApiCard";
import { KampagnenCheckCard } from "./KampagnenCheckCard";
import { MeldungenCard } from "./MeldungenCard";
import { WidgetCard } from "./WidgetCard";
import { AgentTokenCard } from "./AgentTokenCard";
import { AktualisierenCard } from "./AktualisierenCard";
import { EbayAktionCard } from "./EbayAktionCard";
import { PortoCard } from "./PortoCard";
import { EinkaufTabelleCard } from "./EinkaufTabelleCard";
import { ProtokollCard } from "./ProtokollCard";
import type { LaufJson, LaufUebersicht } from "@/lib/protokoll/lesen";
import { EINSTELLUNGS_TEILE, type EinstellungsTeil } from "@/lib/einstellungsTeile";

export type ImportBatchJson = Omit<ImportBatchRow, "createdAt" | "windowFrom" | "windowTo"> & { createdAt: string; windowFrom: string | null; windowTo: string | null };

interface Props {
  teil: Exclude<EinstellungsTeil, "kosten">;
  authEnabled: boolean;
  importBatches: ImportBatchJson[];
  protokoll: { uebersicht: LaufUebersicht[]; zeilen: LaufJson[] };
}

/**
 * Einstellungen ohne die Kostensätze, je Unterseite ein Thema (Review 13.12.2026: vorher eine Seite von rund 6.000 px).
 * Zweispaltig, damit auf breiten Schirmen nichts untereinander gestapelt wird.
 */
export function EinstellungenTeil({ teil, authEnabled, importBatches, protokoll }: Props) {
  const t = EINSTELLUNGS_TEILE[teil];
  if (teil === "protokoll") {
    return (
      <AppShell title={`Einstellungen · ${t.label}`} subtitle={t.untertitel}>
        <ProtokollCard uebersicht={protokoll.uebersicht} zeilen={protokoll.zeilen} />
      </AppShell>
    );
  }
  return (
    <AppShell title={`Einstellungen · ${t.label}`} subtitle={t.untertitel}>
      <section className="einst-spalten">
        {teil === "zugaenge" && (
          <>
            <BillbeeSyncCard />
            <EbayApiCard />
            <KampagnenCheckCard />
            <KontoCard authEnabled={authEnabled} />
          </>
        )}
        {teil === "porto" && (
          <>
            <PortoCard />
            <EbayAktionCard />
            <EinkaufTabelleCard />
          </>
        )}
        {teil === "meldungen" && (
          <>
            <MeldungenCard />
            <WidgetCard />
            <AgentTokenCard />
          </>
        )}
        {teil === "daten" && (
          <>
            <AktualisierenCard />
            <ImportHistoryCard batches={importBatches} />
            <ImageSyncCard />
          </>
        )}
      </section>
    </AppShell>
  );
}

function KontoCard({ authEnabled }: { authEnabled: boolean }) {
  const [loggingOut, setLoggingOut] = useState(false);
  async function handleLogout() {
    setLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      window.location.href = "/login";
    } finally {
      setLoggingOut(false);
    }
  }
  return (
    <div className="card" style={{ padding: "15px 16px 16px" }}>
      <div style={{ fontSize: 12.5, fontWeight: 700, marginBottom: 10 }}>Konto</div>
      <div style={{ fontSize: 12.5, color: "var(--muted)", marginBottom: 12 }}>
        Zugangsschutz:{" "}
        <span className={authEnabled ? "up" : undefined} style={{ fontWeight: 600 }}>
          {authEnabled ? "aktiv" : "deaktiviert (Entwicklung)"}
        </span>
      </div>
      {authEnabled && (
        <button type="button" className="chip c-crit" disabled={loggingOut} onClick={handleLogout} style={{ padding: "8px 16px" }}>
          {loggingOut ? "Abmelden …" : "Abmelden"}
        </button>
      )}
    </div>
  );
}
