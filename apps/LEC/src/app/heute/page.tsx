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
import { ladeStartseite } from "@/lib/dashboard/startseiteLoad";
import "@/components/orders/bestellungen.css";
import "@/components/report/heute.css";
import "@/components/report/heute-markt.css";
import "@/components/tax/tax.css";
import { prisma } from "@/lib/db/client";
import { dayKey } from "@/lib/orders/days";
import { liveMorningReport } from "@/lib/report/load";
import { loadHeuteMarkt } from "@/lib/report/heuteMarkt";
import { berechneLage, PFLICHT_ARTEN } from "@/lib/report/marktZeilen";
import { loadLastReport, loadMorningCalendar, loadMorningDone, loadMorningSettings } from "@/lib/report/store";
import { loadBelegquote } from "@/lib/tax/load";
import { BELEGQUOTE, jahresQuote } from "@/lib/tax/belegquote";
import { loadStand, type StandItem } from "@/lib/dashboard/stand";
import { loadOrderList, eur, pct } from "@/lib/orders/view";
import { bestellKennzahlen } from "@/lib/orders/overview";

export const dynamic = "force-dynamic";

const dmy = (d: string) => `${d.slice(8, 10)}.${d.slice(5, 7)}.${d.slice(0, 4)}`;
const WOCHENTAG = ["Sonntag", "Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag"];

/** Lädt alles für die Seite und misst die Teile (Chris 09.12.: „die Heute-Seite reagiert sehr langsam“; Zeiten stehen klein unten). */
async function ladeHeute(now: Date, today: string) {
  const zeiten: [string, number][] = [];
  const t0 = Date.now();
  const mess = async <T,>(name: string, p: Promise<T>): Promise<T> => {
    const s = Date.now();
    try {
      return await p;
    } finally {
      zeiten.push([name, Date.now() - s]);
    }
  };
  const doneMap = await mess("Häkchen", loadMorningDone(prisma, today).catch(() => ({})));
  const [settings, last, live, calendar, markt, beleg, sortimentLage, stand, bestell] = await Promise.all([
    loadMorningSettings(prisma),
    loadLastReport(prisma),
    mess("Bericht", liveMorningReport(prisma, now).catch(() => null)),
    loadMorningCalendar(prisma).catch(() => []),
    mess(
      "Marktliste",
      loadHeuteMarkt(prisma, now, doneMap).catch((e) => {
        console.error("[heute] Marktliste:", e);
        return null;
      }),
    ),
    // Belegquote des Jahres (Review 13.12.2026: als Zahl auf „Heute“, nicht nur im Steuer-Reiter); vor 2027 gibt es keine.
    loadBelegquote(prisma, Number(today.slice(0, 4))).then((b) => jahresQuote(b.rows)).catch(() => null),
    // Früher eigene Startseite „Dashboard“, seit 13.12.2026 ein Block auf Heute.
    mess(
      "Sortiment-Lage",
      ladeStartseite(prisma).catch((e) => {
        console.error("[heute] Sortiment-Lage:", e);
        return null;
      }),
    ),
    // Veraltete Quellen laut zeigen (Review 13.12.2026): sonst sehen alte Zahlen aus wie gültige.
    loadStand(prisma, now).catch(() => null),
    // Kennzahlen je Bestellung (Fixgebühr und Porto fallen je Bestellung an).
    mess(
      "Bestellungen",
      loadOrderList(prisma, 28, now)
        .then((r) => bestellKennzahlen(r.orders, today))
        .catch(() => null),
    ),
  ]);
  return { doneMap, settings, last, live, calendar, markt, beleg, sortimentLage, stand, bestell, zeiten, gesamtMs: Date.now() - t0 };
}

export default async function Page() {
  const now = new Date();
  const today = dayKey(now.toISOString());
  const { doneMap, settings, last, live, calendar, markt, beleg, sortimentLage, stand, bestell, zeiten, gesamtMs } = await ladeHeute(now, today);
  const veraltet: StandItem[] = stand ? stand.items.filter((i) => i.level === "crit" || i.level === "none") : [];
  if (gesamtMs > 1500) console.log(`[heute] ${gesamtMs} ms (${zeiten.map(([n, ms]) => `${n} ${ms}`).join(", ")})`);
  const done: DoneItem[] = Object.entries(doneMap)
    .filter(([, d]) => d.day >= new Date(Date.parse(`${today}T12:00:00Z`) - 14 * 86_400_000).toISOString().slice(0, 10))
    .map(([key, d]) => ({ key, ...d }))
    .sort((a, b) => b.day.localeCompare(a.day) || a.title.localeCompare(b.title, "de"));

  const entries = live?.entries ?? [];
  const pflicht = entries.filter((e) => PFLICHT_ARTEN.includes(e.kind));
  // Renner und Marktwerte haben eigene Blöcke; was dort nicht steht (z. B. Trend ≥ 25 % ohne Tagesänderung ≥ 10 %), bleibt in der Liste „Weitere Hinweise“.
  const imMarkt = new Set(markt?.heute.map((z) => `markt:${z.articleId}`));
  const imRenner = new Set(markt?.renner.map((r) => `renner:${r.id}`));
  const weitere = entries.filter((e) => !PFLICHT_ARTEN.includes(e.kind) && !(markt && e.kind === "renner" && imRenner.has(e.key)) && !(markt && e.kind === "markt" && imMarkt.has(e.key)));
  const lage = markt ? berechneLage({ heute: markt.heute, renner: markt.renner, tage: markt.verlauf, entries, today }) : null;
  const tagLang = `${WOCHENTAG[new Date(`${today}T12:00:00Z`).getUTCDay()]}, ${dmy(today)}`;

  return (
    <AppShell title="Heute" subtitle={`${tagLang} · was ansteht, was läuft und was Kapital bindet`}>
      <HeuteArtikelDrawer>
      <div className="bst heute hx">
        {veraltet.length > 0 && (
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
        )}
        {live && markt && lage ? (
          <>
            <HeuteLage lage={lage} />
            <PflichtLeiste entries={pflicht} today={today} />
            {beleg && (
              <p className="hx-mute" title="Anteil des Wareneinkaufs mit Rechnung und ausgewiesener Umsatzsteuer (nur dafür gibt es Vorsteuer)">
                Belegquote {today.slice(0, 4)}: <span className={`bst-pill ${beleg.tone}`}>{Math.round(beleg.quote * 100)} %</span> (Ziel {Math.round(BELEGQUOTE.ziel * 100)} %, {beleg.monate} {beleg.monate === 1 ? "Monat" : "Monate"}) · <a href="/steuer#zugaenge">Wareneingang</a>
              </p>
            )}
            {bestell?.woche && (
              <p className="hx-mute" title="Fixgebühr und Porto fallen je Bestellung an. Gewinn je Bestellung nur über Bestellungen mit vollständigem EK.">
                Letzte 7 Tage: {bestell.woche.orders} Bestellungen · Gewinn je Bestellung{" "}
                <b>{bestell.woche.dbJeBestellung !== null ? eur(bestell.woche.dbJeBestellung) : "offen"}</b>
                {bestell.vorher?.dbJeBestellung != null && <> (davor {eur(bestell.vorher.dbJeBestellung)})</>} · Ein-Karten-Bestellungen <b>{pct(bestell.woche.anteilEinzel)}</b>
                {bestell.vorher && <> (davor {pct(bestell.vorher.anteilEinzel)})</>} · <a href="/bestellungen">Bestellungen</a>
              </p>
            )}
            <div className="hx-layout">
              <MarktListe zeilen={markt.heute} />
              <RennerBlock karten={markt.renner} />
            </div>
            <MwVerlaufLeiste tage={markt.tage} />
          </>
        ) : (
          <section className="bst-card">
            <h3>Heute zu tun</h3>
            <p className="bst-sub">Die Berechnung ist gerade nicht möglich.</p>
          </section>
        )}

        {sortimentLage && <DashboardBlocks data={sortimentLage} />}

        <div className="hx-unten">
          {live && (weitere.length > 0 || done.length > 0) && (
            <section className="bst-card">
              <h3>Weitere Hinweise und Erledigtes</h3>
              <p className="heute-summary">{live.summary}</p>
              <MorningChecklist entries={weitere} done={done} today={today} />
              <Erklaerung>Steuer, Termine und fertige Tests bleiben offen, bis du sie abhakst. Renner, Marktwerte und der Kampagnenbericht kommen nach dem Abhaken wieder, wenn die Lage nach der Ruhezeit noch besteht. Eine Voranmeldung abhaken heißt: abgegeben.</Erklaerung>
            </section>
          )}

          <section className="bst-card">
            <h3>Termine</h3>
            <CalendarEditor items={calendar} today={today} />
            <Erklaerung>Am Tag des Termins steht er im Morgenbericht und auf dieser Seite, bis du ihn abhakst. Fehlt dir ein Termin, trag ihn hier ein; gelöschte Vorgabe-Termine kommen nicht zurück.</Erklaerung>
          </section>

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

          <section className="bst-card">
            <h3>Einstellungen</h3>
            <MorningSettingsForm hour={settings.hour} marketAlertsInReport={settings.marketAlertsInReport} />
            <Erklaerung>Neue Bestellungen melden sich weiterhin einzeln. Ohne offene Einträge schickt LEC keinen Bericht.</Erklaerung>
          </section>
        </div>
      </div>
      </HeuteArtikelDrawer>
      <p className="bst-foot" style={{ textAlign: "right", opacity: 0.6 }}>
        Seite berechnet in {(gesamtMs / 1000).toFixed(1).replace(".", ",")} s ({zeiten.map(([n, ms]) => `${n} ${(ms / 1000).toFixed(1).replace(".", ",")} s`).join(" · ")})
      </p>
    </AppShell>
  );
}
