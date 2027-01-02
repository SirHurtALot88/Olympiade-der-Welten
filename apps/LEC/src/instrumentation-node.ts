/**
 * Hintergrund-Jobs beim Serverstart (nur Produktion, nur Node-Runtime, siehe
 * instrumentation.ts): Kartenbilder und aktuelle VK-Preise aus dem eBay-Shop (src/lib/images/)
 * sowie Cardmarket-Marktwerte (src/lib/market/). Chris pflegt in der App nichts von Hand —
 * die Daten kommen von selbst.
 */
import { aktiviereWal, prisma, resolveImageDir, walKuerzen } from "./lib/db/client";
import { startImageSync } from "./lib/images/runner";
import { marketSyncStale, startMarketSync } from "./lib/market/runner";
import { FULL_SYNC_HOUR, fullSyncStale, startBillbeeSync } from "./lib/billbee/runner";
import { runStockReconcile, triggerOrderSync } from "./lib/billbee/webhookRun";
import { wartendeBestellungen } from "./lib/tax/orderTax";
import { berlinDayAndHour, dailyRunDue, startLaufTag } from "./lib/dailyRun";
import { gefragtStand, startGefragtSync } from "./lib/reorder/gefragtSync";
import { runMorningReport } from "./lib/report/run";
import { runAdsSyncIfDue } from "./lib/ebay/adsSync";
import { runAngeboteAbgleichIfDue } from "./lib/ebay/angeboteAbgleich";
import { runWeekSyncIfDue } from "./lib/ads/weekSync";
import { runAnzeigenAutomatikIfDue } from "./lib/ads/anzeigenAutomatik";
import { runTrashRegelIfDue } from "./lib/ads/trashRegel";
import { spartestAutostart } from "./lib/experiments/spartest";
import { applyEndedFromStoredReport } from "./lib/traffic/endedApply";
import { rankingJobs } from "./lib/ranking/widget";
import { warmPurchaseSheet } from "./lib/orders/purchaseSheet";
import { steuerTakt } from "./lib/tax/steuerTakt";
import { abschlussLauf } from "./lib/cache/nachtlauf";
import { beendeteAuslisten } from "./lib/ebay/beendeteAuslisten";
import { protokolliere } from "./lib/protokoll/lauf";
import { repariereHaengende } from "./lib/einstellen/entwuerfe";
import { starteSpeicherTakt } from "./lib/speicher/verlauf";
import { starteLadezeitMessung } from "./lib/speicher/ladezeiten";
import { erkenneErstattungen } from "./lib/orders/erstattungDb";
import { autoLauf } from "./lib/verkaeufe/autoLauf";

const HOUR_MS = 60 * 60 * 1000;

// Bilder und aktuelle Angebotspreise aus dem eBay-Shop: alle 6 Stunden (ein Lauf dauert gut
// anderthalb Minuten, 35 Shopseiten mit Pause; er laedt nur, was fehlt oder sich geaendert hat).
// Cardmarket erneuert seine Preisliste einmal am Tag.
function runShop() {
  startImageSync(prisma, resolveImageDir());
}

if (process.env.NODE_ENV === "production") {
  // Arbeitsspeicher je Hintergrundlauf messen (Chris 28.12.2026), sichtbar unter GET /api/speicher.
  starteSpeicherTakt();
  // Ladezeit je Seite und Schnittstelle (Chris 29.12.2026), ebenfalls unter GET /api/speicher.
  void starteLadezeitMessung().catch(() => undefined);
  void aktiviereWal()
    .then((m) => console.log(`[db] Journal-Modus: ${m}`))
    .catch((e: unknown) => console.error("[db] WAL nicht aktiviert:", e));
  // Hängende „sendet“-Einträge (Deploy mitten im Einstellen): nach dem Start sofort und danach alle 2 Minuten mit eBay abgleichen (nie doppelt anlegen,
  // der Entwurf hat eine feste UUID). Chris 29.12.: sie sollen sich selbst lösen, nicht erst beim Öffnen der Seite.
  setTimeout(() => void repariereHaengende(prisma, fetch, new Date(), 0).catch(() => 0), 20_000);
  setInterval(() => void repariereHaengende(prisma).catch(() => 0), 2 * 60_000);
  // Kurz warten, bis der Server steht (Migrationen laufen schon vorher in start-hosted.sh).
  setTimeout(() => {
    // Billbee-Vollabruf beim Start nur, wenn der letzte länger als 20 Stunden her ist (sonst reicht der nächtliche Lauf).
    void fullSyncStale(prisma)
      .then((stale) => (stale ? startBillbeeSync(prisma) : false))
      .catch(() => undefined);
    runShop();
    // Marktwerte beim Start nur, wenn der letzte Lauf über 20 Stunden her ist oder scheiterte (sonst reicht der Lauf um 0 Uhr; spart die Speicherspitze nach jedem Update).
    void marketSyncStale(prisma)
      .then((stale) => (stale ? startMarketSync(prisma) : false))
      .catch(() => undefined);
    // Beendete Angebote aus dem zuletzt gespeicherten Traffic-Bericht (einmal je Bericht), weil der eBay-Shop-Abruf mit HTTP 403 scheitert.
    void protokolliere(prisma, "beendete-angebote", () => applyEndedFromStoredReport(prisma), {
      nichtsGetan: (r) => r === null || (r.ended === 0 && r.relisted === 0 && !r.skipped),
      ergebnis: (r) => (r ? `${r.ended} beendet, ${r.relisted} wieder gelistet${r.skipped ? ` (${r.skipped})` : ""}` : null),
    });
  }, 60_000);
  setInterval(runShop, 6 * HOUR_MS);
  // Voller Billbee-Abruf (Artikelstamm und ganze Bestellhistorie) einmal am Tag um 4 Uhr Berliner Zeit (Chris 08.12.2026);
  // Bestellungen und Bestand der bestellten Artikel kommen alle 10 Minuten über den kompakten Abruf.
  let billbeeDay: string | null = startLaufTag(new Date(), FULL_SYNC_HOUR);
  setInterval(() => {
    const d = dailyRunDue(new Date(), billbeeDay, FULL_SYNC_HOUR);
    if (d.due) {
      billbeeDay = d.day;
      void startBillbeeSync(prisma);
    }
  }, 5 * 60_000);
  // Einkauf aus Chris' Dropbox-Tabelle: gleich beim Start und alle 30 Minuten vorladen, damit „Woche und Monat“ nie auf Dropbox wartet.
  // Im Protokoll nur Fehler (alle 30 Minuten ein Erfolg würde die Tabelle füllen).
  const einkaufLauf = () => void protokolliere(prisma, "einkauf", () => warmPurchaseSheet(prisma), { nichtsGetan: () => true });
  einkaufLauf();
  setInterval(einkaufLauf, 30 * 60_000);
  // Sicherheitsnetz fuer den Billbee-Webhook: alle 10 Minuten nur die neuesten Bestellungen (ein einziger Abruf), samt Meldung aufs Handy.
  setInterval(() => triggerOrderSync(prisma, { followUpMs: null }), 10 * 60_000);
  // Bestellung schon von eBay da, Billbee hat sie noch nicht (Chris 01.01.2027): jede Minute bei Billbee nachfragen, damit die Steuerart sofort gesetzt wird.
  setInterval(() => void wartendeBestellungen(prisma).then((w) => (w.length > 0 ? triggerOrderSync(prisma, { followUpMs: null }) : undefined)).catch(() => undefined), 60_000);
  // Bestand aller Artikel stündlich mit Billbee abgleichen (Chris 14.12.2026: nach Verkäufen blieb in LEC 1 oder 2 stehen, in Billbee/eBay war es 0).
  setTimeout(() => void runStockReconcile(prisma), 3 * 60_000).unref?.();
  setInterval(() => void runStockReconcile(prisma), HOUR_MS);
  // Cardmarket-Marktwerte einmal am Tag um 0 Uhr Berliner Zeit (Chris, 28.11.): ein kurzer Takt prueft, ob die Stunde 0 laeuft und heute noch kein Lauf war.
  let marketDay: string | null = startLaufTag(new Date(), 0);
  setInterval(() => {
    const d = dailyRunDue(new Date(), marketDay);
    if (d.due) {
      marketDay = d.day;
      startMarketSync(prisma);
    }
  }, 5 * 60_000);
  // Einkauf-Radar „Gefragt und fehlt“ (Chris 13.12.2026): YGOPRODeck (Aufrufe, deutsche Namen) plus Cardmarket-Trend einmal pro Nacht um 1 Uhr Berliner Zeit,
  // nie 6 bis 9 Uhr. Beim Start nur, wenn die Tabelle leer oder über 20 Stunden alt ist. YGOPRODeck wird nie je Seitenaufruf abgerufen.
  setTimeout(() => {
    const h = berlinDayAndHour(new Date()).hour;
    if (h >= 6 && h <= 8) return;
    void gefragtStand(prisma)
      .then((stand) => (!stand || Date.now() - stand.getTime() > 20 * HOUR_MS ? startGefragtSync(prisma) : false))
      .catch(() => undefined);
  }, 5 * 60_000);
  let gefragtDay: string | null = startLaufTag(new Date(), 1);
  setInterval(() => {
    const d = dailyRunDue(new Date(), gefragtDay, 1);
    if (d.due) {
      gefragtDay = d.day;
      void startGefragtSync(prisma).catch(() => undefined);
    }
  }, 5 * 60_000);
  // Differenzbesteuerung ab 01.01.2027: Stichtag festschreiben und Steuerart der Bestellungen setzen (vorher ohne Wirkung).
  // Im Protokoll nur Läufe, die etwas getan haben, und Fehler.
  setInterval(
    () =>
      void protokolliere(prisma, "steuer", () => steuerTakt(prisma), {
        nichtsGetan: (r) => r === null || r.skipped != null || (r.zugeteilt === 0 && r.gesetzt === 0 && r.storniert === 0 && r.fehler === 0),
        fehlerAus: (r) => (r && r.fehler > 0 ? `${r.fehler} Bestellungen mit Fehler bei der Steuerart` : null),
        ergebnis: (r) => (r ? `${r.zugeteilt} zugeteilt, ${r.gesetzt} gesetzt, ${r.storniert} storniert` : null),
      }),
    5 * 60_000
  );
  // Abgeschlossene Monate und Quartale (Bestellungen, Steuer) einfrieren (Review 13.12.2026, Ladezeit): Bestellungen und Steuer lesen sie aus dem Zwischenspeicher
  // und rechnen live nur den laufenden Monat bzw. das laufende Quartal. Nachts um 5 Uhr Berliner Zeit alles neu; zwei Minuten nach dem Start nur Fehlendes ergänzen.
  setTimeout(() => void protokolliere(prisma, "abschluss", () => abschlussLauf(prisma, { neu: false }), { ergebnis: (r) => `${r.monate} Monate, ${r.steuerJahre} Steuerjahre (Vorwärmen)` }), 2 * 60_000);
  let abschlussDay: string | null = startLaufTag(new Date(), 5);
  setInterval(() => {
    const d = dailyRunDue(new Date(), abschlussDay, 5);
    if (d.due) {
      abschlussDay = d.day;
      void protokolliere(prisma, "abschluss", () => abschlussLauf(prisma, { neu: true }), { ergebnis: (r) => `${r.monate} Monate, ${r.steuerJahre} Steuerjahre (Nachtlauf)` });
      // WAL-Datei kürzen (Chris 24.12.2026, Speicher): nichts wird gelöscht, die Daten wandern nur in die Hauptdatei.
      void protokolliere(prisma, "wal-kuerzen", () => walKuerzen(prisma), {
        ergebnis: (r) => (r.busy ? "WAL nicht gekürzt (Datenbank gerade belegt), nächste Nacht erneut" : `${r.seiten} Seiten übernommen`),
      });
      // Bei eBay beendete Artikel mit Bestand zum Auslisten vormerken (Chris 15.12.2026), nichts löschen.
      void protokolliere(prisma, "auslisten", () => beendeteAuslisten(prisma), {
        ergebnis: (r) => `${r.vorgemerkt} beendete Artikel vorgemerkt${r.uebersprungen ? ` (${r.uebersprungen})` : ""}`,
      });
    }
  }, 5 * 60_000);
  // Umsatz und Verkaufskosten des laufenden Monats (bis gestern) von eBay in „eBay Verkäufe“ (Chris 02.01.2027), jeden Morgen um 6 Uhr Berliner Zeit;
  // in den ersten 7 Tagen auch der Vormonat noch einmal (eBay bucht nach). Handwerte bleiben unberührt.
  let verkaeufeAutoDay: string | null = startLaufTag(new Date(), 6);
  setInterval(() => {
    const d = dailyRunDue(new Date(), verkaeufeAutoDay, 6);
    if (d.due) {
      verkaeufeAutoDay = d.day;
      void protokolliere(prisma, "ebay-verkaeufe-auto", () => autoLauf(prisma), {
        nichtsGetan: (r) => r.monate.length === 0,
        ergebnis: (r) => r.monate.map((m) => `${m.monat}: ${m.b.toFixed(0)} € Umsatz, ${m.c.toFixed(0)} € Kosten bis ${m.standBis}`).join("; "),
      });
    }
  }, 5 * 60_000);
  // Nach einem Start ohne bisherigen Lauf (oder länger als 20 Stunden her) einmal nachholen.
  setTimeout(() => {
    void import("./lib/verkaeufe/autoLauf").then(async ({ ladeAutoDaten }) => {
      const daten = await ladeAutoDaten(prisma);
      const neuester = Object.values(daten).map((a) => a.at).sort().pop();
      if (!neuester || Date.now() - Date.parse(neuester) > 20 * HOUR_MS) {
        await protokolliere(prisma, "ebay-verkaeufe-auto", () => autoLauf(prisma), { nichtsGetan: (r) => r.monate.length === 0 });
      }
    }).catch(() => undefined);
  }, 3 * 60_000);
  // Morgenbericht "LEC heute" (Paket P3): ein kurzer Takt prüft, ob die eingestellte Stunde läuft und heute noch kein Bericht war.
  setInterval(
    () => void protokolliere(prisma, "morgenbericht", () => runMorningReport(prisma), { nichtsGetan: (r) => !r.ran, ergebnis: (r) => `${r.entries} Einträge${r.pushed ? ", Meldung gesendet" : ""}` }),
    5 * 60_000
  );
  // Anzeigenzahlen über die eBay-Schnittstelle (P8b): stündlich prüfen, ob etwas fällig ist (Artikelzahlen 90 Tage täglich nachts, nie 6 bis 9 Uhr; Anzeigen-Schnappschuss 14 Tage alle 14 Tage; nur wenn verbunden).
  setInterval(
    () =>
      void protokolliere(prisma, "anzeigen-zahlen", () => runAdsSyncIfDue(prisma), {
        nichtsGetan: (r) => r === null,
        fehlerAus: (r) => (r && !r.ok ? r.error ?? "Abruf fehlgeschlagen" : null),
        ergebnis: () => "Anzeigenzahlen geholt",
      }),
    HOUR_MS
  );
  // Aktive eBay-Angebote direkt aus eBay (Chris 15.12.2026): Preis, Aktionspreis, Nummer, Status für alle Artikel. Nur lesen, etwa 10 Aufrufe je Lauf.
  // Kurz nach dem Start einmal (damit nach einem Update sofort alle Preise stimmen), danach stündlich.
  const angeboteLauf = () => void protokolliere(prisma, "angebote-abgleich", () => runAngeboteAbgleichIfDue(prisma), {
    nichtsGetan: (r) => r === null,
    fehlerAus: (r) => (r && !r.ok ? r.error : null),
    ergebnis: () => "Angebote abgeglichen",
  });
  setTimeout(angeboteLauf, 3 * 60_000);
  setInterval(angeboteLauf, HOUR_MS);
  // eBay-Erstattungen (Chris 29.12.2026): stündlich aus der Finances-Schnittstelle, nur lesend bei eBay. Im Protokoll nur Läufe mit Neuem und Fehler.
  const erstattungLauf = () => void protokolliere(prisma, "erstattungen", () => erkenneErstattungen(prisma), {
    nichtsGetan: (r) => r.neu === 0 && r.geaendert === 0 && r.zurueckgeholt === 0,
    ergebnis: (r) => `${r.neu} neu, ${r.geaendert} geändert, ${r.zurueckgeholt} zurückgeholt, ${r.offen} Grund offen`,
  });
  setTimeout(erstattungLauf, 6 * 60_000);
  setInterval(erstattungLauf, HOUR_MS);
  // Wochen-Tracking der Anzeigen (Chris 12.12.2026): stündlich prüfen, ob eine abgeschlossene Woche (Mo bis So) fehlt; geholt wird nur nachts (Berliner Stunde 2 bis 5, nie 6 bis 9 Uhr), höchstens 4 Wochen zurück, nur lesen.
  setInterval(
    () =>
      void protokolliere(prisma, "anzeigen-wochen", () => runWeekSyncIfDue(prisma), {
        nichtsGetan: (r) => r === null || (r.ok && r.saved.length === 0),
        fehlerAus: (r) => (r && !r.ok ? r.error ?? "Abruf fehlgeschlagen" : null),
        ergebnis: (r) => (r ? `${r.saved.length} Woche${r.saved.length === 1 ? "" : "n"} gespeichert` : null),
      }),
    HOUR_MS
  );
  // Sätze bei eBay setzen (Chris 12.12.2026): stündlich prüfen, ob etwas fällig ist (montags ab 10 Uhr nach der Runde, nachts neue Angebote, nie 6 bis 9 Uhr; nur wenn der Schalter „Automatik bei eBay“ an ist, Voreinstellung aus).
  setInterval(
    () => void protokolliere(prisma, "anzeigen-automatik", () => runAnzeigenAutomatikIfDue(prisma), {
        nichtsGetan: (r) => r === null,
        fehlerAus: (r) => (r && r.zaehler.fehler > 0 ? `${r.zaehler.fehler} Angebote mit Fehler beim Setzen` : null),
        ergebnis: (r) => (r ? `${r.zaehler.gesetzt + r.zaehler.aktualisiert + r.zaehler.verschoben} Sätze gesetzt, ${r.zaehler.unveraendert} unverändert` : null),
      }),
    HOUR_MS
  );
  // Trash-Regel (Chris 02.01.2027): günstige Karten ohne Verkauf nachts auf 3,99 €; stündlich prüfen, ob etwas fällig ist (2 bis 5 Uhr, einmal je Tag, Schalter an).
  setInterval(
    () => void protokolliere(prisma, "trash-regel", () => runTrashRegelIfDue(prisma), {
        nichtsGetan: (r) => r === null || (r.gesenkt.length === 0 && r.fehler.length === 0),
        fehlerAus: (r) => (r && r.fehler.length > 0 ? `${r.fehler.length} Karten nicht gesenkt: ${r.fehler[0].meldung}` : null),
        ergebnis: (r) => (r ? `${r.gesenkt.length} Karten auf 3,99 € gesenkt` : null),
      }),
    HOUR_MS
  );
  // Renner-Spartest (Chris 15.12.2026, „ab heute eine Woche“): startet einmal von selbst kurz nach dem Start, nur bis 16.12. und nur, wenn es noch keinen gibt.
  setTimeout(() => void spartestAutostart(prisma), 4 * 60_000);
  // Game Ranking (Chris 06.12.2026): Key-Deals der Wishlist alle 12 Stunden, Release-Check samt Handy-Meldung alle 2 Stunden (08 bis 23 Uhr).
  // Der Takt prüft nur, ob etwas fällig ist; rankingJobs entscheidet selbst.
  // Im Protokoll nur Fehler.
  const rankingLauf = () => void protokolliere(prisma, "ranking", () => rankingJobs(prisma), { nichtsGetan: () => true });
  setTimeout(rankingLauf, 3 * 60_000);
  setInterval(rankingLauf, 30 * 60_000);
}
