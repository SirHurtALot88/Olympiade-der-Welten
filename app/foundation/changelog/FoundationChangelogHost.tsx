"use client";

import { useMemo, useState } from "react";

import changelogDatei from "@/data/changelog/CHANGELOG.json";
import versionenDatei from "@/data/changelog/versionen.json";
import { NlCard, NlEmptyState } from "@/components/foundation/new-look";
import {
  CHANGELOG_GEWICHT_BESCHRIFTUNG,
  changelogKachelTitel,
  fasseChangelogZusammen,
  gruppiereChangelogNachGewicht,
  parseChangelogDatei,
  sortiereChangelog,
  sortiereNachWirkung,
  type ChangelogEintrag,
} from "@/lib/changelog/changelog";
import { formatVersionsZeitraum, parseVersionen, type Version } from "@/lib/changelog/versionen";

/**
 * Verdichtet (Chris, 18.12.): oben je Version nur die Kernpunkte (`data/changelog/versionen.json`,
 * von Hand gepflegt, groesste Wirkung zuerst). Die Einzeleintraege sind Rohdaten und liegen je
 * Version einklappbar darunter.
 *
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

/** Kernpunkt einer Version: kurze Kachel ohne Klick, der ganze Satz steht da. */
function VersionsPunktKachel({ punkt }: { punkt: Version["punkte"][number] }) {
  return (
    <li className="nl-changelog-kachel nl-changelog-kachel-punkt" data-testid="nl-changelog-punkt">
      <div className="nl-changelog-kachel-knopf nl-changelog-kachel-statisch">
        <span className="nl-changelog-kachel-titel">{punkt.titel}</span>
        <span className="nl-changelog-text nl-changelog-text-voll">{punkt.text}</span>
      </div>
      {punkt.pr ? <span className="nl-changelog-pr">PR {punkt.pr}</span> : null}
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
  // Die Dateien sind zur Build-Zeit eingebacken — einmal parsen und sortieren reicht.
  const eintraege = useMemo(() => sortiereChangelog(parseChangelogDatei(changelogDatei)), []);
  const versionen = useMemo(() => parseVersionen(versionenDatei), []);

  // Aus der flachen Liste: die Kennzahlen zaehlen alle Rohdaten ueber alle Versionen.
  const zusammenfassung = useMemo(() => fasseChangelogZusammen(eintraege), [eintraege]);

  const [auswahl, setAuswahl] = useState<string>(versionen[0]?.version ?? "");
  const [rohOffen, setRohOffen] = useState(false);
  const aktuelle = versionen.find((version) => version.version === auswahl) ?? versionen[0];

  // Rohdaten der gewaehlten Version, nach Gewichtung gruppiert, darin nach Wirkung und Datum.
  const rohAbschnitte = useMemo(() => {
    const gefiltert = eintraege.filter((eintrag) => eintrag.version === aktuelle?.version);
    return gruppiereChangelogNachGewicht(gefiltert).map((gruppe) => ({
      gewicht: gruppe.gewicht,
      beschriftung: gruppe.gewicht ? CHANGELOG_GEWICHT_BESCHRIFTUNG[gruppe.gewicht] : OHNE_EINSTUFUNG,
      eintraege: sortiereNachWirkung(gruppe.eintraege),
    }));
  }, [eintraege, aktuelle]);
  const rohAnzahl = rohAbschnitte.reduce((summe, abschnitt) => summe + abschnitt.eintraege.length, 0);

  return (
    <div className="nl-changelog" data-testid="foundation-changelog" data-new-look="true">
      <NlCard eyebrow="Changelog" title="Was sich geändert hat">
        <div className="nl-changelog-kopf">
          <nav className="nl-changelog-sprungleiste" aria-label="Version wählen">
            {versionen.map((version) => (
              <button
                key={version.version}
                type="button"
                className={`nl-changelog-sprung-chip${aktuelle?.version === version.version ? " is-offen" : ""}`}
                onClick={() => {
                  setAuswahl(version.version);
                  setRohOffen(false);
                }}
                title={`${version.titel} · ${formatVersionsZeitraum(version.ab, version.bis)}`}
                data-testid={`nl-changelog-sprung-${version.version}`}
              >
                Version {version.version}
              </button>
            ))}
          </nav>
          {zusammenfassung.eintraege > 0 ? (
            <dl
              className="nl-changelog-kennzahlen"
              title="Je Version die Kernpunkte, größte Wirkung zuerst. Die Einzeländerungen darunter sind die Rohdaten. Die PR-Nummer ist der Beleg für alle, die nachsehen wollen."
            >
              <div className="nl-changelog-kennzahl">
                <dt>Versionen</dt>
                <dd>{versionen.length}</dd>
              </div>
              <div className="nl-changelog-kennzahl">
                <dt>Einzeländerungen</dt>
                <dd>{zusammenfassung.eintraege}</dd>
              </div>
              <div className="nl-changelog-kennzahl">
                <dt>Zuletzt</dt>
                <dd>
                  {versionen[0]
                    ? formatChangelogDatum(versionen[0].bis)
                    : zusammenfassung.letztesDatum
                      ? formatChangelogDatum(zusammenfassung.letztesDatum)
                      : "—"}
                </dd>
              </div>
            </dl>
          ) : null}
        </div>
      </NlCard>

      {!aktuelle ? (
        <NlCard>
          <NlEmptyState title="Noch keine Einträge." />
        </NlCard>
      ) : (
        <>
          <section className="nl-changelog-abschnitt" data-gewicht="grundlegend" data-testid="nl-changelog-block">
            <header className="nl-changelog-abschnitt-kopf">
              <h2 className="nl-changelog-abschnitt-titel">
                Version {aktuelle.version} · {aktuelle.titel}
              </h2>
              <span className="nl-changelog-abschnitt-anzahl nl-tnum">
                {formatVersionsZeitraum(aktuelle.ab, aktuelle.bis)}
              </span>
            </header>
            <ul className="nl-changelog-list">
              {aktuelle.punkte.map((punkt) => (
                <VersionsPunktKachel key={punkt.titel} punkt={punkt} />
              ))}
            </ul>
          </section>
          {rohAnzahl > 0 ? (
            <div className="nl-changelog-roh">
              <button
                type="button"
                className="nl-changelog-mehr"
                onClick={() => setRohOffen((bisher) => !bisher)}
                aria-expanded={rohOffen}
                data-testid="nl-changelog-roh-toggle"
              >
                {rohOffen ? "Einzeländerungen ausblenden" : `Einzeländerungen dieser Version (${rohAnzahl})`}
              </button>
              {rohOffen
                ? rohAbschnitte.map((abschnitt) => (
                    <ChangelogAbschnitt
                      key={`${aktuelle.version}-${abschnitt.gewicht ?? "ohne"}`}
                      gewicht={abschnitt.gewicht ?? "ohne"}
                      beschriftung={abschnitt.beschriftung}
                      eintraege={abschnitt.eintraege}
                    />
                  ))
                : null}
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}
