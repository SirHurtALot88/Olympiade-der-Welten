import type { PrismaClient } from "@prisma/client";
import { dailyRunDue } from "../dailyRun";
import { sendPushToAll } from "../push/send";
import { applyReportToState, buildMorningReport } from "./morning";
import { loadMorningInput } from "./load";
import { loadMorningSettings, loadMorningState, saveLastReport, saveMorningState } from "./store";

export interface MorningRunResult {
  ran: boolean;
  entries: number;
  pushed: boolean;
}

/**
 * Einmal am Tag zur eingestellten Berliner Stunde (Voreinstellung 8 Uhr): Bericht rechnen, für die Seite „Heute“ speichern,
 * ein Push „LEC heute“ mit der Zusammenfassung (ohne Einträge kein Push). Der Tag des Laufs wird vor dem Versand gemerkt,
 * damit ein Neustart nichts doppelt schickt. Außerhalb der Stunde passiert nichts (also auch kein Bericht gleich nach dem Deploy).
 * Aufgerufen im kurzen Takt aus `instrumentation-node.ts`.
 */
export async function runMorningReport(prisma: PrismaClient, now: Date = new Date(), send?: Parameters<typeof sendPushToAll>[2]): Promise<MorningRunResult> {
  const settings = await loadMorningSettings(prisma);
  // Erst die billige Prüfung, die teure Rechnung nur im Lauf.
  const d = dailyRunDue(now, (await loadMorningState(prisma)).lastRunDay, settings.hour);
  if (!d.due) return { ran: false, entries: 0, pushed: false };
  const { input, today, state } = await loadMorningInput(prisma, now, { useState: true });

  // Zuerst den Tag merken (kein Doppelversand), dann senden.
  await saveMorningState(prisma, { ...state, lastRunDay: today });
  const report = buildMorningReport(input, today);
  const nextState = applyReportToState(state, report, today);

  let pushed = false;
  if (report.entries.length > 0) {
    const res = await sendPushToAll(prisma, { title: "LEC heute", body: report.summary, url: "/heute", tag: "lec-heute" }, send).catch(() => ({ sent: 0, removed: 0, failed: 0 }));
    pushed = res.sent > 0;
  }
  await saveLastReport(prisma, { day: today, at: now.toISOString(), summary: report.summary, entries: report.entries, pushed });
  await saveMorningState(prisma, nextState);

  // Marktwert-Sprünge, die jetzt im Bericht standen: Sperre von 7 Tagen je Artikel (wie bei der Einzelmeldung).
  const moved = report.entries.filter((e) => e.kind === "markt").map((e) => e.key.slice("markt:".length));
  if (moved.length > 0) await prisma.article.updateMany({ where: { id: { in: moved } }, data: { priceAlertAt: now } });

  return { ran: true, entries: report.entries.length, pushed };
}
