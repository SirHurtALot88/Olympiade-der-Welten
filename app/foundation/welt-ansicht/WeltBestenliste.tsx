"use client";

/**
 * BESTENLISTE der Auslandsspieler (PP der Saison) fuer eine Liga oder den ganzen Kontinent. Liest nur `weltSpielerListe` (Rohzahlen der
 * Schnell-Wertung, gleiche PP-Skala wie bei uns). Gezeigt werden keine Werte, die der Scouting-Nebel verdeckt (kein OVR, kein Marktwert).
 */
import { useMemo, useState } from "react";

import { getClassIconSrc } from "@/app/foundation/classVisuals";
import { BcPanel, BcTable, NamenLink, type BcTableColumn } from "@/components/foundation/broadcast";
import type { GameState } from "@/lib/data/olyDataTypes";
import { weltKlub, weltSpielerListe, type WeltKontinent, type WeltSpielerZeile } from "@/lib/schatten/schatten-anzeige";

import { KlubMarke, WELT_INFO, eineStelle } from "./WeltTeile";

type Schluessel = "rang" | "name" | "klub" | "summe" | "einsaetze" | "schnitt";

export default function WeltBestenliste({
  gameState,
  kontinent,
  stufe,
  titel = "Beste Spieler",
  limit = 50,
  onSpieler,
  kompakt = false,
  onOpenTeam,
}: {
  /** Klick auf das Klubkürzel öffnet die Teamseite (statt des Spielerprofils der Zeile). */
  onOpenTeam?: (teamId: string) => void;
  gameState: Pick<GameState, "schattenWelt" | "season" | "players">;
  kontinent: WeltKontinent;
  /** `null` = alle Ligen des Kontinents. */
  stufe: 1 | 2 | null;
  titel?: string;
  limit?: number;
  onSpieler?: (spielerId: string) => void;
  /** Schmale Fassung fuer die Randspalte (Rang, Spieler, Klub, PP). */
  kompakt?: boolean;
}) {
  const zeilen = useMemo(() => weltSpielerListe(gameState, kontinent.id, stufe, limit), [gameState, kontinent.id, stufe, limit]);
  const [sort, setSort] = useState<{ k: Schluessel; auf: boolean }>({ k: "rang", auf: true });
  const liga = stufe ? kontinent.ligen.find((l) => l.stufe === stufe)?.name : null;
  const wert: Record<Schluessel, (z: WeltSpielerZeile) => number | string> = {
    rang: (z) => z.rang,
    name: (z) => z.name,
    klub: (z) => z.klubKuerzel,
    summe: (z) => z.summe,
    einsaetze: (z) => z.einsaetze,
    schnitt: (z) => z.schnitt,
  };
  const sortiert = useMemo(() => {
    const f = wert[sort.k];
    return [...zeilen].sort((a, b) => {
      const x = f(a);
      const y = f(b);
      const d = typeof x === "string" ? x.localeCompare(String(y), "de") : (x as number) - (y as number);
      return (sort.auf ? d : -d) || a.rang - b.rang;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [zeilen, sort]);
  const kopf = (k: Schluessel, text: string, startAuf = false) => ({
    kopf: text,
    onKopf: () => setSort((s) => (s.k === k ? { k, auf: !s.auf } : { k, auf: startAuf })),
    aktiv: sort.k === k,
  });
  const spalten: BcTableColumn<WeltSpielerZeile>[] = [
    { key: "rang", breite: "46px", rechts: true, ...kopf("rang", "#", true), render: (z) => <span className="wlt-zahl">{z.rang}</span> },
    {
      key: "name",
      breite: "minmax(0,1fr)",
      ...kopf("name", "Spieler", true),
      render: (z) => {
        const icon = getClassIconSrc(z.klasse);
        return (
          <span className="wlt-name">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {icon ? <img src={icon} alt="" width={22} height={22} /> : null}
            <b>{z.name}</b>
            {kompakt ? null : <small>{z.klasse}</small>}
            {z.verletzt ? <small className="wlt-verletzt" data-bc-tip={z.verletzt}>verletzt</small> : null}
          </span>
        );
      },
    },
    {
      key: "klub",
      breite: "130px",
      ...kopf("klub", "Klub", true),
      render: (z) => {
        const stamm = weltKlub(z.klubId);
        return (
          <span className="wlt-name" data-bc-tip={z.klubName}>
            {stamm && !kompakt ? <KlubMarke klub={stamm} /> : null}
            <small onClick={(e) => e.stopPropagation()}>
              {onOpenTeam ? (
                <NamenLink als="span" onOpen={() => onOpenTeam(z.klubId)} titel={`${z.klubName} · Teamseite öffnen`} testId="welt-spieler-klub">
                  {z.klubKuerzel}
                </NamenLink>
              ) : (
                z.klubKuerzel
              )}
            </small>
          </span>
        );
      },
    },
    { key: "summe", breite: "76px", rechts: true, ...kopf("summe", "PP"), render: (z) => <span className="wlt-zahl wlt-punkte" data-bc-tip="Summe der PP der Saison">{eineStelle(z.summe)}</span> },
    { key: "einsaetze", breite: "64px", rechts: true, ...kopf("einsaetze", "Eins."), render: (z) => <span className="wlt-zahl">{z.einsaetze}</span> },
    { key: "schnitt", breite: "76px", rechts: true, ...kopf("schnitt", "Ø PP"), render: (z) => <span className="wlt-zahl" data-bc-tip="PP je Einsatz">{eineStelle(z.schnitt)}</span> },
  ];
  const sichtbar = kompakt ? spalten.filter((sp) => ["rang", "name", "klub", "summe"].includes(sp.key)).map((sp) => (sp.key === "rang" ? { ...sp, breite: "34px" } : sp.key === "klub" ? { ...sp, breite: "58px" } : sp.key === "summe" ? { ...sp, breite: "56px" } : sp)) : spalten;
  return (
    <BcPanel
      className={`wlt-tafel${kompakt ? " wlt-tafel--kompakt" : ""}`}
      titel={titel}
      kopfInhalt={<span className="ssm-pan-sub">{kontinent.name}{liga ? ` · ${liga}` : " · beide Ligen"}</span>}
      aktionen={<span className="wlt-info" data-bc-tip={WELT_INFO}>i</span>}
    >
      <BcTable
        className="ssm-tabelle"
        spalten={sichtbar}
        zeilen={sortiert}
        zeilenKey={(z) => z.spielerId}
        onZeile={onSpieler ? (z) => onSpieler(z.spielerId) : undefined}
        zeilenProps={(z) => ({ "data-testid": "welt-spieler", "data-spieler-id": z.spielerId } as never)}
        leer={<div className="wlt-leer" data-testid="welt-spieler-leer">Noch keine Einsätze in dieser Saison. Die Liste füllt sich nach dem ersten gewerteten Spieltag.</div>}
      />
    </BcPanel>
  );
}
