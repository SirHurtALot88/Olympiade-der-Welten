"use client";

import { useMemo, useState } from "react";

import changelogDatei from "@/data/changelog/CHANGELOG.json";
import { NlCard, NlEmptyState } from "@/components/foundation/new-look";
import {
  CHANGELOG_GEWICHT_BESCHRIFTUNG,
  changelogKachelTitel,
  fasseChangelogZusammen,
  gruppiereChangelogNachGewicht,
  gruppiereChangelogNachVersion,
  parseChangelogDatei,
  sortiereChangelog,
  sortiereNachWirkung,
  type ChangelogEintrag,
} from "@/lib/changelog/changelog";

/**
 * Der Changelog-Reiter im neuen Stil (Chris, 18.12.): kompakte Kacheln statt grosser Fliesstext-
 * Kaesten, hoechstens ZWEI Ebenen — Abschnitt (Gewichtung, Grosses zuerst) und Kachel. Die Version
 * ist ein Filter (Standard: die neueste), kein dritter Rahmen; der Tag steht klein auf der Kachel.
 * Die Kachel zeigt Titel und zwei Zeilen, der volle Satz kommt per Klick (und als Hover-Hinweis).
 * Innerhalb einer Gewichtung steht das Wirkungsstaerkste zuerst (`rang`), dann das Neueste.
 *
 * Datenweg unveraendert: `data/changelog/CHANGELOG.json` ist zur Build-Zeit eingebacken, reines
 * `useMemo`-Parsen/Gruppieren, keine Netzwerk-Anfrage (Audit „welt", Befund 1).
 *
 * Daten wie „23. August 2026" sind echt: zwischen dem 31.08. und dem 17.12. wurde der Changelog
 * nicht gepflegt. „Zuletzt" ist das neueste Datum ueber ALLE Versionen, die Kacheln stehen je
 * Gewichtung — darum kann ein Abschnitt aelter sein als die Kopfzeile.
 */

/** `version` → stabiler Filter-Schluessel; `null` wird zu "ohne-version". */
function versionsSchluessel(version: string | null): string {
  return version ?? "ohne-version";
}

const ALLE_VERSIONEN = "alle";

/** Ab so vielen Kacheln zeigt ein Abschnitt zunaechst nur die ersten und bietet "Alle zeigen" an. */
const KACHELN_ZUERST = 12;

/** Beschriftung fuer Eintraege, deren Quelle keine Gewichtung hergab — sichtbar statt geraten. */
const OHNE_EINSTUFUNG = {
  titel: "Ohne Einstufung",
  erklaerung: "Änderungen, die noch keiner Stufe zugeordnet sind.",
} as const;

/** "2026-07-30" → "30. Juli 2026". Von Hand zerlegt statt `new Date(iso)`, damit keine Zeitzone den Tag verschiebt. */
function formatChangelogDatum(datum: string, monat: "long" | "short" = "long"): string {
  const teile = /^(\d{4})-(\d{2})-(\d{2})$/.exec(datum);
  if (!teile) return datum;
  return new Date(Number(teile[1]), Number(teile[2]) - 1, Number(teile[3])).toLocaleDateString("de-DE", {
    day: "numeric",
    month: monat,
    year: "numeric",
  });
}

/**
 * Ueberschrift der Versionsgruppe. `null` heisst: fuer diese Eintraege ist die Version nicht
 * bekannt (aeltere Eintraege, bevor das Feld eingefuehrt wurde) — eine ehrliche Sammelueberschrift
 * statt eine geratene Versionsnummer.
 */
function formatVersionsTitel(version: string | null): string {
  return version ? `Version ${version}` : "Ohne Versionsangabe";
}

function ChangelogKachel({ eintrag }: { eintrag: ChangelogEintrag }) {
  const [offen, setOffen] = useState(false);
  // Aeltere Eintraege tragen keinen Titel: dann ist der Satz selbst die Kachel (kein doppelter Kurztitel).
  const titel = eintrag.titel ? changelogKachelTitel(eintrag) : null;
  return (
    <li className={`nl-changelog-kachel${offen ? " is-offen" : ""}${titel ? "" : " is-ohne-titel"}`}>
      <button
        type="button"
        className="nl-changelog-kachel-knopf"
        onClick={() => setOffen((bisher) => !bisher)}
        aria-expanded={offen}
        title={offen ? "Zuklappen" : eintrag.text}
        data-testid="nl-changelog-kachel"
      >
        <span className="nl-changelog-kachel-kopf">
          <span className="nl-changelog-seite">{eintrag.seite ?? "Allgemein"}</span>
          <span className="nl-changelog-datum nl-tnum">{formatChangelogDatum(eintrag.datum, "short")}</span>
        </span>
        {titel ? <span className="nl-changelog-kachel-titel">{titel}</span> : null}
        <span className="nl-changelog-text">{eintrag.text}</span>
      </button>
      {eintrag.pr ? <span className="nl-changelog-pr">PR {eintrag.pr}</span> : null}
    </li>
  );
}

function ChangelogAbschnitt({
  gewicht,
  beschriftung,
  eintraege,
}: {
  gewicht: string;
  beschriftung: { titel: string; erklaerung: string };
  eintraege: ChangelogEintrag[];
}) {
  const [alle, setAlle] = useState(false);
  const sichtbar = alle ? eintraege : eintraege.slice(0, KACHELN_ZUERST);
  return (
    <section className="nl-changelog-abschnitt" data-gewicht={gewicht}>
      <header className="nl-changelog-abschnitt-kopf" title={beschriftung.erklaerung}>
        <h2 className="nl-changelog-abschnitt-titel">{beschriftung.titel}</h2>
        <span className="nl-changelog-abschnitt-anzahl nl-tnum">{eintraege.length}</span>
      </header>
      <ul className="nl-changelog-list">
        {sichtbar.map((eintrag, index) => (
          <ChangelogKachel key={`${eintrag.datum}-${eintrag.pr ?? ""}-${index}`} eintrag={eintrag} />
        ))}
      </ul>
      {eintraege.length > KACHELN_ZUERST ? (
        <button
          type="button"
          className="nl-changelog-mehr"
          onClick={() => setAlle((bisher) => !bisher)}
          aria-expanded={alle}
          data-testid={`nl-changelog-mehr-${gewicht}`}
        >
          {alle ? "Weniger zeigen" : `Alle ${eintraege.length} zeigen`}
        </button>
      ) : null}
    </section>
  );
}

export default function FoundationChangelogHost() {
  // Die Datei ist zur Build-Zeit eingebacken — einmal parsen und sortieren reicht.
  const eintraege = useMemo(() => sortiereChangelog(parseChangelogDatei(changelogDatei)), []);

  // Aus der flachen Liste: die Kennzahlen sollen ueber alle Versionen zaehlen.
  const zusammenfassung = useMemo(() => fasseChangelogZusammen(eintraege), [eintraege]);

  // EINE Quelle fuer "welche Versionen gibt es, in welcher Reihenfolge, wie voll" — speist die
  // Filterleiste und die Vorauswahl (die neueste Version).
  const versionsUebersicht = useMemo(
    () =>
      gruppiereChangelogNachVersion(eintraege).map((gruppe) => ({
        schluessel: versionsSchluessel(gruppe.version),
        version: gruppe.version,
        anzahl: gruppe.eintraege.length,
      })),
    [eintraege],
  );
  const neuesteVersionSchluessel = versionsUebersicht[0]?.schluessel ?? ALLE_VERSIONEN;
  const [auswahl, setAuswahl] = useState<string>(neuesteVersionSchluessel);

  // Erst Version filtern, dann nach Gewichtung gruppieren, darin nach Wirkung und Datum ordnen.
  const abschnitte = useMemo(() => {
    const gefiltert =
      auswahl === ALLE_VERSIONEN
        ? eintraege
        : eintraege.filter((eintrag) => versionsSchluessel(eintrag.version) === auswahl);
    return gruppiereChangelogNachGewicht(gefiltert).map((gruppe) => ({
      gewicht: gruppe.gewicht,
      beschriftung: gruppe.gewicht ? CHANGELOG_GEWICHT_BESCHRIFTUNG[gruppe.gewicht] : OHNE_EINSTUFUNG,
      eintraege: sortiereNachWirkung(gruppe.eintraege),
    }));
  }, [eintraege, auswahl]);

  return (
    <div className="nl-changelog" data-testid="foundation-changelog" data-new-look="true">
      <NlCard eyebrow="Changelog" title="Was sich geändert hat">
        <div className="nl-changelog-kopf">
          <nav className="nl-changelog-sprungleiste" aria-label="Version wählen">
            {versionsUebersicht.length > 1 ? (
              <button
                type="button"
                className={`nl-changelog-sprung-chip${auswahl === ALLE_VERSIONEN ? " is-offen" : ""}`}
                onClick={() => setAuswahl(ALLE_VERSIONEN)}
                data-testid="nl-changelog-sprung-alle"
              >
                Alle
                <span className="nl-changelog-sprung-anzahl nl-tnum">{eintraege.length}</span>
              </button>
            ) : null}
            {versionsUebersicht.map((eintrag) => (
              <button
                key={eintrag.schluessel}
                type="button"
                className={`nl-changelog-sprung-chip${auswahl === eintrag.schluessel ? " is-offen" : ""}`}
                onClick={() => setAuswahl(eintrag.schluessel)}
                data-testid={`nl-changelog-sprung-${eintrag.schluessel}`}
              >
                {formatVersionsTitel(eintrag.version)}
                <span className="nl-changelog-sprung-anzahl nl-tnum">{eintrag.anzahl}</span>
              </button>
            ))}
          </nav>
          {zusammenfassung.eintraege > 0 ? (
            <dl
              className="nl-changelog-kennzahlen"
              title="Das Große zuerst, darin das Wirkungsstärkste, dann das Neueste. Die PR-Nummer ist der Beleg für alle, die nachsehen wollen. Klick auf eine Kachel zeigt den ganzen Satz."
            >
              <div className="nl-changelog-kennzahl">
                <dt>Einträge</dt>
                <dd>{zusammenfassung.eintraege}</dd>
              </div>
              <div className="nl-changelog-kennzahl">
                <dt>Tage</dt>
                <dd>{zusammenfassung.tage}</dd>
              </div>
              <div className="nl-changelog-kennzahl">
                <dt>Zuletzt</dt>
                <dd>
                  {zusammenfassung.letztesDatum
                    ? formatChangelogDatum(zusammenfassung.letztesDatum)
                    : "—"}
                </dd>
              </div>
            </dl>
          ) : null}
        </div>
      </NlCard>

      {abschnitte.length === 0 ? (
        <NlCard>
          <NlEmptyState title="Noch keine Einträge." />
        </NlCard>
      ) : (
        abschnitte.map((abschnitt) => (
          <ChangelogAbschnitt
            key={`${auswahl}-${abschnitt.gewicht ?? "ohne"}`}
            gewicht={abschnitt.gewicht ?? "ohne"}
            beschriftung={abschnitt.beschriftung}
            eintraege={abschnitt.eintraege}
          />
        ))
      )}
    </div>
  );
}
