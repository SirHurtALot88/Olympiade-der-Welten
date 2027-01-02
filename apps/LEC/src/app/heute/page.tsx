import { Suspense, cache, type ReactNode } from "react";
import { AppShell } from "@/components/shell/AppShell";
import { MorningSettingsForm } from "@/components/report/MorningSettingsForm";
import { MorningChecklist, type DoneItem } from "@/components/report/MorningChecklist";
import { CalendarEditor } from "@/components/report/CalendarEditor";
import { HeuteLage } from "@/components/report/HeuteLage";
import { PflichtLeiste } from "@/components/report/PflichtLeiste";
import { MarktListe } from "@/components/report/MarktListe";
import { RennerBlock } from "@/components/report/RennerBlock";
import { MwVerlaufLeiste } from "@/components/report/MwVerlaufLeiste";
import { HeuteArtikelDrawer } from "@/components/report/HeuteArtikel";
import { DashboardBlocks } from "@/components/dashboard/DashboardBlocks";
import { Erklaerung } from "@/components/shell/Erklaerung";
import { BereichFehlerRand, BereichLaden } from "@/components/shell/Bereich";
import { WochenZeile } from "@/components/report/WochenZeile";
import { ladeStartseite } from "@/lib/dashboard/startseiteLoad";
import "@/components/orders/bestellungen.css";
import "@/components/report/heute.css";
import "@/components/report/heute-markt.css";
import "@/components/tax/tax.css";
import { prisma } from "@/lib/db/client";
import { merkeLadezeit } from "@/lib/speicher/ladezeiten";
import { dayKey } from "@/lib/orders/days";
import { liveMorningReport } from "@/lib/report/load";
import { loadHeuteMarkt } from "@/lib/report/heuteMarkt";
import { berechneLage, PFLICHT_ARTEN } from "@/lib/report/marktZeilen";
import { loadLastReport, loadMorningCalendar, loadMorningDone, loadMorningSettings } from "@/lib/report/store";
import { loadBelegquote } from "@/lib/tax/load";
import { BELEGQUOTE, jahresQuote } from "@/lib/tax/belegquote";
import { loadStand, type StandItem } from "@/lib/dashboard/stand";
import { loadOrderList, eur, pct } from "@/lib/orders/view";
import { bestellKennzahlen, wochenVergleich } from "@/lib/orders/overview";

export const dynamic = "force-dynamic";

const dmy = (d: string) => `${d.slice(8, 10)}.${d.slice(5, 7)}.${d.slice(0, 4)}`;
const WOCHENTAG = ["Sonntag", "Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag"];

/**
 * Jeder Bereich lädt für sich (Streaming mit Platzhalter) und hat ein eigenes Fehlerrand (Review 18.12.2026, Nr. 7): ein langsamer oder
 * kaputter Teil hält die Seite nicht auf. Gemeinsame Daten laufen über `cache`, damit jeder Abruf je Aufruf nur einmal rechnet.
 * Die Zeiten je Teil stehen weiter klein unten (Chris 09.12.: „die Heute-Seite reagiert sehr langsam“).
 */
const jetzt = cache(() => {
  const now = new Date();
  return { now, today: dayKey(now.toISOString()), start: Date.now(), zeiten: [] as [string, number][] };
});

function gemessen<T>(name: string, lade: () => Promise<T>): () => Promise<T> {
  return cache(async () => {
    const s = Date.now();
    try {
      return await lade();
    } finally {
      jetzt().zeiten.push([name, Date.now() - s]);
    }
  });
}

const ladeDone = gemessen("Häkchen", () => loadMorningDone(prisma, jetzt().today).catch(() => ({})));
const ladeSettings = cache(() => loadMorningSettings(prisma));
const ladeLast = cache(() => loadLastReport(prisma));
const ladeLive = gemessen("Bericht", () => liveMorningReport(prisma, jetzt().now));
const ladeKalender = cache(() => loadMorningCalendar(prisma).catch(() => []));
const ladeMarkt = gemessen("Marktliste", async () => loadHeuteMarkt(prisma, jetzt().now, await ladeDone()));
// Belegquote des Jahres (Review 13.12.2026: als Zahl auf „Heute“); vor 2027 gibt es keine.
const ladeBeleg = cache(() => loadBelegquote(prisma, Number(jetzt().today.slice(0, 4))).then((b) => jahresQuote(b.rows)).catch(() => null));
// Früher eigene Startseite „Dashboard“, seit 13.12.2026 ein Block auf Heute.
const ladeSortimentLage = gemessen("Sortiment-Lage", () => ladeStartseite(prisma));
// Veraltete Quellen laut zeigen (Review 13.12.2026): sonst sehen alte Zahlen aus wie gültige.
const ladeStandHeute = cache(() => loadStand(prisma, jetzt().now).catch(() => null));
// 28 Tage reichen für Wochenzeile (14 Tage) und Kennzahlen je Bestellung (7 gegen 21 Tage).
const ladeBestellungen = gemessen("Bestellungen", async () => {
  const { today, now } = jetzt();
  const r = await loadOrderList(prisma, 28, now);
  return { kennzahlen: bestellKennzahlen(r.orders, today), wochen: wochenVergleich(r.orders, today) };
});

function Bereich({ titel, zeilen, children }: { titel: string; zeilen?: number; children: ReactNode }) {
  return (
    <BereichFehlerRand titel={titel}>
      <Suspense fallback={<BereichLaden titel={titel} zeilen={zeilen} />}>{children}</Suspense>
    </BereichFehlerRand>
  );
}

async function StandBanner() {
  const stand = await ladeStandHeute();
  const veraltet: StandItem[] = stand ? stand.items.filter((i) => i.level === "crit" || i.level === "none") : [];
  if (veraltet.length === 0) return null;
  return (
    <p className="tax-banner crit" role="alert">
      Achtung, alte Daten:{" "}
      {veraltet.map((i, n) => (
        <span key={i.key}>
          {n > 0 && ", "}
          {i.label} {i.at ? `zuletzt am ${new Date(i.at).toLocaleString("de-DE", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Berlin" })}` : "noch nie abgerufen"}
        </span>
      ))}
      . Zahlen auf dieser Seite können veraltet sein · <a href="/einstellungen">Datenstand</a>
    </p>
  );
}

async function LageBereich() {
  const { today } = jetzt();
  const [live, markt, beleg] = await Promise.all([ladeLive(), ladeMarkt(), ladeBeleg()]);
  const pflicht = live.entries.filter((e) => PFLICHT_ARTEN.includes(e.kind));
  const lage = berechneLage({ heute: markt.heute, renner: markt.renner, tage: markt.verlauf, entries: live.entries, today });
  return (
    <>
      <HeuteLage lage={lage} />
      <PflichtLeiste entries={pflicht} today={today} />
      {beleg && (
        <p className="hx-mute" title="Anteil des Wareneinkaufs mit Rechnung und ausgewiesener Umsatzsteuer (nur dafür gibt es Vorsteuer)">
          Belegquote {today.slice(0, 4)}: <span className={`bst-pill ${beleg.tone}`}>{Math.round(beleg.quote * 100)} %</span> (Ziel {Math.round(BELEGQUOTE.ziel * 100)} %, {beleg.monate} {beleg.monate === 1 ? "Monat" : "Monate"}) · <a href="/steuer#zugaenge">Wareneingang</a>
        </p>
      )}
    </>
  );
}

async function WochenBereich() {
  const { kennzahlen: bestell, wochen } = await ladeBestellungen();
  return (
    <>
      <WochenZeile woche={wochen.woche} vorwoche={wochen.vorwoche} />
      {bestell.woche && (
        <p className="hx-mute" title="Fixgebühr und Porto fallen je Bestellung an. Gewinn je Bestellung nur über Bestellungen mit vollständigem EK.">
          Letzte 7 Tage: {bestell.woche.orders} Bestellungen · Gewinn je Bestellung{" "}
          <b>{bestell.woche.dbJeBestellung !== null ? eur(bestell.woche.dbJeBestellung) : "offen"}</b>
          {bestell.vorher?.dbJeBestellung != null && <> (davor {eur(bestell.vorher.dbJeBestellung)})</>} · Ein-Karten-Bestellungen <b>{pct(bestell.woche.anteilEinzel)}</b>
          {bestell.vorher && <> (davor {pct(bestell.vorher.anteilEinzel)})</>} · <a href="/bestellungen">Bestellungen</a>
        </p>
      )}
    </>
  );
}

async function MarktBereich() {
  const markt = await ladeMarkt();
  return (
    <>
      <div className="hx-layout">
        <MarktListe zeilen={markt.heute} abweichungen={markt.abweichungen} />
        <RennerBlock karten={markt.renner} />
      </div>
      <MwVerlaufLeiste tage={markt.tage} />
    </>
  );
}

async function SortimentLageBereich() {
  return <DashboardBlocks data={await ladeSortimentLage()} />;
}

async function HinweiseBereich() {
  const { today } = jetzt();
  const [live, markt, doneMap] = await Promise.all([ladeLive(), ladeMarkt().catch(() => null), ladeDone()]);
  const done: DoneItem[] = Object.entries(doneMap)
    .filter(([, d]) => d.day >= new Date(Date.parse(`${today}T12:00:00Z`) - 14 * 86_400_000).toISOString().slice(0, 10))
    .map(([key, d]) => ({ key, ...d }))
    .sort((a, b) => b.day.localeCompare(a.day) || a.title.localeCompare(b.title, "de"));
  // Renner und Marktwerte haben eigene Blöcke; was dort nicht steht (z. B. Trend ≥ 25 % ohne Tagesänderung ≥ 10 %), bleibt in der Liste „Weitere Hinweise“.
  const imMarkt = new Set(markt?.heute.map((z) => `markt:${z.articleId}`));
  const imRenner = new Set(markt?.renner.map((r) => `renner:${r.id}`));
  const weitere = live.entries.filter((e) => !PFLICHT_ARTEN.includes(e.kind) && !(markt && e.kind === "renner" && imRenner.has(e.key)) && !(markt && e.kind === "markt" && imMarkt.has(e.key)));
  if (weitere.length === 0 && done.length === 0) return null;
  return (
    <section className="bst-card">
      <h3>Weitere Hinweise und Erledigtes</h3>
      <p className="heute-summary">{live.summary}</p>
      <MorningChecklist entries={weitere} done={done} today={today} />
      <Erklaerung>Steuer, Termine und fertige Tests bleiben offen, bis du sie abhakst. Renner, Marktwerte und der Kampagnenbericht kommen nach dem Abhaken wieder, wenn die Lage nach der Ruhezeit noch besteht. Eine Voranmeldung abhaken heißt: abgegeben.</Erklaerung>
    </section>
  );
}

async function TermineBereich() {
  const calendar = await ladeKalender();
  return (
    <section className="bst-card">
      <h3>Termine</h3>
      <CalendarEditor items={calendar} today={jetzt().today} />
      <Erklaerung>Am Tag des Termins steht er im Morgenbericht und auf dieser Seite, bis du ihn abhakst. Fehlt dir ein Termin, trag ihn hier ein; gelöschte Vorgabe-Termine kommen nicht zurück.</Erklaerung>
    </section>
  );
}

async function LetzterBerichtBereich() {
  const [last, settings] = await Promise.all([ladeLast(), ladeSettings()]);
  return (
    <section className="bst-card heute-last">
      <h3>Letzter Bericht</h3>
      {last ? (
        <p className="heute-summary">
          Verschickt am {dmy(last.day)}{last.at ? ` um ${new Intl.DateTimeFormat("de-DE", { timeZone: "Europe/Berlin", hour: "2-digit", minute: "2-digit" }).format(new Date(last.at))} Uhr` : ""} · {last.entries.length === 0 ? "nichts offen, kein Handy benachrichtigt" : last.pushed ? "Handy erreicht: ja" : "Handy erreicht: nein (keine Anmeldung für Meldungen)"}
        </p>
      ) : (
        <p className="bst-sub">Noch kein Bericht verschickt. Der erste kommt zur eingestellten Stunde ({String(settings.hour).padStart(2, "0")}:00 Uhr).</p>
      )}
    </section>
  );
}

async function EinstellungenBereich() {
  const settings = await ladeSettings();
  return (
    <section className="bst-card">
      <h3>Einstellungen</h3>
      <MorningSettingsForm hour={settings.hour} marketAlertsInReport={settings.marketAlertsInReport} hinweise={settings.hinweise} />
      <Erklaerung>Neue Bestellungen melden sich weiterhin einzeln. Ohne offene Einträge schickt LEC keinen Bericht.</Erklaerung>
    </section>
  );
}

/** Ladezeiten je Teil, sobald alle Bereiche fertig sind (steht klein unten). */
async function Fusszeile() {
  await Promise.allSettled([ladeDone(), ladeLive(), ladeMarkt(), ladeSortimentLage(), ladeBestellungen()]);
  const { zeiten, start } = jetzt();
  const gesamtMs = Date.now() - start;
  // Teile auch unter GET /api/speicher → ladezeiten (Chris 29.12.2026, Performance), damit Agenten ohne Anmeldung sehen, was bremst.
  for (const [n, ms] of zeiten) merkeLadezeit(`(heute) ${n}`, ms);
  if (gesamtMs > 1500) console.log(`[heute] ${gesamtMs} ms (${zeiten.map(([n, ms]) => `${n} ${ms}`).join(", ")})`);
  const s = (ms: number) => `${(ms / 1000).toFixed(1).replace(".", ",")} s`;
  return (
    <p className="bst-foot" style={{ textAlign: "right", opacity: 0.6 }}>
      Seite berechnet in {s(gesamtMs)} ({zeiten.map(([n, ms]) => `${n} ${s(ms)}`).join(" · ")})
    </p>
  );
}

export default async function Page() {
  const { today } = jetzt();
  const tagLang = `${WOCHENTAG[new Date(`${today}T12:00:00Z`).getUTCDay()]}, ${dmy(today)}`;

  return (
    <AppShell title="Heute" subtitle={`${tagLang} · was ansteht, was läuft und was Kapital bindet`}>
      <HeuteArtikelDrawer>
        <div className="bst heute hx">
          <Suspense fallback={null}>
            <StandBanner />
          </Suspense>
          <Bereich titel="Heute zu tun">
            <LageBereich />
          </Bereich>
          <Bereich titel="Letzte 7 Tage" zeilen={2}>
            <WochenBereich />
          </Bereich>
          <Bereich titel="Marktwerte und Renner" zeilen={4}>
            <MarktBereich />
          </Bereich>

          <Bereich titel="Sortiment-Lage" zeilen={4}>
            <SortimentLageBereich />
          </Bereich>

          <div className="hx-unten">
            <Bereich titel="Weitere Hinweise und Erledigtes">
              <HinweiseBereich />
            </Bereich>
            <Bereich titel="Termine">
              <TermineBereich />
            </Bereich>
            <Bereich titel="Letzter Bericht" zeilen={1}>
              <LetzterBerichtBereich />
            </Bereich>
            <Bereich titel="Einstellungen" zeilen={1}>
              <EinstellungenBereich />
            </Bereich>
          </div>
        </div>
      </HeuteArtikelDrawer>
      <Suspense fallback={null}>
        <Fusszeile />
      </Suspense>
    </AppShell>
  );
}
