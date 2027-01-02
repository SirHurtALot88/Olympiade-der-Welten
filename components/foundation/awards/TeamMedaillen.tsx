"use client";

import { Fragment, useMemo, useState } from "react";

import { BcPanel } from "@/components/foundation/broadcast";
import { ligaDerSaisonVon } from "@/lib/season/liga-raenge";
import type { GameState } from "@/lib/data/olyDataTypes";
import {
  MEDAILLEN_GEWICHT,
  baueDisziplinSpiegel,
  baueDisziplinUebersicht,
  baueMedaillenSpiegel,
  baueTeamMedaillen,
  disziplinListe,
  gewichtetePunkte,
  type DisziplinTeamZeile,
  type LigaNr,
  type MedaillenSumme,
} from "@/lib/awards/awards-historie";
import { AwardEmblem, StufenZaehler } from "./AwardEmblem";
import "./awards-medaillen.css";
import { TeamLink } from "@/components/foundation/broadcast";

type Ansicht = "team" | "disziplinen";
const FARB_NAME = { pow: "Power", spe: "Speed", men: "Mental", soc: "Social" } as const;
const PLATZ_STUFE = { 1: 1, 2: 2, 3: 3 } as const;
const summe = (s: MedaillenSumme) => s.gold + s.silber + s.bronze;
const kurz = (s: MedaillenSumme) => `${s.gold}·${s.silber}·${s.bronze}`;

/**
 * TEAMPROFIL › MEDAILLEN (29.11., Mockup awards-historie-24-11.html „medaillen" und „disziplinen"; Konzept Abschnitte 4, 11.1 Nr. 10, 12).
 * Zwei Sichten: „Team“ (20 feste Disziplin-Zeilen, Zaehlstreifen, Medaillenspiegel je Liga) und „Disziplinen“ (wer holte ueber alle Saisons
 * die meisten Medaillen, Liga 1 und Liga 2 getrennt, dazu gewichtete Punkte nur als Anzeige). Quelle: archivierte Vergaben, kein neuer Zaehler.
 */
export default function TeamMedaillen({ gameState, teamId, onOpenTeam }: { gameState: GameState; teamId: string; onOpenTeam?: (teamId: string) => void }) {
  const [ansicht, setAnsicht] = useState<Ansicht>("team");
  const [dis, setDis] = useState<string | null>(null);
  return (
    <div className="awd-tm" data-testid="team-medaillen" data-ansicht={ansicht}>
      <div className="awd-tm-kopf">
        <div className="awd-seg" role="tablist" aria-label="Medaillen-Sicht">
          <button type="button" role="tab" aria-selected={ansicht === "team"} className={ansicht === "team" ? "an" : undefined} onClick={() => setAnsicht("team")} data-testid="medaillen-sicht-team">Team und Spiegel</button>
          <button type="button" role="tab" aria-selected={ansicht === "disziplinen"} className={ansicht === "disziplinen" ? "an" : undefined} onClick={() => setAnsicht("disziplinen")} data-testid="medaillen-sicht-disziplinen">Disziplinen</button>
        </div>
        <span className="awd-hinweis">Gezählt werden abgeschlossene Saisons. Liga 1 und Liga 2 bleiben getrennt.</span>
      </div>
      {ansicht === "team" ? (
        <TeamSicht gameState={gameState} teamId={teamId} onDisziplin={(id) => (setDis(id), setAnsicht("disziplinen"))} onOpenTeam={onOpenTeam} />
      ) : (
        <DisziplinenSicht gameState={gameState} teamId={teamId} dis={dis} onDis={setDis} />
      )}
    </div>
  );
}

function TeamSicht({ gameState, teamId, onDisziplin, onOpenTeam }: { gameState: GameState; teamId: string; onDisziplin: (id: string) => void; onOpenTeam?: (id: string) => void }) {
  const modell = useMemo(() => baueTeamMedaillen(gameState, teamId), [gameState, teamId]);
  const [liga, setLiga] = useState<LigaNr>(() => {
    const t = ligaDerSaisonVon(gameState, teamId);
    return t === "liga2" ? 2 : 1;
  });
  const spiegel = useMemo(() => baueMedaillenSpiegel(gameState, liga), [gameState, liga]);
  const [sort, setSort] = useState<{ key: "dis" | "gold" | "silber" | "bronze" | "summe"; ab: boolean }>({ key: "dis", ab: false });
  const zeilen = useMemo(() => {
    const wert = (z: (typeof modell.zeilen)[number]) => {
      const g = { gold: z.l1.gold + z.l2.gold, silber: z.l1.silber + z.l2.silber, bronze: z.l1.bronze + z.l2.bronze };
      return sort.key === "gold" ? g.gold : sort.key === "silber" ? g.silber : sort.key === "bronze" ? g.bronze : sort.key === "summe" ? z.gesamt : 0;
    };
    if (sort.key === "dis") return sort.ab ? [...modell.zeilen].reverse() : modell.zeilen;
    return [...modell.zeilen].sort((a, b) => (sort.ab ? wert(a) - wert(b) : wert(b) - wert(a)));
  }, [modell, sort]);
  const klick = (key: typeof sort.key) => setSort((s) => (s.key === key ? { key, ab: !s.ab } : { key, ab: false }));
  const pfeil = (key: typeof sort.key) => (sort.key === key ? (sort.ab ? " ▴" : " ▾") : "");
  const keine = modell.saisons === 0 || summe(modell.summe.l1) + summe(modell.summe.l2) === 0;

  return (
    <div className="awd-tm-koerper">
      <BcPanel
        className="awd-pan"
        titel="Medaillen je Disziplin"
        kopfInhalt={<span className="awd-klein">20 feste Zeilen · {modell.saisons} {modell.saisons === 1 ? "Saison" : "Saisons"} abgeschlossen</span>}
        aktionen={
          <span className="awd-kopfzahlen" data-testid="medaillen-zaehlstreifen">
            <span title="Meisterschalen"><AwardEmblem emblem="meister" stufe={1} label="Meisterschale" groesse={1.9} aus={modell.meisterschalen.l1 + modell.meisterschalen.l2 === 0} /> <b>{modell.meisterschalen.l1 + modell.meisterschalen.l2}</b></span>
            <span title="Disziplin-Medaillen Liga 1"><StufenZaehler gold={modell.summe.l1.gold} silber={modell.summe.l1.silber} bronze={modell.summe.l1.bronze} klein /> L1</span>
            <span title="Disziplin-Medaillen Liga 2" className="l2"><StufenZaehler gold={modell.summe.l2.gold} silber={modell.summe.l2.silber} bronze={modell.summe.l2.bronze} klein /> L2</span>
            <span title="Awards, die Spieler dieses Teams gewonnen haben"><AwardEmblem emblem="mvp" stufe={1} label="Spieler-Awards" groesse={1.9} aus={summe(modell.spielerAwards) === 0} /> <b>{summe(modell.spielerAwards)}</b></span>
          </span>
        }
      >
        {keine ? (
          <div className="awd-leer" data-testid="medaillen-leer">
            <b>Noch keine Medaille vergeben</b>
            Disziplin-Medaillen werden am Saisonende je Liga und Disziplin vergeben (Gold, Silber, Bronze). Diese 20 Zeilen füllen sich mit der ersten abgeschlossenen Saison.
          </div>
        ) : null}
        <div className="awd-tab awd-dz" role="table">
          <div className="awd-th" role="row">
            <button type="button" onClick={() => klick("dis")} className="li">Disziplin{pfeil("dis")}</button>
            <button type="button" onClick={() => klick("gold")}>Gold{pfeil("gold")}</button>
            <button type="button" onClick={() => klick("silber")}>Silber{pfeil("silber")}</button>
            <button type="button" onClick={() => klick("bronze")}>Bronze{pfeil("bronze")}</button>
            <button type="button" onClick={() => klick("summe")}>Summe{pfeil("summe")}</button>
            <span>Letzte fünf</span>
            <span className="li">Alle Saisons</span>
          </div>
          {zeilen.map((z) => (
            <div key={z.disziplin.id} className="awd-tz" role="row" onClick={() => onDisziplin(z.disziplin.id)} data-testid={`medaillen-zeile-${z.disziplin.id}`} title="Klick öffnet die Disziplin">
              <span className={`li awd-dn f-${z.disziplin.farbe}`}>{z.disziplin.name}</span>
              <span className="awd-z g">{z.l1.gold + z.l2.gold || "–"}</span>
              <span className="awd-z s">{z.l1.silber + z.l2.silber || "–"}</span>
              <span className="awd-z b">{z.l1.bronze + z.l2.bronze || "–"}</span>
              <span className="awd-z">{z.gesamt || "–"}</span>
              <span className="awd-fuenf">
                {z.streifen
                  .slice(-5)
                  .filter((f) => f.platz)
                  .map((f) => (
                    <AwardEmblem key={f.seasonId} emblem="medaille" stufe={PLATZ_STUFE[f.platz!]} label={`${z.disziplin.name} ${f.saison}`} groesse={1.7} liga2={f.liga === 2} />
                  ))}
              </span>
              <span className="li awd-streifen" title="Ein Feld je Saison: Gold, Silber, Bronze; blau = Liga 2">
                {z.streifen.map((f) => (
                  <i key={f.seasonId} className={`${f.platz ? `p${f.platz}` : ""}${f.liga === 2 ? " l2" : ""}`} title={`${f.saison}${f.platz ? ` · Platz ${f.platz}` : " · keine Medaille"}${f.liga ? ` · Liga ${f.liga}` : ""}`} />
                ))}
              </span>
            </div>
          ))}
        </div>
      </BcPanel>

      <BcPanel
        className="awd-pan"
        titel="Medaillenspiegel"
        kopfInhalt={
          <div className="awd-seg" role="group" aria-label="Liga">
            {([1, 2] as const).map((l) => (
              <button key={l} type="button" className={liga === l ? "an" : undefined} aria-pressed={liga === l} onClick={() => setLiga(l)} data-testid={`spiegel-liga-${l}`}>Liga {l}</button>
            ))}
          </div>
        }
      >
        <div className="awd-tab awd-sp" role="table">
          <div className="awd-th" role="row">
            <span>#</span>
            <span className="li">Team</span>
            <span>Gold</span>
            <span>Silber</span>
            <span>Bronze</span>
            <span title="Meisterschalen zählen nicht in die Summe">Schalen</span>
            <span title="Awards, die Spieler dieses Teams gewonnen haben">Awards</span>
          </div>
          {spiegel.length === 0 ? <div className="awd-leer">Noch keine abgeschlossene Saison in dieser Liga.</div> : null}
          {spiegel.map((z, i) => (
            <div key={z.teamId} className={`awd-tz${z.teamId === teamId ? " ich" : ""}`} role="row" onClick={() => onOpenTeam?.(z.teamId)} data-testid={`spiegel-zeile-${z.teamId}`}>
              <span className="rg">{i + 1}</span>
              <span className="li">{z.teamName}</span>
              <span className="awd-z g">{z.summe.gold || "–"}</span>
              <span className="awd-z s">{z.summe.silber || "–"}</span>
              <span className="awd-z b">{z.summe.bronze || "–"}</span>
              <span className="awd-z">{z.meisterschalen || "–"}</span>
              <span className="awd-z">{z.spielerAwards || "–"}</span>
            </div>
          ))}
        </div>
        <div className="awd-fuss">Rang: Gold vor Silber vor Bronze, dann Meisterschalen. Geteilte Medaillen zählen für beide Teams voll.</div>
      </BcPanel>
    </div>
  );
}

function DisziplinenSicht({ gameState, teamId, dis, onDis }: { gameState: GameState; teamId: string; dis: string | null; onDis: (id: string | null) => void }) {
  const liste = useMemo(() => disziplinListe(gameState), [gameState]);
  const uebersicht = useMemo(() => baueDisziplinUebersicht(gameState), [gameState]);
  const detail = useMemo(() => (dis ? baueDisziplinSpiegel(gameState, dis) : null), [gameState, dis]);
  const [modus, setModus] = useState<"medaillen" | "punkte">("medaillen");
  const zeilen = useMemo(() => {
    if (!detail) return [];
    return modus === "punkte" ? [...detail.zeilen].sort((a, b) => b.punkte - a.punkte || a.teamName.localeCompare(b.teamName, "de")) : detail.zeilen;
  }, [detail, modus]);
  const namen = useMemo(() => new Map(gameState.teams.map((t) => [t.teamId, t.name] as const)), [gameState.teams]);

  return (
    <div className="awd-tm-koerper awd-dis" data-testid="medaillen-disziplinen">
      <BcPanel
        className="awd-pan"
        titel={detail ? detail.disziplin.name : "Alle 20 Disziplinen"}
        kopfInhalt={
          <select className="awd-wahl" value={dis ?? ""} onChange={(e) => onDis(e.target.value || null)} aria-label="Disziplin" data-testid="disziplin-wahl">
            <option value="">Übersicht</option>
            {liste.map((d) => (
              <option key={d.id} value={d.id}>{FARB_NAME[d.farbe]} · {d.name}</option>
            ))}
          </select>
        }
        aktionen={
          detail ? (
            <div className="awd-seg" role="group" aria-label="Sortierung">
              <button type="button" className={modus === "medaillen" ? "an" : undefined} onClick={() => setModus("medaillen")}>Medaillen · Liga 1 zuerst</button>
              <button type="button" className={modus === "punkte" ? "an" : undefined} onClick={() => setModus("punkte")}>Gewichtete Punkte</button>
            </div>
          ) : null
        }
      >
        {!detail ? (
          <div className="awd-tab awd-ue" role="table">
            <div className="awd-th" role="row">
              <span className="li">Disziplin</span>
              <span className="li">Rekordhalter Liga 1</span>
              <span className="li">Rekordhalter Liga 2</span>
              <span className="li">Gold der letzten Saison</span>
            </div>
            {uebersicht.map((u) => (
              <div key={u.disziplin.id} className="awd-tz" role="row" onClick={() => onDis(u.disziplin.id)} data-testid={`disziplin-uebersicht-${u.disziplin.id}`}>
                <span className={`li awd-dn f-${u.disziplin.farbe}`}>{u.disziplin.name}</span>
                <span className="li">{u.rekord?.gold1 ? <><TeamLink id={u.rekord.gold1.teamId} als="span">{u.rekord.gold1.teamName}</TeamLink> · {kurz(u.rekord.gold1.l1)}</> : <i className="awd-null">noch keiner</i>}</span>
                <span className="li l2">{u.rekord?.gold2 ? <><TeamLink id={u.rekord.gold2.teamId} als="span">{u.rekord.gold2.teamName}</TeamLink> · {kurz(u.rekord.gold2.l2)}</> : <i className="awd-null">noch keiner</i>}</span>
                <span className="li">{u.letzteGold.length > 0 ? u.letzteGold.map((g, gi) => (
                  <Fragment key={g.teamId}>
                    {gi > 0 ? ", " : ""}
                    <TeamLink id={g.teamId} als="span">{g.teamName}</TeamLink>
                    {g.liga === 2 ? " (L2)" : ""}
                  </Fragment>
                )) : <i className="awd-null">noch keine Saison</i>}</span>
              </div>
            ))}
          </div>
        ) : (
          <>
            <div className="awd-rekorde" data-testid="disziplin-rekorde">
              <Kachel titel="Meiste Gold Liga 1" z={detail.rekord.gold1} text={(z) => `${z.l1.gold} Gold`} />
              <Kachel titel="Meiste Gold Liga 2" z={detail.rekord.gold2} text={(z) => `${z.l2.gold} Gold`} l2 />
              <Kachel titel="Längste Gold-Serie" z={detail.rekord.serie} text={(z) => (z.serie === 1 ? "1 Saison" : `${z.serie} Saisons am Stück`)} />
              <Kachel titel="Meiste gewichtete Punkte" z={detail.rekord.punkte} text={(z) => `${z.punkte} Punkte`} />
            </div>
            <div className="awd-tab awd-dt" role="table">
              <div className="awd-th" role="row">
                <span>#</span>
                <span className="li">Team</span>
                <span>Liga 1 G·S·B</span>
                <span className="l2">Liga 2 G·S·B</span>
                <span>Punkte</span>
                <span>Saisons L1 · L2</span>
                <span>Letzte</span>
                <span className="li">Verlauf</span>
              </div>
              {zeilen.length === 0 ? <div className="awd-leer"><b>Noch keine Medaille in dieser Disziplin</b>Die Tabelle füllt sich mit der ersten abgeschlossenen Saison.</div> : null}
              {zeilen.map((z, i) => (
                <div key={z.teamId} className={`awd-tz${z.teamId === teamId ? " ich" : ""}`} role="row" data-testid={`disziplin-zeile-${z.teamId}`}>
                  <span className="rg">{i + 1}</span>
                  <span className="li"><TeamLink id={z.teamId}>{z.teamName}</TeamLink></span>
                  <span className="awd-z" title={`Liga 1: ${z.l1.gold} × ${MEDAILLEN_GEWICHT[1][0]} + ${z.l1.silber} × ${MEDAILLEN_GEWICHT[1][1]} + ${z.l1.bronze} × ${MEDAILLEN_GEWICHT[1][2]}`}>{kurz(z.l1)}</span>
                  <span className="awd-z l2" title={`Liga 2: ${z.l2.gold} × ${MEDAILLEN_GEWICHT[2][0]} + ${z.l2.silber} × ${MEDAILLEN_GEWICHT[2][1]} + ${z.l2.bronze} × ${MEDAILLEN_GEWICHT[2][2]}`}>{kurz(z.l2)}</span>
                  <span className="awd-z" title={`${gewichtetePunkte(z.l1, z.l2)} Punkte`}><b>{z.punkte}</b></span>
                  <span className="awd-z">{z.saisonsL1} · {z.saisonsL2}</span>
                  <span className="awd-z">{z.letzte ? `${z.letzte.saison} · L${z.letzte.liga}` : "–"}</span>
                  <span className="li awd-streifen">
                    {z.verlauf.map((f) => (
                      <i key={f.seasonId} className={`${f.platz ? `p${f.platz}` : ""}${f.liga === 2 ? " l2" : ""}`} title={`${f.saison}${f.platz ? ` · Platz ${f.platz}` : ""}${f.liga ? ` · Liga ${f.liga}` : ""}`} />
                    ))}
                  </span>
                </div>
              ))}
            </div>
          </>
        )}
      </BcPanel>

      <BcPanel className="awd-pan" titel={detail ? "Siegerliste" : "Gewichtete Punkte"} kopfInhalt={detail ? <span className="awd-klein">{detail.disziplin.name}</span> : null}>
        {detail ? (
          <div className="awd-sieger" data-testid="disziplin-siegerliste">
            {detail.siegerliste.length === 0 ? <div className="awd-leer">Noch keine abgeschlossene Saison.</div> : null}
            {[...detail.siegerliste].reverse().slice(0, 10).map((s) => (
              <div key={s.seasonId} className="awd-sl">
                <b>{s.saison}</b>
                <span>
                  {s.medaillen.length === 0 ? <i className="awd-null">nicht vergeben</i> : null}
                  {[1, 2].flatMap((l) =>
                    s.medaillen
                      .filter((m) => m.liga === l)
                      .sort((a, b) => a.platz - b.platz)
                      .map((m) => (
                        <span key={`${m.liga}-${m.platz}-${m.teamId}`} className={`awd-sw${m.liga === 2 ? " l2" : ""}`} title={`${m.teamName} · Platz ${m.platz} · Liga ${m.liga}`}>
                          <AwardEmblem emblem="medaille" stufe={PLATZ_STUFE[m.platz]} label={m.teamName} groesse={1.5} liga2={m.liga === 2} />
                          <TeamLink id={m.teamId}>{m.teamName}</TeamLink>
                        </span>
                      )),
                  )}
                </span>
              </div>
            ))}
          </div>
        ) : (
          <div className="awd-gew" data-testid="gewicht-tafel">
            <p>Die Punkte ordnen nur diesen Vergleich. Vergeben wird weiter je Liga, Disziplin und Saison; Geld und Moral einer Medaille bleiben je Liga gleich.</p>
            <table>
              <thead><tr><th /><th>Gold</th><th>Silber</th><th>Bronze</th></tr></thead>
              <tbody>
                <tr><th>Liga 1</th>{MEDAILLEN_GEWICHT[1].map((w, i) => <td key={i}>{w}</td>)}</tr>
                <tr className="l2"><th>Liga 2</th>{MEDAILLEN_GEWICHT[2].map((w, i) => <td key={i}>{w}</td>)}</tr>
              </tbody>
            </table>
            <p>Eigenes Team: {namen.get(teamId) ?? teamId}. Klick auf eine Disziplin öffnet Rekordhalter, Tabelle und Siegerliste.</p>
          </div>
        )}
      </BcPanel>
    </div>
  );
}

function Kachel({ titel, z, text, l2 = false }: { titel: string; z: DisziplinTeamZeile | null; text: (z: DisziplinTeamZeile) => string; l2?: boolean }) {
  return (
    <div className={`awd-kachel${l2 ? " l2" : ""}`}>
      <small>{titel}</small>
      <strong>{z ? <TeamLink id={z.teamId}>{z.teamName}</TeamLink> : "—"}</strong>
      <span>{z ? text(z) : "noch keiner"}</span>
    </div>
  );
}
