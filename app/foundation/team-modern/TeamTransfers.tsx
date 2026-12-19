"use client";

/**
 * REITER TRANSFERS (29.11., Mockup teams-modern-24-11.html, Bild 16): alle Zu- und Abgaenge der LAUFENDEN Saison (Entscheidung 4,
 * aeltere Saisons stehen in der Markt-Historie). Ablösen und Wechsel sind oeffentlich. Quelle ist `gameState.transferHistory`,
 * die Bilanz summiert genau diese Zeilen (gezeigt = gebucht). Rechts Bilanz, Top-Kauf, Top-Verkauf und der Transferbedarf
 * (schwaechste Disziplinen nach Liga-Rang aus der Rangmaschine der Kaderstaerke).
 * 18.12. (Chris): getrennt wie im Football Manager, oben die Zugaenge, darunter die Abgaenge (mit Vertragsende), je eine sortierbare
 * Tafel. Ablöse und Gehalt tragen die Stufenfarbe (10/20/40/20/10) im Vergleich zu allen Wechseln der Saison in der Liga:
 * Zugang teuer = rot, Abgang hoher Erlös = blau, Gehalt niedrig = gut (`transferFarbSkala`).
 */
import KlassenFarbTag from "@/app/foundation/KlassenFarbTag";
import { useMemo } from "react";

import { getClassIconSrc } from "@/app/foundation/classVisuals";
import { klassenKartenfarbe } from "@/app/foundation/KlassenFarbTag";
import { BcPanel } from "@/components/foundation/broadcast";
import type { GameState, Team } from "@/lib/data/olyDataTypes";
import { gehaltJeSpieltag } from "@/lib/foundation/spielerprofil-modell";
import type { TeamDisciplineRankRowCore } from "@/lib/foundation/team-discipline-rank-engine";
import { stufenFarbe, stufenKlasse, type StufenFarbe, type StufenSchwellenSpalte } from "@/lib/foundation/stufen-farbe";
import { saisonText, transferBilanz, transferFarbSkala, transferZeilen, zeitText, type TransferFarbSkala, type TransferZeile } from "@/lib/foundation/team-seiten-ansichten";
import { useTabellenSortierung } from "@/lib/ui/tabellen-sortierung";

import { Delta } from "@/components/foundation/broadcast/Delta";
import { de } from "../transfermarkt-modern/tm-format";

type Bewertung = { marktwert: number | null; pps: number | null; klasse: string | null };

type Daten = TransferZeile & { mwHeute: number | null; aenderung: number | null; pps: number | null; klasse: string | null };

const STUFEN_TEXT: Record<StufenFarbe, string> = {
  blau: "bestes Zehntel",
  gruen: "gut (nächste 20 %)",
  gelb: "Mittelfeld",
  orange: "schwach (20 %)",
  rot: "schlechtestes Zehntel",
};

/** Farbklasse plus Hover-Satz; ohne Wert oder ohne Vergleichsfeld nichts. `vorzeichen` -1 dreht Kosten (niedrig = gut). */
function stufe(wert: number | null, vorzeichen: 1 | -1, skala: StufenSchwellenSpalte | null, was: string): { klasse?: string; title?: string } {
  if (wert == null || wert <= 0) return {};
  const f = stufenFarbe(wert * vorzeichen, skala);
  if (!f) return {};
  return { klasse: stufenKlasse(f), title: `${was} im Vergleich zu allen Wechseln der Saison in der Liga: ${STUFEN_TEXT[f]}` };
}

function TransferTafel({
  art,
  daten,
  skala,
  onOpenSpieler,
}: {
  art: "zugang" | "abgang";
  daten: Daten[];
  skala: TransferFarbSkala;
  onOpenSpieler: (playerId: string) => void;
}) {
  type Z = Daten;
  const spalten = {
    tag: { wert: (z: Z) => z.happenedAt, standard: "ab" as const },
    name: { wert: (z: Z) => z.name, standard: "auf" as const },
    abl: { wert: (z: Z) => z.abloese },
    geh: { wert: (z: Z) => z.gehalt, standard: "ab" as const },
    mw: { wert: (z: Z) => z.mwHeute },
    wert: { wert: (z: Z) => z.aenderung },
    pp: { wert: (z: Z) => z.pps },
  };
  const { sortiert, kopf } = useTabellenSortierung(daten, spalten, { key: "tag", richtung: "ab" });
  const th = (key: keyof typeof spalten, text: string, titel: string, links = false) => {
    const k = kopf(key);
    return (
      <th key={key} aria-sort={k.ariaSort} title={titel} className={links ? "l" : undefined}>
        <button type="button" onClick={k.onKlick}>
          {text}
          {k.pfeil}
        </button>
      </th>
    );
  };
  const zugang = art === "zugang";
  return (
    <div className="tsm-liste" data-testid={`team-transfers-tabelle-${art}`}>
      <table>
        <thead>
          <tr>
            {th("tag", "Spieltag", "Zeitpunkt der Buchung (neueste zuerst)", true)}
            {zugang ? null : <th className="l">Art</th>}
            {th("name", "Spieler", "Name", true)}
            <th className="l">{zugang ? "Von" : "An"}</th>
            {th("abl", "Ablöse", zugang ? "Ablösesumme in C (teuer = rot)" : "Erlös in C (hoch = blau)")}
            {th("geh", "Gehalt / Saison", "Gehalt bei Wechsel je Saison, klein je Spieltag (niedrig = gut)")}
            <th>Laufzeit</th>
            {th("mw", "MW heute", "Marktwert heute")}
            {th("wert", "Wertänderung", "Marktwert heute minus Marktwert beim Wechsel")}
            {th("pp", "PP Saison", "Player Points der Saison")}
            <th className="l">Weg</th>
          </tr>
        </thead>
        <tbody>
          {sortiert.map((z) => {
            const farbe = klassenKartenfarbe(z.klasse ?? "");
            const ik = z.klasse ? getClassIconSrc(z.klasse) : null;
            const abl = zugang
              ? stufe(z.abloese, -1, skala.abloeseTief, "Ablöse")
              : z.art === "abgang"
                ? stufe(z.netto ?? z.abloese, 1, skala.abloeseHoch, "Erlös")
                : {};
            const geh = stufe(z.gehalt, -1, skala.gehaltTief, "Gehalt");
            return (
              <tr key={z.id} onClick={() => onOpenSpieler(z.playerId)} data-testid="team-transfer-zeile">
                <td className="l bc-t">{zeitText(z)}</td>
                {zugang ? null : (
                  <td className="l">
                    <span className={`tsm-tag ${z.art === "abgang" ? "w" : "a"}`}>{z.art === "abgang" ? "Abgang" : "Vertragsende"}</span>
                  </td>
                )}
                <td className="l">
                  <b>{z.name}</b>
                  {z.klasse ? (
                    <span className="tsm-sm">
                      <span className="tsm-kt" style={farbe ? ({ "--kf": farbe.farbe } as React.CSSProperties) : undefined}>
                        {ik ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={ik} alt="" width={16} height={16} loading="lazy" />
                        ) : null}
                        <KlassenFarbTag className={z.klasse} mitAchse={false} />
                      </span>
                    </span>
                  ) : null}
                </td>
                <td className="l">
                  <span className="tsm-tag">{z.vonAn.text}</span>
                </td>
                <td className={`bc-t tsv-zahl ${abl.klasse ?? ""}`} title={abl.title}>
                  {de(z.abloese)}
                </td>
                <td className={`bc-t ${geh.klasse ?? ""}`} title={geh.title}>
                  <span className="tsv-geh">
                    <b>{de(z.gehalt)}</b>
                    <small>{de(gehaltJeSpieltag(z.gehalt) ?? 0, 2)} je ST</small>
                  </span>
                </td>
                <td className="bc-t">{z.laufzeit} S</td>
                <td className="bc-t">{z.mwHeute != null ? de(z.mwHeute) : "—"}</td>
                <td className="bc-t">{z.aenderung != null ? <Delta wert={z.aenderung} /> : "—"}</td>
                <td className="bc-t">{z.pps != null ? de(z.pps) : "—"}</td>
                <td className="l">{z.weg}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}


export default function TeamTransfers({
  gameState,
  team,
  rangLiga,
  ligaGroesse,
  bewertung,
  onOpenSpieler,
  onOpenMarkt,
  eigenesTeam,
}: {
  gameState: GameState;
  team: Team;
  rangLiga: TeamDisciplineRankRowCore | null;
  ligaGroesse: number;
  bewertung: (playerId: string) => Bewertung;
  onOpenSpieler: (playerId: string) => void;
  onOpenMarkt?: () => void;
  eigenesTeam: boolean;
}) {
  const zeilen = useMemo(() => transferZeilen(gameState, team.teamId), [gameState, team.teamId]);
  const bilanz = useMemo(() => transferBilanz(zeilen), [zeilen]);
  const skala = useMemo(() => transferFarbSkala(gameState), [gameState]);
  const saisonLabel = saisonText(gameState.season?.id, gameState.season?.name);

  const daten = useMemo<Daten[]>(
    () =>
      zeilen.map((z) => {
        const b = bewertung(z.playerId);
        return { ...z, mwHeute: b.marktwert, aenderung: b.marktwert != null ? b.marktwert - z.mwDamals : null, pps: b.pps, klasse: b.klasse };
      }),
    [zeilen, bewertung],
  );
  const zugaenge = useMemo(() => daten.filter((z) => z.art === "zugang"), [daten]);
  const abgaenge = useMemo(() => daten.filter((z) => z.art !== "zugang"), [daten]);

  const bedarf = useMemo(() => {
    if (!rangLiga) return [] as Array<{ id: string; text: string; rang: number }>;
    const namen = new Map(gameState.disciplines.map((d) => [d.id, d.name ?? d.id] as const));
    return Object.entries(rangLiga.disciplineRanks)
      .map(([id, rang]) => ({ id, text: namen.get(id) ?? id, rang }))
      .sort((a, b) => b.rang - a.rang || a.text.localeCompare(b.text, "de"))
      .slice(0, 5);
  }, [rangLiga, gameState.disciplines]);

  const teil = (art: "zugang" | "abgang", titel: string, liste: Daten[], summe: string, leer: string) => (
    <section className={`tsv-teil ${art}`} data-testid={`team-transfers-${art}`}>
      <header className="tsv-teil-kopf">
        <h3>{titel}</h3>
        <span className="tsm-tag">{liste.length}</span>
        <span className="tsv-teil-summe bc-t">{summe}</span>
      </header>
      {liste.length === 0 ? (
        <p className="tsv-leer">{leer}</p>
      ) : (
        <TransferTafel art={art} daten={liste} skala={skala} onOpenSpieler={onOpenSpieler} />
      )}
    </section>
  );

  return (
    <div className="tsv" data-testid="team-transfers">
      <BcPanel
        className="tsv-haupt"
        titel="Transfers"
        kopfInhalt={
          <>
            <span className="tsm-tag">{saisonLabel}</span>
            <span className="tsm-tag g">{bilanz.zugaenge} Zugänge</span>
            <span className="tsm-tag w">{bilanz.abgaenge} Abgänge</span>
            <span className="tsv-hinweis">Ablösen und Wechsel sind öffentlich · Klick öffnet das Spielerprofil</span>
          </>
        }
      >
        {daten.length === 0 ? (
          <p className="tsv-leer" data-testid="team-transfers-leer">
            In dieser Saison hat {team.name} noch keinen Zu- oder Abgang gebucht.
          </p>
        ) : (
          <div className="tsv-teile" data-testid="team-transfers-tabelle">
            {teil("zugang", "Zugänge", zugaenge, `${de(bilanz.ausgaben)} C Ablöse`, "Noch kein Zugang in dieser Saison.")}
            {teil("abgang", "Abgänge", abgaenge, `${de(bilanz.einnahmen)} C netto`, "Noch kein Abgang in dieser Saison.")}
          </div>
        )}
        <footer className="tsv-fuss">
          Nur die laufende Saison · ältere Saisons stehen in der Transfer-Historie des Transfermarkts
          {onOpenMarkt ? (
            <button type="button" className="tsm-link" onClick={onOpenMarkt}>
              Zum Transfermarkt ›
            </button>
          ) : null}
        </footer>
      </BcPanel>

      <aside className="tsv-seite">
        <BcPanel titel="Bilanz der Saison">
          <div className="tsv-bil" data-testid="team-transfer-bilanz">
            <div>
              <small>Ausgaben</small>
              <strong className="bc-t">{de(bilanz.ausgaben)}</strong>
              <span>C Ablöse</span>
            </div>
            <div>
              <small>Einnahmen</small>
              <strong className="bc-t">{de(bilanz.einnahmen)}</strong>
              <span>C netto</span>
            </div>
            <div>
              <small>Saldo</small>
              <Delta wert={bilanz.saldo} tag="strong" className="bc-t" />
              <span>C</span>
            </div>
          </div>
          <h4 className="tsv-ueb">Top-Kauf</h4>
          {bilanz.topKauf ? (
            <button type="button" className="tsv-top" onClick={() => onOpenSpieler(bilanz.topKauf!.playerId)}>
              <b>{bilanz.topKauf.name}</b>
              <span className="bc-t">{de(bilanz.topKauf.abloese)} C</span>
            </button>
          ) : (
            <p className="tsv-satz">Kein Zugang gebucht.</p>
          )}
          <h4 className="tsv-ueb">Top-Verkauf</h4>
          {bilanz.topVerkauf ? (
            <button type="button" className="tsv-top" onClick={() => onOpenSpieler(bilanz.topVerkauf!.playerId)}>
              <b>{bilanz.topVerkauf.name}</b>
              <span className="bc-t">{de(bilanz.topVerkauf.netto ?? bilanz.topVerkauf.abloese)} C</span>
            </button>
          ) : (
            <p className="tsv-satz">Kein Abgang gebucht.</p>
          )}
        </BcPanel>
        <BcPanel titel="Transferbedarf" aktionen={<span className="tsm-u">Baustellen nach Liga-Rang</span>}>
          {bedarf.length === 0 ? (
            <p className="tsv-satz">Noch keine Rangdaten.</p>
          ) : (
            <ul className="tsv-bedarf" data-testid="team-transferbedarf">
              {bedarf.map((b) => (
                <li key={b.id}>
                  <span>{b.text}</span>
                  <b className="bc-t">
                    {b.rang}. von {ligaGroesse}
                  </b>
                </li>
              ))}
            </ul>
          )}
          {eigenesTeam && onOpenMarkt ? (
            <button type="button" className="tsm-knopf haupt tsv-gross" onClick={onOpenMarkt}>
              Passende Spieler suchen
            </button>
          ) : null}
        </BcPanel>
      </aside>
    </div>
  );
}
