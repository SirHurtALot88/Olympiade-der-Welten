"use client";

/**
 * REITER TRANSFERS (29.11., Mockup teams-modern-24-11.html, Bild 16): alle Zu- und Abgaenge der LAUFENDEN Saison (Entscheidung 4,
 * aeltere Saisons stehen in der Markt-Historie). Ablösen und Wechsel sind oeffentlich. Quelle ist `gameState.transferHistory`,
 * die Bilanz summiert genau diese Zeilen (gezeigt = gebucht). Rechts Bilanz, Top-Kauf, Top-Verkauf und der Transferbedarf
 * (schwaechste Disziplinen nach Liga-Rang aus der Rangmaschine der Kaderstaerke).
 */
import { useMemo } from "react";

import { getClassIconSrc } from "@/app/foundation/classVisuals";
import { klassenKartenfarbe } from "@/app/foundation/KlassenFarbTag";
import { BcPanel } from "@/components/foundation/broadcast";
import type { GameState, Team } from "@/lib/data/olyDataTypes";
import { gehaltJeSpieltag } from "@/lib/foundation/spielerprofil-modell";
import type { TeamDisciplineRankRowCore } from "@/lib/foundation/team-discipline-rank-engine";
import { transferBilanz, transferZeilen, zeitText, type TransferZeile } from "@/lib/foundation/team-seiten-ansichten";
import { getCanonicalSeasonLabel } from "@/lib/season/season-label";
import { useTabellenSortierung } from "@/lib/ui/tabellen-sortierung";

import { de } from "../transfermarkt-modern/tm-format";

type Bewertung = { marktwert: number | null; pps: number | null; klasse: string | null };

const VZ = (x: number, nk = 1) => `${x > 0.049 ? "+" : x < -0.049 ? "−" : "±"}${de(Math.abs(x), nk)}`;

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
  const saisonText = getCanonicalSeasonLabel({ seasonId: gameState.season?.id, seasonName: gameState.season?.name });

  const daten = useMemo(
    () =>
      zeilen.map((z) => {
        const b = bewertung(z.playerId);
        return { ...z, mwHeute: b.marktwert, aenderung: b.marktwert != null ? b.marktwert - z.mwDamals : null, pps: b.pps, klasse: b.klasse };
      }),
    [zeilen, bewertung],
  );
  type Z = (typeof daten)[number];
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

  const bedarf = useMemo(() => {
    if (!rangLiga) return [] as Array<{ id: string; text: string; rang: number }>;
    const namen = new Map(gameState.disciplines.map((d) => [d.id, d.name ?? d.id] as const));
    return Object.entries(rangLiga.disciplineRanks)
      .map(([id, rang]) => ({ id, text: namen.get(id) ?? id, rang }))
      .sort((a, b) => b.rang - a.rang || a.text.localeCompare(b.text, "de"))
      .slice(0, 5);
  }, [rangLiga, gameState.disciplines]);

  const tagText = (z: TransferZeile) => zeitText(z);

  return (
    <div className="tsv" data-testid="team-transfers">
      <BcPanel
        className="tsv-haupt"
        titel="Transfers"
        kopfInhalt={
          <>
            <span className="tsm-tag">{saisonText}</span>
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
          <div className="tsm-liste" data-testid="team-transfers-tabelle">
            <table>
              <thead>
                <tr>
                  {th("tag", "Spieltag", "Zeitpunkt der Buchung (neueste zuerst)", true)}
                  <th className="l">Art</th>
                  {th("name", "Spieler", "Name", true)}
                  <th className="l">Von / An</th>
                  {th("abl", "Ablöse", "Ablösesumme in C")}
                  {th("geh", "Gehalt / Saison", "Gehalt bei Wechsel je Saison, klein je Spieltag")}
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
                  return (
                    <tr key={z.id} onClick={() => onOpenSpieler(z.playerId)} data-testid="team-transfer-zeile">
                      <td className="l bc-t">{tagText(z)}</td>
                      <td className="l">
                        <span className={`tsm-tag ${z.art === "zugang" ? "g" : z.art === "abgang" ? "w" : "a"}`}>{z.art === "zugang" ? "Zugang" : z.art === "abgang" ? "Abgang" : "Vertragsende"}</span>
                      </td>
                      <td className="l">
                        <b>{z.name}</b>
                        {z.klasse ? (
                          <span className="tsm-sm">
                            <span className="tsm-kt" style={farbe ? ({ "--kf": farbe.farbe } as React.CSSProperties) : undefined}>
                              {ik ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img src={ik} alt="" width={16} height={16} loading="lazy" />
                              ) : null}
                              {z.klasse}
                            </span>
                          </span>
                        ) : null}
                      </td>
                      <td className="l">
                        <span className="tsm-tag">{z.vonAn.text}</span>
                      </td>
                      <td className="bc-t">{de(z.abloese)}</td>
                      <td className="bc-t">
                        <span className="tsv-geh">
                          <b>{de(z.gehalt)}</b>
                          <small>{de(gehaltJeSpieltag(z.gehalt) ?? 0, 2)} je ST</small>
                        </span>
                      </td>
                      <td className="bc-t">{z.laufzeit} S</td>
                      <td className="bc-t">{z.mwHeute != null ? de(z.mwHeute) : "—"}</td>
                      <td className={`bc-t ${z.aenderung == null ? "" : z.aenderung >= 0 ? "bc-plus" : "bc-minus"}`}>{z.aenderung != null ? VZ(z.aenderung) : "—"}</td>
                      <td className="bc-t">{z.pps != null ? de(z.pps) : "—"}</td>
                      <td className="l">{z.weg}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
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
              <strong className={`bc-t ${bilanz.saldo >= 0 ? "bc-plus" : "bc-minus"}`}>{VZ(bilanz.saldo)}</strong>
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
