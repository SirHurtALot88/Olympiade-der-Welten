"use client";

/**
 * TABELLE einer Auslandsliga (Saisonstand): Platz, Klub, Spiele, Bilanz 3P-2P-U-N, Verhaeltnis, Punkte, Platz der Vorsaison.
 * Liest nur `weltTabelle` (= `schattenTabelle` der Schnell-Wertung); sortierbar wie alle Tabellen, Standard ist die gebuchte Reihenfolge.
 */
import { useMemo, useState } from "react";

import { BcPanel, BcTable, NamenLink, type BcTableColumn } from "@/components/foundation/broadcast";
import type { GameState } from "@/lib/data/olyDataTypes";
import { gmTitelDeutsch } from "@/lib/foundation/anzeige-labels";
import { weltGewertetBis, weltKlubGm, weltTabelle, type WeltKontinent } from "@/lib/schatten/schatten-anzeige";
import type { SchattenTabellenZeile } from "@/lib/schatten/schatten-wertung-spielstand";
import { weltKlub } from "@/lib/schatten/schatten-anzeige";
import { BILANZ_KOPF } from "@/lib/standings/standings-bilanz";

import { KlubMarke, WELT_INFO, mitVorzeichen } from "./WeltTeile";

type Schluessel = "platz" | "name" | "gm" | "spiele" | "bilanz" | "verh" | "punkte" | "vor";

const WECHSEL = {
  aufsteiger: { text: "Aufsteiger", klasse: "wlt-plus" },
  absteiger: { text: "Absteiger", klasse: "wlt-minus" },
  steigtAuf: { text: "steigt auf", klasse: "wlt-plus" },
  steigtAb: { text: "steigt ab", klasse: "wlt-minus" },
} as const;

export default function WeltTabelle({
  gameState,
  kontinent,
  stufe,
  saisonText,
  kompakt = false,
  onOpenTeam,
}: {
  /** Klick auf den Klubnamen öffnet seine Teamseite. */
  onOpenTeam?: (teamId: string) => void;
  gameState: Pick<GameState, "schattenWelt" | "season">;
  kontinent: WeltKontinent;
  stufe: 1 | 2;
  saisonText?: string;
  /** Schmale Fassung fuer die Randspalte (Platz, Team, Bilanz, Punkte). */
  kompakt?: boolean;
}) {
  const { zeilen, gewertet } = useMemo(() => weltTabelle(gameState, kontinent.id, stufe), [gameState, kontinent.id, stufe]);
  const [sort, setSort] = useState<{ k: Schluessel; auf: boolean }>({ k: "platz", auf: true });
  const liga = kontinent.ligen.find((l) => l.stufe === stufe);
  const bis = weltGewertetBis(gameState);
  const wert: Record<Schluessel, (z: SchattenTabellenZeile) => number | string> = {
    platz: (z) => z.platz,
    name: (z) => z.name,
    gm: (z) => weltKlubGm(gameState, z.klubId)?.name ?? "",
    spiele: (z) => z.spiele,
    bilanz: (z) => z.siege3 * 3 + z.siege2 * 2 + z.remis,
    verh: (z) => z.verhaeltnis,
    punkte: (z) => z.punkte,
    vor: (z) => z.platzVorsaison ?? 99,
  };
  const sortiert = useMemo(() => {
    const f = wert[sort.k];
    const liste = [...zeilen];
    liste.sort((a, b) => {
      const x = f(a);
      const y = f(b);
      const d = typeof x === "string" ? x.localeCompare(String(y), "de") : (x as number) - (y as number);
      return (sort.auf ? d : -d) || a.platz - b.platz;
    });
    return liste;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [zeilen, sort]);
  const klick = (k: Schluessel, startAuf: boolean) => setSort((s) => (s.k === k ? { k, auf: !s.auf } : { k, auf: startAuf }));
  const kopf = (k: Schluessel, text: string, startAuf = false): Pick<BcTableColumn<SchattenTabellenZeile>, "kopf" | "onKopf" | "aktiv"> => ({
    kopf: text,
    onKopf: () => klick(k, startAuf),
    aktiv: sort.k === k,
  });
  const spalten: BcTableColumn<SchattenTabellenZeile>[] = [
    { key: "platz", breite: "46px", rechts: true, ...kopf("platz", "#", true), render: (z) => <span className="wlt-zahl">{z.platz}</span> },
    {
      key: "name",
      breite: "minmax(0,1fr)",
      ...kopf("name", "Team", true),
      render: (z) => {
        const stamm = weltKlub(z.klubId);
        return (
          <span className="wlt-name">
            {stamm ? <KlubMarke klub={stamm} /> : null}
            <b>
              {onOpenTeam ? (
                <NamenLink onOpen={() => onOpenTeam(z.klubId)} titel={`${z.name} · Teamseite öffnen`} testId="welt-klub-name">
                  {z.name}
                </NamenLink>
              ) : (
                z.name
              )}
            </b>
            {kompakt ? null : <small>{z.kuerzel}</small>}
            {z.wechsel ? <small className={WECHSEL[z.wechsel].klasse}>{WECHSEL[z.wechsel].text}</small> : null}
          </span>
        );
      },
    },
    {
      key: "gm",
      breite: "minmax(0,0.9fr)",
      ...kopf("gm", "GM", true),
      render: (z) => {
        const gm = weltKlubGm(gameState, z.klubId);
        if (!gm) return <span className="wlt-leise">–</span>;
        return (
          <span className="wlt-name" data-testid="welt-gm" data-bc-tip={`${gm.rasse} · ${gmTitelDeutsch(gm)}. ${gm.satz} Achtet im Kader auf: ${gm.achtetAuf}.${gm.wechsel ? ` Seit Saison ${gm.wechsel.seit} im Amt, Vorgänger: ${gm.wechsel.vorher}.` : ""}`}>
            <b>{gm.name}</b>
            <small>{gm.rasse} · {gmTitelDeutsch(gm)}</small>
          </span>
        );
      },
    },
    { key: "spiele", breite: "64px", rechts: true, ...kopf("spiele", "Sp"), render: (z) => <span className="wlt-zahl">{z.spiele}</span> },
    {
      key: "bilanz",
      breite: "120px",
      rechts: true,
      ...kopf("bilanz", BILANZ_KOPF),
      render: (z) => (
        <span className="wlt-zahl" data-bc-tip="Siege mit 3 Punkten (Disziplin mit 5 oder 6 Plätzen) · Siege mit 2 Punkten · Unentschieden · Niederlagen">
          <span className="wlt-drei">{z.siege3}</span>-{z.siege2}-{z.remis}-{z.niederlagen}
        </span>
      ),
    },
    {
      key: "verh",
      breite: "88px",
      rechts: true,
      ...kopf("verh", "Verh."),
      render: (z) => <span className={`wlt-zahl ${z.verhaeltnis > 0 ? "wlt-plus" : z.verhaeltnis < 0 ? "wlt-minus" : "wlt-leise"}`} data-bc-tip="Summe der Duell-Verhältnisse der Saison: wie klar die Duelle gewonnen oder verloren wurden. Entscheidet bei Punktgleichheit.">{mitVorzeichen(z.verhaeltnis)}</span>,
    },
    { key: "vor", breite: "86px", rechts: true, ...kopf("vor", "Vorjahr", true), render: (z) => <span className="wlt-zahl wlt-leise">{z.platzVorsaison != null ? `${z.platzVorsaison}.` : "–"}</span> },
    { key: "punkte", breite: "64px", rechts: true, ...kopf("punkte", "Pkt"), render: (z) => <span className="wlt-zahl wlt-punkte">{z.punkte}</span> },
  ];
  // „Vorjahr" gibt es erst ab Saison 2; vorher bliebe die Spalte leer.
  const hatVorjahr = zeilen.some((z) => z.platzVorsaison != null);
  // Die GM-Spalte nur in Spielen mit Auslands-GMs.
  const hatGm = Boolean(gameState.schattenWelt?.teams.some((t) => t.gm));
  const alleSpalten = spalten.filter((sp) => (hatVorjahr || sp.key !== "vor") && (hatGm || sp.key !== "gm"));
  const sichtbar = kompakt ? alleSpalten.filter((sp) => ["platz", "name", "bilanz", "punkte"].includes(sp.key)).map((sp) => (sp.key === "platz" ? { ...sp, breite: "34px" } : sp.key === "bilanz" ? { ...sp, breite: "92px" } : sp.key === "punkte" ? { ...sp, breite: "46px" } : sp)) : alleSpalten;
  return (
    <BcPanel
      className={`wlt-tafel${kompakt ? " wlt-tafel--kompakt" : ""}`}
      titel={`${liga?.name ?? `Liga ${stufe}`} · Tabelle`}
      kopfInhalt={<span className="ssm-pan-sub">{kontinent.name}{saisonText ? ` · ${saisonText}` : ""}</span>}
      aktionen={<span className="wlt-info" data-bc-tip={WELT_INFO}>i</span>}
    >
      {!gewertet ? (
        <div className="wlt-hinweis" data-testid="welt-tabelle-leer">
          Noch kein Spieltag dieser Saison gewertet. Die Reihenfolge ist der Ruf der Klubs; ab dem ersten Spieltag zählen Punkte.
        </div>
      ) : null}
      <BcTable
        className="ssm-tabelle"
        spalten={sichtbar}
        zeilen={sortiert}
        zeilenKey={(z) => z.klubId}
        zeilenProps={(z) => ({ "data-testid": "welt-zeile", "data-klub-id": z.klubId } as never)}
        leer={<div className="wlt-leer">Keine Klubs in dieser Liga.</div>}
      />
    </BcPanel>
  );
}
