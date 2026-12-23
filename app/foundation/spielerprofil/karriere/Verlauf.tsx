"use client";

import { useState } from "react";

import OptimizedMediaImage from "@/app/foundation/OptimizedMediaImage";
import { Tafel } from "@/app/foundation/spielerprofil/bausteine";
import { platzStufe } from "@/lib/foundation/spielerprofil-karriere-anzeige";
import type { StufenErgebnis } from "@/lib/foundation/stufen-farbe";
import type { SichtZeile } from "./sicht";
import { de, Liste, Tipp, type Eintrag } from "./teile";

type Art = "pp" | "rang" | "staerke" | "mw" | "medaillen";

const ARTEN: Array<{ k: Art; name: string }> = [
  { k: "pp", name: "PP" },
  { k: "rang", name: "PP-Rang" },
  { k: "staerke", name: "Stärke" },
  { k: "mw", name: "Marktwert" },
  { k: "medaillen", name: "Medaillen" },
];

const medaillen = (z: SichtZeile): number | null => (z.gold == null ? null : z.gold + (z.silber ?? 0) + (z.bronze ?? 0) + z.podium);

/** Balkenfarbe: die Stufe des Werts, ohne Vergleich neutral. */
const farbe = (erg: StufenErgebnis | null) => (erg ? `var(--stufe-${erg.farbe})` : "#8f9bb0");

const werte: Record<Art, (z: SichtZeile) => number | null> = {
  pp: (z) => z.pp,
  rang: (z) => z.ppRang,
  staerke: (z) => z.staerke,
  mw: (z) => z.marktwert,
  medaillen,
};

export function VerlaufTafel({ zeilen }: { zeilen: SichtZeile[] }) {
  const [art, setArt] = useState<Art>("pp");
  const bekannt = zeilen.map(werte[art]).filter((x): x is number => x != null);
  const max = Math.max(...bekannt, 0);
  const min = Math.min(...bekannt, max);
  // Höhe in Prozent: beim Rang zählt der Platz (1 = voll), bei der Stärke die Spreizung der Laufbahn, sonst der Anteil am Höchstwert.
  const hoehe = (z: SichtZeile, x: number) =>
    art === "rang" ? (z.ppRangVon ? (1 - (x - 1) / z.ppRangVon) * 100 : 50) : art === "staerke" ? (max > min ? 30 + ((x - min) / (max - min)) * 70 : 70) : max > 0 ? (x / max) * 100 : 0;
  const text = (z: SichtZeile, x: number) => (art === "pp" ? de(x) : art === "rang" ? `#${x}` : art === "staerke" ? de(x) : art === "mw" ? (z.mwSpanne ? `ab ${de(x)}` : de(x)) : String(x));

  const mitRang = zeilen.filter((z) => z.ppRang != null);
  const besteSaison = [...mitRang].sort((a, b) => a.ppRang! - b.ppRang! || (b.pp ?? 0) - (a.pp ?? 0))[0];
  const teuerste = [...zeilen].filter((z) => z.marktwert != null).sort((a, b) => b.marktwert! - a.marktwert!)[0];
  const reichste = [...zeilen].filter((z) => (medaillen(z) ?? 0) > 0).sort((a, b) => medaillen(b)! - medaillen(a)!)[0];
  const eng = zeilen.length > 11;

  const balkenHover = (z: SichtZeile): Eintrag[] => [
    { text: "Player Points", rechts: z.pp == null ? "–" : de(z.pp) },
    { text: "PP-Rang", rechts: z.ppRang == null ? "–" : `${z.ppRang} von ${z.ppRangVon}` },
    { text: "Stärke", rechts: z.staerke == null ? "–" : de(z.staerke) },
    { text: "Echter Schnitt", rechts: z.staerkeRoh == null ? "–" : de(z.staerkeRoh) },
    { text: "Marktwert", rechts: z.mwText ?? "–" },
    { text: "Medaillen", rechts: z.gold == null ? "–" : [`${z.gold} G`, z.silber == null ? null : `${z.silber} S`, z.bronze == null ? null : `${z.bronze} B`, z.podium ? `${z.podium}× Podium` : null].filter(Boolean).join(" · ") },
    { text: "Verpasste Spieltage", rechts: z.verpasst ?? "–" },
  ];

  return (
    <Tafel
      titel="Verlauf"
      testId="spielerprofil-karriere-verlauf"
      className="kr-verlauf"
      rechts={
        <div className="kr-chips" role="group" aria-label="Verlauf zeigt">
          {ARTEN.map((a) => (
            <button key={a.k} type="button" className={art === a.k ? "is-an" : undefined} aria-pressed={art === a.k} onClick={() => setArt(a.k)} data-testid={`karriere-verlauf-${a.k}`}>
              {a.name}
            </button>
          ))}
        </div>
      }
    >
      <div className="kr-bm">
        <div>
          <small>Beste Saison</small>
          <b>{besteSaison ? `S${besteSaison.saisonNr} · Rang ${besteSaison.ppRang}` : "–"}</b>
        </div>
        <div>
          <small>Höchster Marktwert</small>
          <b>{teuerste ? `${teuerste.mwSpanne ? "ab " : ""}${de(teuerste.marktwert)} C · S${teuerste.saisonNr}` : "–"}</b>
        </div>
        <div>
          <small>Meiste Medaillen</small>
          <b>{reichste ? `${medaillen(reichste)} · S${reichste.saisonNr}` : "–"}</b>
        </div>
      </div>
      <div className={`kr-graf${eng ? " is-eng" : ""}`} style={{ gridTemplateColumns: `repeat(${zeilen.length}, minmax(0, 1fr))` }}>
        {zeilen.map((z) => {
          const x = werte[art](z);
          const erg = art === "pp" || art === "rang" ? platzStufe(z.ppRang, z.ppRangVon) : art === "staerke" ? z.staerkeStufe : null;
          return (
            <Tipp key={z.key} klasse="kr-saeule" inhalt={<Liste titel={`S${z.saisonNr} · ${z.teamName ?? "–"}`} schild={z.laeuft ? "läuft" : undefined} eintraege={balkenHover(z)} />}>
              <span className="kr-saeule__raum">
                <span className="kr-saeule__wert">{x == null ? "–" : text(z, x)}</span>
                {x == null ? null : <i className={z.laeuft ? "is-lauf" : undefined} style={{ height: `${Math.max(2, hoehe(z, x) * 0.84)}%`, background: farbe(erg) }} />}
              </span>
              <span className="kr-saeule__lab">
                {z.logoUrl ? <OptimizedMediaImage className="kr-saeule__wappen" src={z.logoUrl} alt="" fallback={<></>} /> : null}
                S{z.saisonNr}
              </span>
              <span className="kr-saeule__aus">{z.verpasst ? `✚ ${z.verpasst}${eng ? "" : " ST"}` : ""}</span>
            </Tipp>
          );
        })}
      </div>
    </Tafel>
  );
}
