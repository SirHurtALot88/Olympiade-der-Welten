"use client";

/**
 * OFFICE, REITER „TRANSFER-BILANZ" (07.12.). Vorlage: public/mockups/transfer-bilanz-vorstand-07-12.html (Ansicht „Halbzeit-Bilanz" und
 * „Spieler im Detail"), Bau und Abgleich: docs/design/transfer-bilanz-bau-07-12.md.
 *
 * Alle Zahlen kommen aus dem gebuchten Datensatz (`seasonState.transferBilanzen`, `lib/board/transfer-bilanz.ts`): nichts wird hier
 * neu gerechnet (gezeigt = gebucht). Das Team ist das aktive Team des Managers; andere Teams zeigen nur den RANG der Transferphase,
 * keine Einzelurteile (Chris 07.12., Punkt 5). Die Ansicht ist reine Anzeige: sie schreibt nichts und sperrt nichts.
 */
import { useMemo, useState, type CSSProperties, type ReactNode } from "react";

import { getClassColorToken } from "@/app/foundation/classVisuals";
import { getDisciplineIconSrc } from "@/app/foundation/DisciplineIcon";
import { getRaceIconSrc } from "@/app/foundation/RaceIcon";
import { BcMoralGesicht, BcSeg, SpielerLink } from "@/components/foundation/broadcast";
import { getClassIconSrc } from "@/app/foundation/classVisuals";
import { getPlayerPortraitBrowserUrl } from "@/lib/data/mediaAssets";
import type { GameState, TransferBilanzCharakter, TransferBilanzRecord, TransferBilanzStufe, TransferBilanzZeile } from "@/lib/data/olyDataTypes";
import { stufeFuerVertrauen, vorstandStufenFuer } from "@/lib/finance/vorstand-budgetfreigabe";
import { transferBilanzenDesTeams } from "@/lib/board/transfer-bilanz-ziel";
import {
  TRANSFER_BILANZ_GEWICHTE,
  TRANSFER_BILANZ_MINDEST_EINSAETZE,
  TRANSFER_BILANZ_STUFEN,
  TRANSFER_BILANZ_STUFEN_WORT,
} from "@/lib/board/transfer-bilanz";
import { CHARAKTER_NAME, CHARAKTER_ZEILE, gesamtSatz, urteilsSatz, vertrauenSatz, vorzeichen } from "@/lib/board/transfer-bilanz-texte";
import { getSeasonDisciplineScheduleEntry } from "@/lib/season/season-discipline-schedule";

import { OfficeBilanzLaufend } from "./OfficeBilanzLaufend";

import "./transfer-bilanz.css";
import { bisEinschlText } from "@/lib/contracts/vertragsende";
import { SpielerBildLink } from "@/app/foundation/shared/ProfilBild";

type Ansicht = "bilanz" | "detail" | "laufend";
export type TransferBilanzSpielerAktion = (aktion: "profil" | "einsatzliste" | "verkaufen", playerId: string) => void;

const VORSTAND_BILD: Record<TransferBilanzCharakter, string> = {
  antreiber: "/portraits/vorstand/antreiber-orc.png",
  kaufmann: "/portraits/vorstand/kaufmann-dwarf.png",
  kassenwart: "/portraits/vorstand/kassenwart-construct.png",
};

const KLASSEN_FARBE: Record<string, string> = { yellow: "var(--k-gelb)", blue: "var(--k-blau)", green: "var(--k-gruen)", red: "var(--k-rot)" };
const klassenFarbe = (klasse: string | null) => KLASSEN_FARBE[getClassColorToken(klasse) ?? ""] ?? "var(--leise)";

const de = (x: number | null | undefined, nk = 1) => (x == null || !Number.isFinite(x) ? "–" : x.toFixed(nk).replace(".", ","));
const vz = (x: number, nk = 2) => vorzeichen(x, nk);
const farbe = (x: number | null | undefined) => (x == null ? "null" : x > 0.004 ? "plus" : x < -0.004 ? "minus" : "null");
const C = (x: number | null | undefined, nk = 2) => (x == null ? "–" : `${de(x, nk)} C`);

/** `<b>…</b>` im Text des Vorstands als echte Hervorhebung, ohne ungeprueftes HTML. */
function Fett({ text }: { text: string }) {
  const teile = text.split(/(<b>.*?<\/b>)/g).filter(Boolean);
  return (
    <>
      {teile.map((t, i) => (t.startsWith("<b>") ? <b key={i}>{t.slice(3, -4)}</b> : <span key={i}>{t}</span>))}
    </>
  );
}

export function Stempel({ stufe, gross }: { stufe: TransferBilanzStufe; gross?: boolean }) {
  return <span className={`st u${stufe}${gross ? " g" : ""}`}>{TRANSFER_BILANZ_STUFEN_WORT[stufe]}</span>;
}

function KlasseChip({ klasse }: { klasse: string | null }) {
  if (!klasse) return null;
  const icon = getClassIconSrc(klasse);
  return (
    <span className="kls" style={{ "--kf": klassenFarbe(klasse) } as CSSProperties} title={`Klasse ${klasse}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {icon ? <img src={icon} alt="" /> : null}
      {klasse}
    </span>
  );
}

function RasseChip({ rasse }: { rasse: string | null }) {
  if (!rasse) return null;
  const icon = getRaceIconSrc(rasse);
  return (
    <span className="rs" title={`Rasse ${rasse}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {icon ? <img src={icon} alt="" /> : null}
      {rasse}
    </span>
  );
}

type SpalteId = "name" | "urteil" | "einsaetze" | "pp" | "ppje" | "abw" | "rang" | "top10" | "ausfall" | "abloese" | "mw" | "wertpm" | "gehalt" | "ppc" | "moral";
type Spalte = { id: SpalteId; titel: string; klein?: string; breite: number; links?: boolean; wert: (z: TransferBilanzZeile) => number | string };

const SPALTEN: Spalte[] = [
  { id: "name", titel: "Spieler", breite: 17, links: true, wert: (z) => z.playerName },
  { id: "urteil", titel: "Urteil", breite: 9.6, links: true, wert: (z) => (z.bilanzwert ?? -1) },
  { id: "einsaetze", titel: "Einsätze", breite: 6, wert: (z) => z.einsaetze },
  { id: "pp", titel: "PP", klein: "gesamt", breite: 5, wert: (z) => z.pp },
  { id: "ppje", titel: "PP je", klein: "Einsatz", breite: 6.2, wert: (z) => z.ppJeEinsatz ?? -1 },
  { id: "abw", titel: "± Soll", klein: "je Einsatz", breite: 5.2, wert: (z) => (z.ppJeEinsatz != null && z.sollPpJeEinsatz != null ? z.ppJeEinsatz - z.sollPpJeEinsatz : -99) },
  { id: "rang", titel: "Kaderrang", klein: "nach PP", breite: 6.6, wert: (z) => z.kaderRangPp ?? 99 },
  { id: "top10", titel: "Top 10", klein: "der Liga", breite: 4.4, wert: (z) => z.top10 },
  { id: "ausfall", titel: "Ausfall", klein: "Spieltage", breite: 4.6, wert: (z) => z.ausfallSpieltage },
  { id: "abloese", titel: "Ablöse", breite: 5.2, wert: (z) => z.abloese },
  { id: "mw", titel: "Marktwert", klein: "jetzt", breite: 5.4, wert: (z) => z.marktwertJetzt ?? -1 },
  { id: "wertpm", titel: "Wert ±", klein: "seit Kauf", breite: 5, wert: (z) => (z.marktwertJetzt != null ? z.marktwertJetzt - z.abloese : -99) },
  { id: "gehalt", titel: "Gehalt", klein: "je Saison", breite: 6.2, wert: (z) => z.gehaltSaison },
  { id: "ppc", titel: "PP je C", klein: "Gehalt", breite: 5.2, wert: (z) => z.ppJeC ?? -1 },
  { id: "moral", titel: "Moral", klein: "Kauf → jetzt", breite: 7.4, wert: (z) => z.moralJetzt ?? -1 },
];

function Moral({ von, bis }: { von: number | null; bis: number | null }) {
  if (bis == null && von == null) return <span className="null">–</span>;
  return (
    <span className="mo">
      {von != null ? <i>{von} →</i> : null}
      {bis != null ? <BcMoralGesicht wert={bis} groesse={20} /> : <span className="null">–</span>}
    </span>
  );
}

export function OfficeTransferBilanzTab({
  gameState,
  teamId,
  onSpielerAktion,
}: {
  gameState: GameState;
  teamId: string;
  onSpielerAktion?: TransferBilanzSpielerAktion;
}) {
  const [ansicht, setAnsicht] = useState<Ansicht>("bilanz");
  const [wahl, setWahl] = useState<string | null>(null);
  const [sortierung, setSortierung] = useState<{ id: SpalteId; abwaerts: boolean }>({ id: "urteil", abwaerts: true });

  const bilanzen = useMemo(() => transferBilanzenDesTeams(gameState, teamId), [gameState, teamId]);
  const b = bilanzen[bilanzen.length - 1] ?? null;
  const team = gameState.teams.find((t) => t.teamId === teamId) ?? null;

  const zeilen = useMemo(() => {
    if (!b) return [] as TransferBilanzZeile[];
    const sp = SPALTEN.find((s) => s.id === sortierung.id)!;
    const dir = sortierung.abwaerts ? -1 : 1;
    return [...b.zeilen].sort((x, y) => {
      const a = sp.wert(x);
      const c = sp.wert(y);
      const d = typeof a === "string" ? a.localeCompare(c as string, "de") : (a as number) - (c as number);
      return d * dir || x.playerName.localeCompare(y.playerName, "de");
    });
  }, [b, sortierung]);

  const spieler = useMemo(() => new Map(gameState.players.map((p) => [p.id, p] as const)), [gameState.players]);
  const portrait = (id: string) => {
    const p = spieler.get(id);
    return p ? getPlayerPortraitBrowserUrl(p.id, p.portraitUrl, p.portraitPath) : null;
  };

  const saisonNr = Number(/season-(\d+)/i.exec(gameState.season.id)?.[1]) || 1;
  const bilanzSaisonNr = b ? Number(/season-(\d+)/i.exec(b.seasonId)?.[1]) || saisonNr : saisonNr;

  const reiter = (
    <div className="tbl-leiste">
      <BcSeg
        ariaLabel="Ansicht der Transfer-Bilanz"
        wert={ansicht}
        onWahl={setAnsicht}
        optionen={[
          { id: "bilanz", label: b?.anlass === "ende" ? "Schluss-Bilanz" : "Halbzeit-Bilanz" },
          { id: "detail", label: "Spieler im Detail" },
          { id: "laufend", label: "Laufender Stand" },
        ]}
      />
      {b ? (
        <span className="tbl-hin">
          {b.anlass === "ende" ? "Schlussbilanz" : "Halbzeit-Bilanz"} nach Spieltag {b.spieltag} von {b.spieltageGesamt}
        </span>
      ) : null}
    </div>
  );

  const oeffneProfil = onSpielerAktion ? (id: string) => onSpielerAktion("profil", id) : undefined;
  // Vor dem ersten Urteil gibt es nur den laufenden Stand (ab Spieltag 1).
  if (!b) {
    return (
      <div className="tbl-huelle tbl-huelle--laufend" data-testid="office-transfer-bilanz">
        <OfficeBilanzLaufend gameState={gameState} teamId={teamId} onOeffneProfil={oeffneProfil} />
      </div>
    );
  }

  if (ansicht === "laufend") {
    return (
      <div className="tbl-huelle tbl-huelle--laufend" data-testid="office-transfer-bilanz">
        <OfficeBilanzLaufend
          gameState={gameState}
          teamId={teamId}
          onOeffneProfil={oeffneProfil}
          kopfZusatz={
            <button type="button" className="ov-chip is-gold" onClick={() => setAnsicht("bilanz")}>
              Gebuchtes Urteil ansehen
            </button>
          }
        />
      </div>
    );
  }

  let inhalt: ReactNode;
  if (ansicht === "bilanz") {
    inhalt = (
      <BilanzSicht
        gameState={gameState}
        b={b}
        zeilen={zeilen}
        sortierung={sortierung}
        onSort={(id) => setSortierung((s) => ({ id, abwaerts: s.id === id ? !s.abwaerts : id !== "name" }))}
        onOeffne={(id) => {
          setWahl(id);
          setAnsicht("detail");
        }}
        portrait={portrait}
        teamName={team?.name ?? "Dein Team"}
        saisonNr={bilanzSaisonNr}
      />
    );
  } else {
    const aktuell = b.zeilen.find((z) => z.playerId === wahl) ?? [...b.zeilen].sort((x, y) => (y.bilanzwert ?? -1) - (x.bilanzwert ?? -1))[0] ?? null;
    inhalt = aktuell ? (
      <DetailSicht gameState={gameState} b={b} z={aktuell} portrait={portrait} onWahl={setWahl} onAktion={onSpielerAktion} saisonNr={bilanzSaisonNr} />
    ) : (
      <LeerSicht />
    );
  }

  return (
    <div className="tbl-huelle" data-testid="office-transfer-bilanz">
      <div className="tbl">
        {reiter}
        {inhalt}
      </div>
    </div>
  );
}

/* ====================================================================== Ansicht 1: Bilanz */

function BilanzSicht({
  gameState,
  b,
  zeilen,
  sortierung,
  onSort,
  onOeffne,
  portrait,
  teamName,
  saisonNr,
}: {
  gameState: GameState;
  b: TransferBilanzRecord;
  zeilen: TransferBilanzZeile[];
  sortierung: { id: SpalteId; abwaerts: boolean };
  onSort: (id: SpalteId) => void;
  onOeffne: (playerId: string) => void;
  portrait: (id: string) => string | null;
  teamName: string;
  saisonNr: number;
}) {
  const g = b.gesamt;
  const breiteSumme = SPALTEN.reduce((s, x) => s + x.breite, 0);
  const sumEins = zeilen.reduce((s, z) => s + z.einsaetze, 0);
  const sumPp = zeilen.reduce((s, z) => s + z.pp, 0);
  const teamPp = b.kader?.reduce((s, k) => s + k.pp, 0) ?? 0;
  const draft = zeilen.length > 8;
  const gewichte = TRANSFER_BILANZ_GEWICHTE[b.charakter];
  const maxG = Math.max(...Object.values(gewichte));
  const bewertet = zeilen.filter((z) => z.bilanzwert != null);
  const meter = g.bilanzwert;
  const vertrauenHeute = gameState.seasonState.boardConfidence?.[b.teamId]?.value ?? null;
  const gebucht = b.vertrauen.wirkt ? b.vertrauen.gebuchtGesamt : 0;
  const freigabe = vertrauenHeute != null ? stufeFuerVertrauen(vertrauenHeute, vorstandStufenFuer(gameState)) : null;
  const sichtbar = draft ? [...zeilen].filter((z) => z.bilanzwert != null).sort((x, y) => (y.bilanzwert ?? 0) - (x.bilanzwert ?? 0)) : zeilen;
  const tabelle = draft ? [...sichtbar.slice(0, 3), ...sichtbar.slice(-3)].filter((z, i, a) => a.findIndex((q) => q.playerId === z.playerId) === i) : zeilen;
  const gewaehlt = sortierung;

  return (
    <div className="seite tb1">
      <section className="pan b-kopf" aria-label="Der Vorstand urteilt">
        <span className="vsb" style={{ width: "calc(8.6 * var(--tbu))" }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={VORSTAND_BILD[b.charakter]} alt={`Vorstand, ${CHARAKTER_NAME[b.charakter]}`} />
        </span>
        <div className="mitte">
          <div className="wer">
            <h2>{CHARAKTER_NAME[b.charakter]}</h2>
            <small>Vorstand der {teamName} · {CHARAKTER_ZEILE[b.charakter]}</small>
          </div>
          <div className="zitat" data-testid="tb-zitat">
            <Fett text={gesamtSatz(b)} />
          </div>
        </div>
        <div className="rechts2">
          <div className="gesamt">
            <span>
              <span className="gk">Transferphase Saison {saisonNr}</span>
              <Stempel stufe={g.stufe} gross />
            </span>
            <span className="sp" />
            <span className="e">
              {b.rang.liga != null ? (
                <>
                  Rang <b>{b.rang.liga} von {b.rang.ligaVon}</b> in der Liga<br />
                  {b.rang.alle} von {b.rang.alleVon} in beiden Ligen
                </>
              ) : (
                <>Noch kein Rang<br />ab 3 Einsätzen je Neuzugang</>
              )}
            </span>
          </div>
          <div className="kas4">
            <div className="ka"><strong className="t">{zeilen.length}</strong><small>{draft ? "Draft-Picks" : "Neuzugänge"}</small></div>
            <div className="ka"><strong className="t">{de(g.abloese, 2)} <small>C</small></strong><small>Ablösen</small></div>
            <div className="ka"><strong className="t">{de(g.pp, 1)} <small>PP</small></strong><small>{teamPp > 0 ? `${Math.round((g.pp / teamPp) * 100)} % der Team-PP` : "PP der Neuen"}</small></div>
            <div className="ka"><strong className={`t ${farbe(g.wertzuwachs)}`}>{vz(g.wertzuwachs, 2)} <small>C</small></strong><small>Wertzuwachs</small></div>
          </div>
        </div>
      </section>

      <section className="pan b-tab" aria-label="Neuzugänge">
        <div className="pk">
          <h2>{draft ? `Draft-Picks der Saison ${saisonNr}` : `Neuzugänge der Saison ${saisonNr}`}</h2>
          <small className="txt">
            {draft ? "die drei besten und drei schwächsten Picks, " : "seit dem Saisonwechsel verpflichtet, "}Stand nach Spieltag {b.spieltag} · Zeile anklicken für die Detailkarte
          </small>
        </div>
        <div style={{ flex: 1, minHeight: 0, display: "flex", flexDirection: "column" }}>
          <table className="tt" data-testid="tb-tabelle">
            <colgroup>
              {SPALTEN.map((s) => (
                <col key={s.id} style={{ width: `${(s.breite / breiteSumme) * 100}%` }} />
              ))}
            </colgroup>
            <thead>
              <tr>
                {SPALTEN.map((s) => (
                  <th
                    key={s.id}
                    className={`${s.links ? "l " : ""}${gewaehlt.id === s.id ? `an${gewaehlt.abwaerts ? "" : " auf"}` : ""}`}
                    aria-sort={gewaehlt.id === s.id ? (gewaehlt.abwaerts ? "descending" : "ascending") : "none"}
                    onClick={() => onSort(s.id)}
                  >
                    {s.titel}
                    {s.klein ? <small>{s.klein}</small> : null}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {tabelle.map((z) => {
                const d = z.ppJeEinsatz != null && z.sollPpJeEinsatz != null ? z.ppJeEinsatz - z.sollPpJeEinsatz : null;
                const dw = z.marktwertJetzt != null ? z.marktwertJetzt - z.abloese : null;
                const bild = portrait(z.playerId);
                return (
                  <tr key={z.playerId} style={{ "--kf": klassenFarbe(z.className) } as CSSProperties} onClick={() => onOeffne(z.playerId)} data-testid="tb-zeile">
                    <td className="l sp">
                      <span className="spz">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <SpielerBildLink id={z.playerId}>{bild ? <img className="p" src={bild} alt="" /> : <span className="p" />}</SpielerBildLink>
                        <span>
                          <b><SpielerLink id={z.playerId} als="span">{z.playerName}</SpielerLink>{z.verkauft ? " (verkauft)" : ""}</b>
                          <span className="u"><KlasseChip klasse={z.className} /><RasseChip rasse={z.race} /></span>
                        </span>
                      </span>
                    </td>
                    <td className="l"><Stempel stufe={z.stufe} /></td>
                    <td>{z.einsaetze}<small>{z.teambeste}× Teambeste</small></td>
                    <td>{de(z.pp, 1)}</td>
                    <td>{de(z.ppJeEinsatz, 2)}<small>Soll {de(z.sollPpJeEinsatz, 2)}</small></td>
                    <td className={farbe(d)}>{d != null ? vz(d, 2) : "–"}</td>
                    <td>{z.kaderRangPp != null ? `${z.kaderRangPp}.` : "–"}<small>{z.kaderRangOvrKauf != null ? `beim Kauf ${z.kaderRangOvrKauf}.` : "beim Kauf –"}</small></td>
                    <td>{z.top10}</td>
                    <td className={z.ausfallSpieltage ? "minus" : "null"}>{z.ausfallSpieltage}</td>
                    <td>{de(z.abloese, 2)}</td>
                    <td>{de(z.marktwertJetzt, 2)}</td>
                    <td className={farbe(dw)}>{dw != null ? vz(dw, 2) : "–"}</td>
                    <td>{de(z.gehaltSaison, 2)}<small>{de(z.gehaltSaison / Math.max(1, b.spieltageGesamt), 2)} je Spieltag</small></td>
                    <td className={farbe(z.ppJeC != null && b.liga.medianPpJeC != null ? z.ppJeC - b.liga.medianPpJeC : null)}>{de(z.ppJeC, 2)}<small>Liga {de(b.liga.medianPpJeC, 2)}</small></td>
                    <td><Moral von={z.moralKauf} bis={z.moralJetzt} /></td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr>
                <td className="l" style={{ paddingLeft: "calc(.7 * var(--tbu))" }}>{draft ? `Alle ${zeilen.length}` : zeilen.length === 1 ? "Der Neue" : `Alle ${zeilen.length}`}</td>
                <td className="l"><Stempel stufe={g.stufe} /></td>
                <td>{sumEins}</td>
                <td>{de(sumPp, 1)}</td>
                <td>{sumEins > 0 ? de(sumPp / sumEins, 2) : "–"}</td>
                <td></td>
                <td></td>
                <td>{zeilen.reduce((s, z) => s + z.top10, 0)}</td>
                <td>{zeilen.reduce((s, z) => s + z.ausfallSpieltage, 0)}</td>
                <td>{de(g.abloese, 2)}</td>
                <td>{de(zeilen.reduce((s, z) => s + (z.marktwertJetzt ?? 0), 0), 2)}</td>
                <td className={farbe(g.wertzuwachs)}>{vz(g.wertzuwachs, 2)}</td>
                <td>{de(zeilen.reduce((s, z) => s + z.gehaltSaison, 0), 2)}</td>
                <td></td>
                <td></td>
              </tr>
            </tfoot>
          </table>
        </div>
      </section>

      <div className="b-unten">
        <section className="pan" aria-label="Erwartung gegen Ergebnis">
          <div className="pk"><h2>Erwartung gegen Ergebnis</h2><span className="sp" /><small className="txt">PP je Einsatz</small></div>
          <div className="pb">
            {tabelle.map((z) => {
              const d = z.ppJeEinsatz != null && z.sollPpJeEinsatz != null ? z.ppJeEinsatz - z.sollPpJeEinsatz : null;
              const max = 5;
              return (
                <div className="zl" key={z.playerId} style={{ "--kf": klassenFarbe(z.className) } as CSSProperties}>
                  <b>{z.playerName.replace(/^Blood Cook /, "")}</b>
                  <span className="spur">
                    <i style={{ width: `${Math.min(100, ((z.ppJeEinsatz ?? 0) / max) * 100)}%` }} />
                    {z.sollPpJeEinsatz != null ? <u style={{ left: `${Math.min(100, (z.sollPpJeEinsatz / max) * 100)}%` }} /> : null}
                  </span>
                  <span className={`v ${farbe(d)}`}>{d != null ? vz(d, 2) : "–"}</span>
                </div>
              );
            })}
            <div className="leg"><span><i className="ba" />Ist</span><span><i className="ma" />Soll: Liga-Median im gleichen Marktwert-Band beim Kauf</span></div>
          </div>
        </section>

        <section className="pan" aria-label="Preis-Leistung in der Liga">
          <div className="pk"><h2>Preis-Leistung in der Liga</h2><span className="sp" /><small className="txt">{b.liga.neuzugaenge} Neuzugänge beider Ligen</small></div>
          <div className="pb"><Wolke b={b} zeilen={tabelle} /></div>
        </section>

        <section className="pan" aria-label="Transferphase der Liga">
          <div className="pk"><h2>Transferphase der Liga</h2><span className="sp" /><small className="txt">nur der Rang, keine Einzelurteile</small></div>
          <div className="pb"><LigaRang gameState={gameState} b={b} /></div>
        </section>
      </div>

      <section className="pan b-urteil" aria-label="So urteilt der Vorstand">
        <div className="pk"><h2>So urteilt der Vorstand</h2></div>
        <div className="pb sc">
          <div className="ab"><b>Gewichtung: {CHARAKTER_NAME[b.charakter]}</b></div>
          <div className="dok">
            {([
              ["Leistung", gewichte.leistung, "PP je Einsatz gegen das Soll beim Kauf"],
              ["Preis-Leistung", gewichte.preis, "PP je C Gehalt gegen den Liga-Median der Neuzugänge"],
              ["Wertentwicklung", gewichte.wert, "Marktwert jetzt gegen die Ablöse"],
              ["Einsatz", gewichte.einsatz, "Einsätze gegen den Kaderschnitt, Verletzungstage zählen nicht"],
            ] as const).map(([n, w, t]) => (
              <GewichtZeile key={n} name={n} wert={w} max={maxG} text={t} />
            ))}
          </div>
          <p className="txt" style={{ margin: "calc(.5 * var(--tbu)) 0 0" }}>
            Jeder Vorstand gewichtet nach seinem Charakter: <b>Kaufmann</b> {gew(TRANSFER_BILANZ_GEWICHTE.kaufmann)}, <b>Kassenwart</b> {gew(TRANSFER_BILANZ_GEWICHTE.kassenwart)}.
          </p>
          <div className="ab"><b>Fünf Stufen</b><span>Bilanzwert 0 bis 100</span></div>
          <div className="stufen">
            {TRANSFER_BILANZ_STUFEN.map((s) => (
              <FragmentStufe key={s.stufe} stufe={s.stufe} text={s.text} />
            ))}
          </div>
          <div className="ab"><b>Transferphase gesamt</b><span>nach Ablöse gewichtet</span></div>
          <div className="meter">
            <i /><i /><i /><i /><i />
            {meter != null ? <u style={{ left: `${Math.max(0, Math.min(100, meter))}%` }}><b className="t">{Math.round(meter)}</b></u> : null}
          </div>
          <div className="mskala"><span>0</span><span>30</span><span>45</span><span>58</span><span>70</span></div>
          <p className="txt" style={{ margin: "calc(.45 * var(--tbu)) 0 0" }}>
            {bewertet.length > 0 ? (
              <>
                {bewertet.slice(0, 4).map((z, i) => (
                  <span key={z.playerId}>{i > 0 ? " · " : ""}<b>{z.playerName.replace(/^Blood Cook /, "")} {Math.round(z.bilanzwert ?? 0)}</b></span>
                ))}
                {bewertet.length > 4 ? ` und ${bewertet.length - 4} weitere` : ""}.{" "}
                {zeilen.some((z) => z.stufe === 0) ? `Wer unter ${TRANSFER_BILANZ_MINDEST_EINSAETZE} Einsätzen hat, zählt erst mit, wenn die Einsätze erreicht sind.` : ""}
              </>
            ) : (
              <>Noch hat kein Neuzugang {TRANSFER_BILANZ_MINDEST_EINSAETZE} Einsätze: ein Urteil gibt es erst dann.</>
            )}
          </p>
          <div className="ab"><b>Wirkung aufs Vertrauen</b>{b.vertrauen.wirkt ? <span className="neu-m">gebucht</span> : <span className="neu-m">nur Anzeige</span>}</div>
          <div className="vert">
            <div className="ka"><strong className="t">{vertrauenHeute != null ? de(vertrauenHeute - gebucht, 1) : "–"}</strong><small>Vertrauen ohne Bilanz</small></div>
            <span>+</span>
            <div className="ka"><strong className={`t ${farbe(gebucht)}`}>{vz(gebucht, 2)}</strong><small>Stand der Bilanz</small></div>
            <span>=</span>
            <div className="ka"><strong className="t">{vertrauenHeute != null ? de(vertrauenHeute, 1) : "–"}</strong><small>{freigabe ? `Freigabe ${Math.round(freigabe.anteil * 100)} %` : "Vertrauen heute"}</small></div>
          </div>
          <p className="txt" style={{ margin: "calc(.55 * var(--tbu)) 0 0" }} data-testid="tb-vertrauen-text">{vertrauenSatz(b)}</p>
          <div className="wirk">
            {([[5, "+0,30", "plus"], [4, "+0,15", "plus"], [3, "±0", "null"], [2, "−0,15", "minus"], [1, "−0,30", "minus"]] as const).map(([u, w, f]) => (
              <span key={u}><Stempel stufe={u} /><b className={`t ${f}`}>{w}</b></span>
            ))}
          </div>
          <p className="txt" style={{ margin: "auto 0 0", paddingTop: "calc(.5 * var(--tbu))", borderTop: "1px solid var(--linie)" }}>
            Der Vorstand nimmt kein Geld und sperrt keinen Verkauf. Ein schwaches Urteil kostet nur Vertrauen, also Freigabe.
          </p>
        </div>
      </section>
    </div>
  );
}

const gew = (g: { leistung: number; preis: number; wert: number; einsatz: number }) => `${g.leistung} / ${g.preis} / ${g.wert} / ${g.einsatz}`;

function GewichtZeile({ name, wert, max, text }: { name: string; wert: number; max: number; text: string }) {
  return (
    <>
      <span>{name}</span>
      <span className="bal"><i style={{ width: `${(wert / max) * 100}%` }} /></span>
      <b className="t">{wert} %</b>
      <small>{text}</small>
    </>
  );
}

function FragmentStufe({ stufe, text }: { stufe: TransferBilanzStufe; text: string }) {
  return (
    <>
      <Stempel stufe={stufe} />
      <span>{text}</span>
    </>
  );
}

/** Rang der Transferphase aller Teams der eigenen Liga: nur Rang und Kuerzel, nie Urteil oder Zahlen (Chris 07.12., Punkt 5). */
function LigaRang({ gameState, b }: { gameState: GameState; b: TransferBilanzRecord }) {
  const seasonId = b.seasonId;
  const alle = (gameState.seasonState.transferBilanzen ?? []).filter((x) => x.seasonId === seasonId && x.anlass === b.anlass && x.rang.liga != null);
  const tier = gameState.seasonState.leagueByTeamId?.[b.teamId] ?? null;
  const gleiche = alle
    .filter((x) => (tier ? gameState.seasonState.leagueByTeamId?.[x.teamId] === tier : true))
    .sort((x, y) => (x.rang.liga ?? 99) - (y.rang.liga ?? 99));
  const kuerzel = (id: string) => gameState.teams.find((t) => t.teamId === id)?.shortCode ?? id;
  if (gleiche.length === 0) return <p className="txt">Noch ist in der Liga kein Rang vergeben: er entsteht, sobald Neuzugänge 3 Einsätze haben.</p>;
  return (
    <>
      <div className="ligarang" data-testid="tb-ligarang" style={{ ["--lr-spalten" as string]: Math.max(1, Math.ceil(gleiche.length / 2)) }}>
        {gleiche.map((x) => (
          <span key={x.teamId} className={x.teamId === b.teamId ? "ich" : ""} title={x.teamId === b.teamId ? "Dein Team" : "Rang der Transferphase"}>
            <em className="t">{x.rang.liga}</em>
            <b>{kuerzel(x.teamId)}</b>
          </span>
        ))}
      </div>
      <p className="txt" style={{ margin: "auto 0 0" }}>
        Jeder Manager sieht von den anderen Teams nur diesen Rang. Wer wen geholt hat und wie der Vorstand die Einzelnen sieht, bleibt beim eigenen Team.
      </p>
    </>
  );
}

function Wolke({ b, zeilen }: { b: TransferBilanzRecord; zeilen: TransferBilanzZeile[] }) {
  const punkte = b.ligaPunkte ?? [];
  const W = 430;
  const H = 178;
  const L = 26;
  const B = 20;
  const T = 6;
  const R = 6;
  const xs = [...punkte.map((p) => p[0]), ...zeilen.map((z) => z.gehaltSaison)];
  const ys = [...punkte.map((p) => p[1]), ...zeilen.map((z) => z.ppJeEinsatz ?? 0)];
  const maxX = Math.max(8, Math.ceil(Math.max(...xs, 1) / 4) * 4);
  const maxY = Math.max(3, Math.ceil(Math.max(...ys, 1)));
  const x = (v: number) => L + (v / maxX) * (W - L - R);
  const y = (v: number) => H - B - (v / maxY) * (H - B - T);
  const median = (() => {
    const s = punkte.map((p) => p[1]).sort((a, c) => a - c);
    if (s.length === 0) return null;
    const m = Math.floor(s.length / 2);
    return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
  })();
  const yTicks = Array.from({ length: maxY + 1 }, (_, i) => i);
  const xTicks = Array.from({ length: 5 }, (_, i) => Math.round((maxX / 4) * i));
  return (
    <>
      <svg className="wolke" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="PP je Einsatz gegen Gehalt je Saison">
        {yTicks.map((v) => (
          <g key={`y${v}`}>
            <line x1={L} x2={W - R} y1={y(v)} y2={y(v)} stroke="rgba(244,230,196,.1)" />
            <text x={L - 6} y={y(v) + 4} textAnchor="end">{v}</text>
          </g>
        ))}
        {xTicks.map((v) => (
          <text key={`x${v}`} x={x(v)} y={H - 5} textAnchor="middle">{v}{v === maxX ? " C" : ""}</text>
        ))}
        {median != null ? (
          <>
            <line x1={L} x2={W - R} y1={y(median)} y2={y(median)} stroke="#f0c35a" strokeDasharray="4 4" strokeOpacity=".8" />
            <text x={W - R - 2} y={y(median) - 4} textAnchor="end" style={{ fill: "#f0c35a" }}>Liga-Median {de(median, 2)}</text>
          </>
        ) : null}
        {punkte.map((p, i) => (
          <circle key={i} cx={x(p[0])} cy={y(p[1])} r={3.2} fill="#4a566b" stroke="#4a566b" strokeWidth={1.2} />
        ))}
        {zeilen.map((z) => (
          <g key={z.playerId}>
            <circle cx={x(z.gehaltSaison)} cy={y(z.ppJeEinsatz ?? 0)} r={5.5} fill={klassenFarbe(z.className)} stroke="#06080c" strokeWidth={1.5} fillOpacity={z.bilanzwert == null ? 0.35 : 1} />
            <text className="n" x={x(z.gehaltSaison) + 9} y={y(z.ppJeEinsatz ?? 0) + 4}>{z.playerName.replace(/^Blood Cook /, "").split(" ")[0]}</text>
          </g>
        ))}
      </svg>
      <div className="leg"><span>hoch: PP je Einsatz</span><span>quer: Gehalt je Saison</span><span><i className="pk1" />andere Teams, ab 3 Einsätzen</span></div>
    </>
  );
}

/* ====================================================================== Ansicht 2: Detail */

function DetailSicht({
  gameState,
  b,
  z,
  portrait,
  onWahl,
  onAktion,
  saisonNr,
}: {
  gameState: GameState;
  b: TransferBilanzRecord;
  z: TransferBilanzZeile;
  portrait: (id: string) => string | null;
  onWahl: (id: string) => void;
  onAktion?: TransferBilanzSpielerAktion;
  saisonNr: number;
}) {
  const bild = portrait(z.playerId);
  const gewichte = b.gewichte;
  const disziplinName = (id: string) => gameState.disciplines.find((d) => d.id === id)?.name ?? id;
  const ids = gameState.season.matchdayIds ?? [];
  const slots = (() => {
    const out: Array<{ tag: number; disziplin: string | null; name: string }> = [];
    for (let i = 0; i < Math.min(b.spieltag, ids.length); i += 1) {
      const e = getSeasonDisciplineScheduleEntry(gameState, ids[i]!);
      for (const d of [e?.discipline1, e?.discipline2]) {
        out.push({ tag: i + 1, disziplin: d?.disciplineId ?? null, name: d?.displayName ?? (d?.disciplineId ? disziplinName(d.disciplineId) : "–") });
      }
    }
    return out;
  })();
  const felder = z.felder ?? [];
  const feldFuer = (tag: number, disziplin: string | null) => felder.find((f) => f[0] === tag && f[1] === disziplin) ?? null;
  const tage = Array.from(new Set(slots.map((s) => s.tag)));
  const kompakt = tage.length > 10;
  const beste = [...felder].sort((a, c) => c[2] - a[2]).slice(0, 3);
  const kader = b.kader ?? [];
  const delta = (a: number | null, c: number | null) => (a != null && c != null ? c - a : null);
  const rd = z.kaderRangOvrKauf != null && z.kaderRangPp != null ? z.kaderRangOvrKauf - z.kaderRangPp : null;
  const d = z.ppJeEinsatz != null && z.sollPpJeEinsatz != null ? z.ppJeEinsatz - z.sollPpJeEinsatz : null;
  const teile: Array<[string, number | null, number]> = [
    ["Leistung", z.leistung, gewichte.leistung],
    ["Preis-Leistung", z.preis, gewichte.preis],
    ["Wertentwicklung", z.wert, gewichte.wert],
    ["Einsatz", z.einsatz, gewichte.einsatz],
  ];
  const balkenKlasse = (v: number) => (v >= 58 ? "g" : v >= 45 ? "" : v >= 30 ? "a" : "w");
  const gespielteLieblinge = z.lieblinge.filter((l) => l.einsaetze > 0).length;
  const vertragText = z.vertragBisSaison != null ? bisEinschlText(z.vertragBisSaison) : "–";
  const KUERZEL = "Spieltag";

  return (
    <div className="seite tb2">
      <section className="pan d-wer" aria-label="Neuzugang">
        <div className="wahl">
          {b.zeilen.slice(0, 8).map((x) => {
            const p = portrait(x.playerId);
            return (
              <button key={x.playerId} type="button" className={x.playerId === z.playerId ? "an" : ""} title={x.playerName} onClick={() => onWahl(x.playerId)}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {p ? <img src={p} alt={x.playerName} /> : <span>{x.playerName.slice(0, 2)}</span>}
              </button>
            );
          })}
        </div>
        <div className="bild" style={{ "--kf": klassenFarbe(z.className) } as CSSProperties}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {bild ? <SpielerBildLink id={z.playerId}><img className="g" src={bild} alt="" /></SpielerBildLink> : null}
          <span className="stp"><Stempel stufe={z.stufe} gross /></span>
          <div className="un">
            <h2><SpielerLink id={z.playerId}>{z.playerName}</SpielerLink></h2>
            <div className="u">
              <KlasseChip klasse={z.className} />
              <RasseChip rasse={z.race} />
              <span className="ovr">OVR <b className="t">{de(z.ovr, 1)}</b></span>
            </div>
          </div>
        </div>
        <div className="kauf">
          <span>Verpflichtet</span><b>{z.quelle === "draft" ? "Draft, Saison 1" : z.quelle === "liga" ? `Aus der Liga, Saison ${saisonNr}` : `Transferfenster, Saison ${saisonNr}`}</b>
          <span>Ablöse</span><b className="gr t">{C(z.abloese)}<small>Marktwert beim Kauf {C(z.marktwertKauf)}</small></b>
          <span>Gehalt</span><b className="gr t">{C(z.gehaltSaison)} je Saison<small>{C(z.gehaltSaison / Math.max(1, b.spieltageGesamt))} je Spieltag</small></b>
          <span>Vertrag</span><b>{vertragText}</b>
          <span>Kaderrang beim Kauf</span><b>{z.kaderRangOvrKauf != null ? `${z.kaderRangOvrKauf}. von ${z.kaderGroesse} nach OVR` : "–"}</b>
        </div>
        <div className="vz2">
          <span className="vsb" style={{ width: "calc(4.2 * var(--tbu))", height: "calc(4.9 * var(--tbu))" }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={VORSTAND_BILD[b.charakter]} alt="" />
          </span>
          <div className="zitat k"><Fett text={urteilsSatz(b.charakter, z)} /></div>
        </div>
      </section>

      <div className="d-mitte">
        <section className="pan d-tage" aria-label="Einsätze">
          <div className="pk">
            <h2>Einsätze {KUERZEL} 1 bis {b.spieltag}</h2>
            <small className="txt">{z.einsaetze} von {slots.length} Disziplinen · {de(z.pp, 1)} PP · {z.teambeste}× Teambeste{z.ausfallSpieltage ? ` · ${z.ausfallSpieltage} Spieltage verletzt` : ""}</small>
            <span className="sp" />
            <small className="txt">PP · Rang im Team · Rang beider Ligen</small>
          </div>
          <div className="pb">
            {z.felder == null ? (
              <p className="txt">Für diesen Spieler liegt kein Einsatz-Raster vor (beim Draft in Saison 1 tragen nur die drei besten und die drei schwächsten Picks eines).</p>
            ) : (
              <div className={`tage${kompakt ? " kompakt" : ""}`} style={{ "--kf": klassenFarbe(z.className) } as CSSProperties}>
                {tage.map((tag) => (
                  <div className="tag" key={tag}>
                    <em>{KUERZEL} {tag}</em>
                    {slots.filter((s) => s.tag === tag).map((s, i) => {
                      const f = feldFuer(tag, s.disziplin);
                      const ikon = getDisciplineIconSrc(s.disziplin, s.name);
                      const kopf = (
                        <span className="dn">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          {ikon ? <img src={ikon} alt="" /> : null}
                          {s.name}
                        </span>
                      );
                      if (f) {
                        return (
                          <div key={i} className={`ez${f[3] === 1 ? " b1" : ""}`}>
                            {kopf}
                            <i className="saeule" style={{ height: `${Math.min(100, (f[2] / 5) * 100)}%` }} />
                            <strong className="t">{de(f[2], 2)}</strong>
                            <small><b>{f[3]}.</b> im Team<br />{f[4]}. von {f[5]}</small>
                          </div>
                        );
                      }
                      if (z.ausfallTage?.includes(tag)) {
                        return (
                          <div key={i} className="ez verl">
                            {kopf}
                            <small>verletzt</small>
                          </div>
                        );
                      }
                      return (
                        <div key={i} className="ez aus">
                          {kopf}
                          <small>nicht aufgestellt</small>
                        </div>
                      );
                    })}
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        <div className="d-mitte2">
          <section className="pan" aria-label="Beste Disziplinen">
            <div className="pk"><h2>Beste Disziplinen</h2><span className="sp" /><small className="txt">nach PP</small></div>
            <div className="pb">
              <div className="bd">
                {beste.map((f) => {
                  const ikon = getDisciplineIconSrc(f[1], disziplinName(f[1]));
                  return (
                    <FragmentBest key={`${f[0]}-${f[1]}`} ikon={ikon} name={disziplinName(f[1])} text={`Spieltag ${f[0]} · ${f[3]}. im Team · ${f[4]}. von ${f[5]}`} pp={f[2]} />
                  );
                })}
                {beste.length < 3 ? (
                  <>
                    <span />
                    <span><small>{beste.length === 0 ? "Noch kein Einsatz." : `Erst ${beste.length} ${beste.length === 1 ? "Einsatz" : "Einsätze"}: mehr Disziplinen gibt es noch nicht.`}</small></span>
                    <span />
                  </>
                ) : null}
              </div>
            </div>
          </section>

          <section className="pan" aria-label="Kaderrang nach PP">
            <div className="pk"><h2>Kaderrang nach PP</h2><span className="sp" /><small className="txt">Rang 1 = bester</small></div>
            <div className="pb">
              {kader.length === 0 ? (
                <p className="txt">Für dieses Team liegt keine Kaderliste vor.</p>
              ) : (
                <div className="kr">
                  {kader.slice(0, 11).map((k, j) => {
                    const ich = k.playerId === z.playerId;
                    const max = kader[0]!.pp || 1;
                    return (
                      <FragmentKader key={k.playerId} playerId={k.playerId} nr={j + 1} name={k.name} ich={ich} neu={k.neu} anteil={(k.pp / max) * 100} pp={k.pp} schnitt={j === 5} />
                    );
                  })}
                </div>
              )}
            </div>
          </section>
        </div>
      </div>

      <section className="pan d-rechnung" aria-label="Erwartung beim Kauf gegen heute">
        <div className="pk"><h2>Erwartung beim Kauf gegen heute</h2></div>
        <div className="pb sc">
          <div className="eh">
            <span className="h">Maßstab</span><span className="h">Erwartung</span><span className="h">Heute</span><span className="h">±</span>
            <span>Kaderrang<small>OVR-Rang beim Kauf, PP-Rang heute</small></span><b className="s t">{z.kaderRangOvrKauf != null ? `${z.kaderRangOvrKauf}.` : "–"}</b><b className="t">{z.kaderRangPp != null ? `${z.kaderRangPp}.` : "–"}</b><em className={farbe(rd)}>{rd != null ? `${rd > 0 ? "+" : rd < 0 ? "−" : "±"}${Math.abs(rd)} Pl.` : "–"}</em>
            <i className="tr2" />
            <span>PP je Einsatz<small>Liga-Median im Marktwert-Band</small></span><b className="s t">{de(z.sollPpJeEinsatz, 2)}</b><b className="t">{de(z.ppJeEinsatz, 2)}</b><em className={farbe(d)}>{d != null ? vz(d, 2) : "–"}</em>
            <i className="tr2" />
            <span>PP je C Gehalt<small>gegen den Liga-Median der Neuzugänge</small></span><b className="s t">{de(b.liga.medianPpJeC, 2)}</b><b className="t">{de(z.ppJeC, 2)}</b><em className={farbe(delta(b.liga.medianPpJeC, z.ppJeC))}>{delta(b.liga.medianPpJeC, z.ppJeC) != null ? vz(delta(b.liga.medianPpJeC, z.ppJeC)!, 2) : "–"}</em>
            <i className="tr2" />
            <span>Marktwert<small>Ablöse gegen Marktwert jetzt</small></span><b className="s t">{de(z.abloese, 2)}</b><b className="t">{de(z.marktwertJetzt, 2)}</b><em className={farbe(z.marktwertJetzt != null ? z.marktwertJetzt - z.abloese : null)}>{z.marktwertJetzt != null ? `${vz(z.marktwertJetzt - z.abloese, 2)} C` : "–"}</em>
            <i className="tr2" />
            <span>Einsätze<small>Kaderschnitt nach {b.spieltag} Spieltagen</small></span><b className="s t">{de(b.liga.kaderschnittEinsaetze, 1)}</b><b className="t">{z.einsaetze}</b><em className={farbe(b.liga.kaderschnittEinsaetze != null ? z.einsaetze - b.liga.kaderschnittEinsaetze : null)}>{b.liga.kaderschnittEinsaetze != null ? vz(z.einsaetze - b.liga.kaderschnittEinsaetze, 1) : "–"}</em>
            <i className="tr2" />
            <span>Moral<small>am Kauftag gegen heute</small></span>
            <b className="s t">{z.moralKauf ?? "–"}</b>
            <b className="t" style={{ display: "flex", justifyContent: "flex-end", alignItems: "center" }}>{z.moralJetzt != null ? <BcMoralGesicht wert={z.moralJetzt} groesse={20} /> : "–"}</b>
            <em className={farbe(delta(z.moralKauf, z.moralJetzt))}>{delta(z.moralKauf, z.moralJetzt) != null ? vz(delta(z.moralKauf, z.moralJetzt)!, 0) : "–"}</em>
          </div>

          <div className="ab" style={{ marginTop: "calc(1 * var(--tbu))" }}><b>So rechnet {CHARAKTER_NAME[b.charakter].replace("Der ", "der ")}</b><span>Teilwert × Gewicht</span></div>
          {z.bilanzwert != null ? (
            <>
              <div className="teile">
                {teile.map(([n, v, w]) => (
                  <FragmentTeil key={n} name={n} wert={v} gewicht={w} klasse={v != null ? balkenKlasse(v) : ""} />
                ))}
              </div>
              <div className="meter" style={{ marginTop: "calc(2.1 * var(--tbu))" }}>
                <i /><i /><i /><i /><i />
                <u style={{ left: `${Math.max(0, Math.min(100, z.bilanzwert))}%` }}><b className="t">{Math.round(z.bilanzwert)}</b></u>
              </div>
              <div className="mskala"><span>Fehlgriff</span><span>Enttäuscht</span><span>Solide</span><span>Gut</span><span>Volltreffer</span></div>
              <p className="txt" style={{ margin: "calc(.5 * var(--tbu)) 0 0" }}>50 heißt: genau wie erwartet. Der weiße Strich in jedem Balken ist diese Erwartung.</p>
            </>
          ) : (
            <>
              <p className="txt">
                Unter <b>{TRANSFER_BILANZ_MINDEST_EINSAETZE} Einsätzen</b> rechnet der Vorstand keinen Bilanzwert: wenige Auftritte sagen zu wenig. Die Zahlen oben stehen trotzdem da, und der Einsatz-Teil zählt mit, sobald das Urteil fällt: wer gekauft wird und nicht spielt, wird dafür nicht belohnt.
              </p>
              <div className="kas2">
                <div className="ka"><strong className="t">{z.einsaetze} <small>von {TRANSFER_BILANZ_MINDEST_EINSAETZE}</small></strong><small>Einsätze bis zum Urteil</small></div>
                <div className="ka"><strong className="t">Saisonende</strong><small>spätestens dann, mit dem was da ist</small></div>
              </div>
            </>
          )}

          <div className="ab" style={{ marginTop: "calc(1 * var(--tbu))" }}><b>Richtig eingesetzt?</b><span>die drei Lieblings-Disziplinen aus dem Profil</span></div>
          <div className="gen">
            {z.lieblinge.map((l) => {
              const ikon = getDisciplineIconSrc(l.disciplineId, disziplinName(l.disciplineId));
              const f = felder.filter((x) => x[1] === l.disciplineId);
              return (
                <FragmentLiebling key={l.disciplineId} ikon={ikon} name={disziplinName(l.disciplineId)} pp={f.length ? f.reduce((s, x) => s + x[2], 0) / f.length : null} einsaetze={l.einsaetze} />
              );
            })}
          </div>
          <p className="txt" style={{ margin: "calc(.5 * var(--tbu)) 0 0" }}>
            {z.lieblinge.length === 0
              ? "Für diesen Spieler sind keine Lieblings-Disziplinen hinterlegt."
              : gespielteLieblinge === z.lieblinge.length
                ? `Alle ${z.lieblinge.length} Lieblings-Disziplinen gespielt.`
                : `${gespielteLieblinge} von ${z.lieblinge.length} Lieblings-Disziplinen gespielt. Das trennt einen schwachen Kauf vom falschen Einsatz.`}
          </p>

          <div style={{ marginTop: "auto" }}>
            <div className="ab"><b>Was jetzt?</b><span>deine Entscheidung, der Vorstand sperrt nichts</span></div>
            <div className="akt">
              <button type="button" disabled={!onAktion} onClick={() => onAktion?.("profil", z.playerId)}>Spielerprofil</button>
              <button type="button" disabled={!onAktion} onClick={() => onAktion?.("einsatzliste", z.playerId)}>Einsatzliste</button>
              <button type="button" disabled={!onAktion || z.verkauft} onClick={() => onAktion?.("verkaufen", z.playerId)}>Verkaufen</button>
            </div>
            <p className="txt" style={{ margin: "calc(.5 * var(--tbu)) 0 0", fontSize: "calc(.86 * var(--tbu))" }}>Verkaufen ist immer erlaubt. Verlängern geht erst, wenn der Vertrag ausläuft.</p>
          </div>
        </div>
      </section>
    </div>
  );
}

function FragmentBest({ ikon, name, text, pp }: { ikon: string | null; name: string; text: string; pp: number }) {
  return (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {ikon ? <img src={ikon} alt="" /> : <span />}
      <span><b>{name}</b><small>{text}</small></span>
      <strong className="t">{de(pp, 2)} <small>PP</small></strong>
    </>
  );
}

function FragmentKader({ playerId, nr, name, ich, neu, anteil, pp, schnitt }: { playerId: string; nr: number; name: string; ich: boolean; neu: boolean; anteil: number; pp: number; schnitt: boolean }) {
  return (
    <>
      <span>{nr}</span>
      <b className={ich ? "ich" : ""} style={neu && !ich ? { color: "var(--tinte)" } : undefined}><SpielerLink id={playerId}>{name}</SpielerLink></b>
      <span className="bal"><i className={ich ? "" : "b"} style={{ width: `${Math.max(2, anteil)}%`, ...(ich ? {} : neu ? { opacity: 0.75 } : { background: "#4a566b" }) }} /></span>
      <em className="t">{de(pp, 1)}</em>
      {schnitt ? <i className="cut"><u>die besten 6</u></i> : null}
    </>
  );
}

function FragmentTeil({ name, wert, gewicht, klasse }: { name: string; wert: number | null; gewicht: number; klasse: string }) {
  return (
    <>
      <span>{name}</span>
      <span className="bal">{wert != null ? <><i className={klasse} style={{ width: `${wert}%` }} /><u style={{ left: "50%" }} /></> : null}</span>
      <b className="t">{wert != null ? Math.round(wert) : "–"}</b>
      <small>× {gewicht} %</small>
    </>
  );
}

function FragmentLiebling({ ikon, name, pp, einsaetze }: { ikon: string | null; name: string; pp: number | null; einsaetze: number }) {
  return (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {ikon ? <img src={ikon} alt="" /> : <span />}
      <span>{name}</span>
      {einsaetze > 0 && pp != null ? <b className="t">{de(pp, 2)} PP</b> : <b className="n">nicht aufgestellt</b>}
    </>
  );
}

/* ====================================================================== noch keine Bilanz */

function LeerSicht() {
  return (
    <div className="seite tb1" style={{ gridTemplateColumns: "minmax(0,1fr)", gridTemplateRows: "minmax(0,1fr)" }}>
      <section className="pan" aria-label="Keine Neuzugänge">
        <div className="pk"><h2>Transfer-Bilanz</h2></div>
        <div className="pb">
          <div className="leer" data-testid="tb-leer">
            <b>Keine Neuzugänge in dieser Bilanz</b>
            Du hast in dieser Saison keinen Spieler geholt.
          </div>
        </div>
      </section>
    </div>
  );
}

export { TRANSFER_BILANZ_STUFEN_WORT };
