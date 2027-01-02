"use client";

/**
 * LIGA-REITER DER DRAFT-SEITE (19.11.): links die eigene Kaderstärke in den 20 Disziplinen mit Liga-Rang (live nach jedem
 * Pick) und je eigenem Spieler seine besten Ränge ligaweit; rechts die Teams-Übersicht (Wappen, Picks, Ablöse, Gehalt,
 * Kader-Marktwert, Kasse), sortierbar, das eigene Team hervorgehoben. Rechenquellen: `draft-liga.ts` (nutzt
 * `transfermarkt-kaderstaerke.ts`) und die Draft-Sicht `/api/draft`.
 *
 * SCOUTING-NEBEL: Marktwert und Ablöse sind hier exakt sichtbar (Chris 18.11.), die Gehaltssumme fremder Teams nur als Spanne, wo
 * der Stempel `draftGehaltSpanne` gilt (23.12.); eigene Spieler sind ohnehin bekannt. Eignungswerte FREMDER Spieler (frei oder bei anderen Teams) zeigt diese Seite nie einzeln — nur die
 * Kaderstärke je Team, wie sie der Transfermarkt für alle Teams offenlegt. Bei eingeschaltetem Nebel entfällt zusätzlich der
 * Einzelwert je Spieler-Rang bei fremden Teams (es gibt dort keinen).
 */
import { useMemo, useState } from "react";

import type { GameState } from "@/lib/data/olyDataTypes";
import { officialDisciplineWeightLabels } from "@/lib/player-generator/official-discipline-weights";
import { ACHSEN_FARBE_HEX, achseDerDisziplin, DISZIPLINEN_GEORDNET } from "@/lib/market/disziplin-reihenfolge";
import { stufenKlasse } from "@/lib/foundation/stufen-farbe";
import type { DraftKontext } from "./draft-kontext";
import { baueDraftKaderSicht, baueSpielerRaenge, rangStufe, teamSpaltenStufe } from "./draft-liga";
import { betragC, de, gehaltMitte } from "./draft-format";
import { gehaltSpanneText } from "@/app/foundation/transfermarkt-modern/tm-format";
import { LigaVergleichTafel } from "@/app/foundation/shared/LigaVergleichTafel";
import { baueLigaVergleich } from "@/lib/market/liga-vergleich";
import { filterSchluessel, useGemerkterFilter } from "@/app/foundation/shared/filter-gedaechtnis";
import { TeamLink } from "@/components/foundation/broadcast";
import { NamenLink } from "@/components/foundation/broadcast";

// Standardreihenfolge der App (Chris 19.12.): POW, SPE, MEN, SOC, je Achse wie in der Eignungsleiste des Brettes.
const DISZIPLINEN = [...DISZIPLINEN_GEORDNET] as string[];
const NAMEN = officialDisciplineWeightLabels as Record<string, string>;

type SpaltenSchluessel = "name" | "picks" | "abloese" | "gehalt" | "mw" | "kasse";

export function DraftLiga({ k, gameState }: { k: DraftKontext; gameState: GameState }) {
  const a = k.ansicht;
  const meinTeamId = a.mein?.teamId ?? null;
  const [sort, setSort] = useState<{ spalte: SpaltenSchluessel; auf: boolean }>({ spalte: "mw", auf: false });

  const sicht = useMemo(
    () => (meinTeamId ? baueDraftKaderSicht({ gameState, ansicht: a, teamId: meinTeamId, disziplinIds: DISZIPLINEN }) : null),
    [gameState, a, meinTeamId],
  );
  // Ansicht „Meine Ränge“ oder „Liga-Vergleich“ (Chris 07.12.), je Spielstand und Team gemerkt. Derselbe Stand wie die Ränge: `sicht.staerken`.
  const [ansichtLinks, setAnsichtLinks] = useGemerkterFilter<"raenge" | "vergleich">(filterSchluessel("draft-liga", k.saveId, "ansicht", meinTeamId), "raenge");
  const vergleich = useMemo(
    () => (sicht && meinTeamId ? baueLigaVergleich({ staerken: sicht.staerken, teamId: meinTeamId, disziplinIds: DISZIPLINEN }) : []),
    [sicht, meinTeamId],
  );
  const meineIds = useMemo(
    () => a.verlauf.filter((e) => e.art === "pick" && e.teamId === meinTeamId && e.playerId).map((e) => e.playerId as string),
    [a.verlauf, meinTeamId],
  );
  const kaderIds = useMemo(() => {
    const ids = new Set(gameState.rosters.filter((r) => r.teamId === meinTeamId).map((r) => r.playerId));
    for (const id of meineIds) ids.add(id);
    return [...ids];
  }, [gameState.rosters, meinTeamId, meineIds]);
  const raenge = useMemo(
    () => baueSpielerRaenge({ players: gameState.players, playerIds: kaderIds, disziplinIds: DISZIPLINEN, anzahl: 3 }),
    [gameState.players, kaderIds],
  );

  const zeilen = useMemo(() => {
    const kopie = [...a.teams];
    const wert = (t: (typeof kopie)[number]): number | string => {
      switch (sort.spalte) {
        case "name": return t.name;
        case "picks": return t.picks;
        case "abloese": return t.abloeseSumme;
        case "gehalt": return gehaltMitte(t);
        case "mw": return t.kaderMarktwert;
        case "kasse": return t.kasse;
      }
    };
    kopie.sort((x, y) => {
      const vx = wert(x);
      const vy = wert(y);
      const c = typeof vx === "string" ? vx.localeCompare(String(vy), "de") : (vx as number) - (vy as number);
      return sort.auf ? c : -c;
    });
    return kopie;
  }, [a.teams, sort]);

  // Farbe je Zelle (Chris 19.12.): Rang des Teams in der Spalte nach der Liga-Regel 10/20/40/20/10 %, blau = beste. Rang 1 ist immer der
  // beste: bei den Gehältern das günstigste Team, bei Kader-Marktwert und Kasse das höchste. Ablösen (Ausgabe) bleiben ohne Farbe.
  const spaltenWerte = useMemo(
    () => ({
      gehalt: a.teams.map(gehaltMitte),
      mw: a.teams.map((t) => t.kaderMarktwert),
      kasse: a.teams.map((t) => t.kasse),
    }),
    [a.teams],
  );
  const zelle = (spalte: "gehalt" | "mw" | "kasse", wert: number, hoeherIstBesser: boolean, betrag: string) => {
    const { farbe, rang } = teamSpaltenStufe(spaltenWerte[spalte], wert, hoeherIstBesser);
    return <span className={`t ${stufenKlasse(farbe)}`} title={`Rang ${rang} von ${a.teams.length} (1 = ${hoeherIstBesser ? "höchster Wert" : "niedrigster Wert"})`}>{betrag}</span>;
  };
  const kopf = (spalte: SpaltenSchluessel, text: string) => (
    <button type="button" className={`drl-th${sort.spalte === spalte ? " an" : ""}`} onClick={() => setSort((s) => ({ spalte, auf: s.spalte === spalte ? !s.auf : spalte === "name" }))} data-testid={`draft-liga-sort-${spalte}`}>
      {text}{sort.spalte === spalte ? (sort.auf ? " ▲" : " ▼") : ""}
    </button>
  );

  return (
    <div className="drl" data-testid="draft-liga">
      <section className="pan drl-links">
        <div className="pk">
          <h2>Meine Kaderstärke in der Liga</h2><small>Rang unter {sicht?.zeilen[0]?.ligaGroesse ?? a.teams.length} Teams deiner Liga · live nach jedem Pick</small><span className="sp" />
          <span className="sortwahl" role="group" aria-label="Ansicht der Kaderstärke" data-testid="draft-liga-ansicht">
            <button type="button" className={ansichtLinks === "raenge" ? "an" : ""} aria-pressed={ansichtLinks === "raenge"} onClick={() => setAnsichtLinks("raenge")} data-testid="draft-liga-ansicht-raenge">Meine Ränge</button>
            <button type="button" className={ansichtLinks === "vergleich" ? "an" : ""} aria-pressed={ansichtLinks === "vergleich"} title="Meine Stärke je Disziplin im Vergleich mit allen Teams der Liga" onClick={() => setAnsichtLinks("vergleich")} data-testid="draft-liga-ansicht-vergleich">Liga-Vergleich</button>
          </span>
        </div>
        <div className="fb">
          {sicht && ansichtLinks === "vergleich" ? (
            <LigaVergleichTafel zeilen={vergleich} disziplinNamen={NAMEN} teamName={k.teamName} standardSortierung="matrix" />
          ) : sicht ? (
            <div className="drl-disz" data-testid="draft-liga-raenge">
              {/* Links POW und SPE, rechts MEN und SOC (Chris 19.12.); Achse als Farbstreifen und Gruppenabstand. */}
              {[["pow", "spe"], ["men", "soc"]].map((achsen) => (
                <div key={achsen.join("-")} className="drl-spalte">
                  {achsen.map((achse) => (
                    <div key={achse} className="drl-gruppe" data-achse={achse} style={{ ["--achse" as string]: ACHSEN_FARBE_HEX[achse as keyof typeof ACHSEN_FARBE_HEX] }}>
                      {sicht.zeilen.filter((z) => achseDerDisziplin(z.disziplinId) === achse).map((z) => {
                        const anteil = Math.max(4, Math.min(100, ((z.ligaGroesse - z.rang + 1) / z.ligaGroesse) * 100));
                        const stufe = stufenKlasse(rangStufe(z.rang, z.ligaGroesse));
                        return (
                          <div key={z.disziplinId} className={`drl-dz ${stufe}`} title={`${NAMEN[z.disziplinId] ?? z.disziplinId}: Ø der besten sechs ${de(z.staerke, 1)} · Rang ${z.rang} von ${z.ligaGroesse}`}>
                            <span>{NAMEN[z.disziplinId] ?? z.disziplinId}</span>
                            <i><b style={{ width: `${anteil}%` }} /></i>
                            <em className="t">{de(z.staerke, 1)}</em>
                            <strong className="t">{z.rang}.</strong>
                          </div>
                        );
                      })}
                    </div>
                  ))}
                </div>
              ))}
            </div>
          ) : (
            <div className="hin">Dieses Team ist nicht im Draft — keine eigene Kaderstärke.</div>
          )}
          <h4>Meine Spieler — ligaweit beste Ränge</h4>
          <div className="drl-sp" data-testid="draft-liga-spieler">
            {kaderIds.length === 0 ? <div className="hin">Noch kein Spieler im Kader. Nach deinem ersten Pick erscheint hier der Kader.</div> : null}
            {kaderIds.map((id) => {
              const r = raenge.get(id);
              const bild = k.portrait(id);
              return (
                <div key={id} className="drl-s">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {bild ? <NamenLink als="span" className="durch-link" onOpen={() => k.profil(id)} titel="Spielerprofil öffnen"><img src={bild} alt="" /></NamenLink> : <span className="ph" />}
                  <button type="button" className="drl-name" onClick={() => k.profil(id)} data-testid="draft-liga-spieler-name">{k.spielerName(id)}</button>
                  <span className="drl-top">
                    {(r?.beste ?? []).map((b) => (
                      <em key={b.disziplinId} className={stufenKlasse(rangStufe(b.rang, gameState.players.length))} title={`${NAMEN[b.disziplinId]}: Rang ${b.rang} unter allen Spielern der Liga`}>{NAMEN[b.disziplinId] ?? b.disziplinId} #{b.rang}</em>
                    ))}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </section>
      <section className="pan drl-rechts">
        <div className="pk"><h2>Teams der Liga</h2><small>{a.teams.some((t) => t.gehaltSpanne) ? "Fremde Gehälter nur als Spanne" : "Ablösen, Gehalt und Kader-Marktwert exakt (kein Nebel)"} · Klick auf Kopf sortiert</small><span className="sp" />
          <span className="drl-skala" title="Farbe = Rang unter allen Teams in der Spalte. Rang 1 ist immer der beste: bei den Gehältern das günstigste Team, bei Kader-MW und Kasse das höchste. Ablösen sind ohne Farbe." data-testid="draft-liga-skala">
            <b>beste</b><i className="sf-blau" /><i className="sf-gruen" /><i className="sf-gelb" /><i className="sf-orange" /><i className="sf-rot" /><b>schwächste</b>
          </span></div>
        <div className="fb">
          <div className="drl-tab" data-testid="draft-liga-teams">
            <div className="drl-tr kopf">
              {kopf("name", "Team")}{kopf("picks", "Picks")}{kopf("abloese", "Ablösen")}{kopf("gehalt", "Gehälter")}{kopf("mw", "Kader-MW")}{kopf("kasse", "Kasse")}
            </div>
            {zeilen.map((t) => (
              <div key={t.teamId} className={`drl-tr${t.teamId === meinTeamId ? " ich" : ""}`} data-testid="draft-liga-team" data-team-id={t.teamId}>
                <span className="n">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {k.wappen(t.teamId) ? <TeamLink id={t.teamId} als="span" className="durch-link"><img src={k.wappen(t.teamId) as string} alt="" /></TeamLink> : <i />}
                  <b><TeamLink id={t.teamId} als="span">{t.name}</TeamLink></b>
                  {t.art === "mensch" ? <small>Mensch</small> : null}
                </span>
                <span className="t">{t.picks}</span>
                <span className="t" title="Ausgegebene Ablösen: kein Urteil, darum ohne Farbe (der Kader-MW daneben sagt, was dafür gekauft wurde)">{betragC(t.abloeseSumme)}</span>
                {zelle("gehalt", gehaltMitte(t), false, t.gehaltSpanne ? `${gehaltSpanneText(t.gehaltSumme, t.gehaltSpanne)} C` : betragC(t.gehaltSumme))}
                {zelle("mw", t.kaderMarktwert, true, betragC(t.kaderMarktwert))}
                {zelle("kasse", t.kasse, true, betragC(t.kasse))}
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
