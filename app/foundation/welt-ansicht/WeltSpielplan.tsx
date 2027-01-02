"use client";

/**
 * SPIELPLAN einer Auslandsliga (nur Anzeige). Links der Weg eines Klubs ueber alle Spieltage (zugleich Navigation), rechts alle Paarungen des gewaehlten
 * Spieltags der Liga mit dem Ergebnis je Disziplin. Paarungen und Ergebnisse kommen aus `weltSpieltag` / `weltWeg` (= Plan und Rohzahlen der Schnell-Wertung):
 * gezeigt = gebucht. Auslandsklubs spielen ohne Arena, darum gibt es hier keine Aufstellung und keinen Weg in die Arena.
 */
import { useMemo } from "react";

import { PodMarke } from "@/app/foundation/spielplan-modern/spielplan-teile";
import type { GameState } from "@/lib/data/olyDataTypes";
import { staffelGrossFuerPool } from "@/lib/resolve/staffel-format";
import { isViererPodDiscipline } from "@/lib/season/season-discipline-schedule";
import { weltDisziplinen, weltSpieltag, weltTabelle, weltWeg, type WeltDuell, type WeltKontinent } from "@/lib/schatten/schatten-anzeige";

import { KlubMarke, WELT_INFO, mitVorzeichen } from "./WeltTeile";

function Chips({ duelle, disziplinen }: { duelle: WeltDuell[]; disziplinen: Array<{ id?: string; name: string; siegPunkte: number }> }) {
  return (
    <span className="wlt-chips">
      {duelle.map((d) => {
        const sieg = d.gewinner === "heim";
        const klasse = d.gewinner === "remis" ? "u" : sieg ? "s" : "n";
        const name = disziplinen[d.disziplinNr]?.name ?? `Disziplin ${d.disziplinNr + 1}`;
        const gruppe = isViererPodDiscipline(disziplinen[d.disziplinNr]?.id);
        return (
          <span key={d.disziplinNr} className={`wlt-chip ${klasse}${gruppe ? " grp" : ""}`} data-bc-tip={`${name}${gruppe ? " (Gruppen-Disziplin, hier als Duell gewertet)" : ""}: ${d.gewinner === "remis" ? "Unentschieden" : sieg ? "Sieg" : "Niederlage"} (Verhältnis ${mitVorzeichen(d.verhaeltnis)})`}>
            {d.gewinner === "remis" ? "U" : sieg ? "S" : "N"}
          </span>
        );
      })}
    </span>
  );
}

export default function WeltSpielplan({
  gameState,
  kontinent,
  stufe,
  st,
  setSt,
  blickId,
  setBlick,
  anzahlTage,
  onOpenTeam,
}: {
  onOpenTeam?: (teamId: string) => void;
  gameState: GameState;
  kontinent: WeltKontinent;
  stufe: 1 | 2;
  st: number;
  setSt: (n: number) => void;
  /** Klub, dessen Weg links steht (Kennung wie `AUR-1-01`); gehoert er nicht zur Liga, springt die Ansicht auf den Tabellenersten. */
  blickId: string | null;
  setBlick: (klubId: string) => void;
  anzahlTage: number;
}) {
  const liga = kontinent.ligen.find((l) => l.stufe === stufe);
  const tabelle = useMemo(() => weltTabelle(gameState, kontinent.id, stufe).zeilen, [gameState, kontinent.id, stufe]);
  const blick = tabelle.find((z) => z.klubId === blickId) ?? tabelle[0] ?? null;
  const tag = Math.min(Math.max(1, st), Math.max(1, anzahlTage));
  const weg = useMemo(() => (blick ? weltWeg(gameState, blick.klubId) : []), [gameState, blick]);
  const spieltag = useMemo(() => weltSpieltag(gameState, kontinent.id, stufe, tag), [gameState, kontinent.id, stufe, tag]);
  // Gruppen-Disziplinen (Vierergruppe, grosse Staffel) tragen dieselbe Marke wie im Spielplan unserer Liga (20.12.). Die Auslandsklubs werten sie im Schnellverfahren trotzdem als Duell.
  const matchdayId = (gameState.season.matchdayIds ?? [])[tag - 1] ?? null;
  const podGroesseVon = (id: string): number | null => (!isViererPodDiscipline(id) ? null : id === "staffel" && staffelGrossFuerPool(gameState, matchdayId, tabelle.length) ? tabelle.length : 4);

  return (
    <div className="wlt-spl" data-testid="welt-spielplan">
      <section className="spl-pan wlt-weg" aria-label="Alle Spieltage des Klubs">
        <div className="spl-pk">
          <h2>{blick ? `Weg von ${blick.name}` : "Weg"}</h2>
          <span className="sp" />
          {blick && onOpenTeam ? (
            <button type="button" className="wlt-teamseite" onClick={() => onOpenTeam(blick.klubId)} data-testid="welt-teamseite">
              Teamseite ›
            </button>
          ) : null}
          <span className="wlt-info" data-bc-tip={WELT_INFO} tabIndex={0}>i</span>
        </div>
        <div className="spl-wl" style={{ overflow: "auto" }}>
          {weg.map((w) => {
            const g = w.gegner;
            const diszn = weltDisziplinen(gameState, w.spieltag);
            return (
              <button key={w.spieltag} type="button" className={`wlt-wr${w.spieltag === tag ? " an" : ""}${diszn.some((d) => isViererPodDiscipline(d.id)) ? " gruppe" : ""}`} onClick={() => setSt(w.spieltag)} data-testid={`welt-tag-${w.spieltag}`} aria-pressed={w.spieltag === tag}>
                <span className="nr wlt-zahl">{w.spieltag}</span>
                <span className={`ha ${w.heim ? "h" : "a"}`} data-bc-tip={w.heim ? "Heimspiel" : "Auswärtsspiel"}>{w.heim ? "H" : "A"}</span>
                <span className="wlt-name"><KlubMarke klub={g} klein /><b>{g.name}</b></span>
                {w.gewertet ? <Chips duelle={w.duelle} disziplinen={diszn} /> : <span className="wlt-leise">–</span>}
                <span className={`re wlt-zahl ${w.gewertet ? (w.punkte > w.gegnerPunkte ? "wlt-plus" : w.punkte < w.gegnerPunkte ? "wlt-minus" : "") : "wlt-leise"}`}>{w.gewertet ? `${w.punkte} P` : ""}</span>
              </button>
            );
          })}
        </div>
      </section>
      <section className="spl-pan" aria-label={`Spieltag ${tag}`}>
        <div className="spl-pk">
          <h2>{`Spieltag ${tag}`}</h2>
          <span className="gk">{kontinent.name} · {liga?.name ?? `Liga ${stufe}`}</span>
          <span className="sp" />
          <span className="wlt-nav">
            <button type="button" className="nav" aria-label="Spieltag zurück" disabled={tag <= 1} onClick={() => setSt(tag - 1)}>‹</button>
            <button type="button" className="nav" aria-label="Spieltag vor" disabled={tag >= anzahlTage} onClick={() => setSt(tag + 1)}>›</button>
          </span>
        </div>
        <div className="wlt-diszkopf" data-testid="welt-disziplinen">
          {spieltag.disziplinen.length === 0 ? <span>Disziplinen dieses Spieltags noch nicht festgelegt.</span> : null}
          {spieltag.disziplinen.map((d, i) => (
            <span key={d.id} data-bc-tip={`${d.spieler} Plätze, ein Sieg bringt ${d.siegPunkte} Punkte`}>
              {i + 1}. <b>{d.name}</b> · {d.siegPunkte}P
              {podGroesseVon(d.id) ? <PodMarke slot={{ pod: true, podGroesse: podGroesseVon(d.id), name: d.name }} tipp={`${d.name} ist in der Olympiade eine Gruppen-Disziplin (${podGroesseVon(d.id)! > 4 ? `alle ${podGroesseVon(d.id)} Teams der Liga gemeinsam` : "Vierergruppe mit vier Teams"}). Die Auslandsklubs werten sie im Schnellverfahren als Duell.`} /> : null}
            </span>
          ))}
          <span className="sp" style={{ flex: 1 }} />
          <span>{spieltag.gewertet ? "gewertet" : "noch offen"}</span>
        </div>
        <div className="wlt-spiele">
          {spieltag.paarungen.length === 0 ? <div className="wlt-leer">Für diesen Spieltag gibt es keinen Spielplan der Liga.</div> : null}
          {spieltag.paarungen.map((p) => (
            <div key={`${p.heim.id}-${p.gast.id}`} className={`wlt-spiel${blick && (p.heim.id === blick.klubId || p.gast.id === blick.klubId) ? " blick" : ""}`} data-testid="welt-spiel">
              <button type="button" className="seite heim" onClick={() => setBlick(p.heim.id)} data-bc-tip="Weg dieses Klubs links zeigen">
                <b>{p.heim.name}</b>
                <KlubMarke klub={p.heim} />
              </button>
              <span className={`stand wlt-zahl${spieltag.gewertet ? "" : " offen"}`}>{spieltag.gewertet ? `${p.punkteHeim} : ${p.punkteGast}` : "gegen"}</span>
              <button type="button" className="seite gast" onClick={() => setBlick(p.gast.id)} data-bc-tip="Weg dieses Klubs links zeigen">
                <KlubMarke klub={p.gast} />
                <b>{p.gast.name}</b>
              </button>
              {spieltag.gewertet ? <Chips duelle={p.duelle} disziplinen={spieltag.disziplinen} /> : <span />}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
