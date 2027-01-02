"use client";

import { useState } from "react";

import OptimizedMediaImage from "@/app/foundation/OptimizedMediaImage";
import { Tafel } from "@/app/foundation/spielerprofil/bausteine";
import { altersPhase } from "@/lib/alter/lebenslauf";
import { platzStufe } from "@/lib/foundation/spielerprofil-karriere-anzeige";
import { spanneMitte } from "@/lib/scouting/scout-spanne";
import { spanneText } from "../stufen-anzeige";
import type { StufenErgebnis } from "@/lib/foundation/stufen-farbe";
import type { SichtZeile } from "./sicht";
import { WechselListe } from "./WechselListe";
import type { KarriereWechsel } from "@/lib/foundation/spielerprofil-karriere-typen";
import { de, Liste, Tipp, type Eintrag } from "./teile";
import { TeamLink } from "@/components/foundation/broadcast";

type Art = "pp" | "rang" | "staerke" | "mw" | "wechsel";

const ARTEN: Array<{ k: Art; name: string }> = [
  { k: "pp", name: "PP" },
  { k: "rang", name: "PP-Rang" },
  { k: "staerke", name: "Stärke" },
  { k: "mw", name: "Marktwert" },
  { k: "wechsel", name: "Wechsel" },
];

/** Der Zeitstrahl reicht bis zu diesem Alter. */
const BIS_ALTER = 36;

/** Balkenfarbe: die Stufe des Werts, ohne Vergleich neutral. */
const farbe = (erg: StufenErgebnis | null) => (erg ? `var(--stufe-${erg.farbe})` : "#8f9bb0");

const wertVon: Record<Exclude<Art, "wechsel">, (z: SichtZeile) => number | null> = {
  pp: (z) => z.pp,
  rang: (z) => z.ppRang,
  // Verdeckte Stärke mit Spanne: die Säule steht auf der Mitte, beschriftet wird die Spanne.
  staerke: (z) => z.staerke ?? (z.staerkeSpanne ? spanneMitte(z.staerkeSpanne) : null),
  mw: (z) => z.marktwert,
};

/** Runde Obergrenze der Achse. */
const schoen = (x: number) => [10, 20, 40, 60, 80, 100, 120, 160, 200].find((y) => y >= x) ?? Math.ceil(x / 50) * 50;

type Saison = { nr: number; zeile: SichtZeile; pp: number | null };

/** Eine Säule je Saison: bei zwei Zeilen (Wechsel aus dem Ausland) zählt unsere Liga, die PP beider zusammen. */
function jeSaison(zeilen: SichtZeile[]): Saison[] {
  const nach = new Map<number, SichtZeile[]>();
  for (const z of zeilen) nach.set(z.saisonNr, [...(nach.get(z.saisonNr) ?? []), z]);
  return [...nach.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([nr, liste]) => {
      // Wechsel in der Saison: die Werte der Saison stehen in der Zeile ohne `teilzeile`.
      const zeile = liste.find((z) => z.ort === "liga" && !z.teilzeile) ?? liste.find((z) => !z.teilzeile) ?? liste[liste.length - 1]!;
      const pps = liste.map((z) => z.pp).filter((x): x is number => x != null);
      return { nr, zeile, pp: pps.length ? pps.reduce((s, x) => s + x, 0) : null };
    });
}

export function VerlaufTafel({
  zeilen,
  spieltage,
  gewertet,
  vertragBis,
  fremd = false,
  gross = false,
  wechsel = [],
}: {
  zeilen: SichtZeile[];
  spieltage: number;
  gewertet: number;
  vertragBis: number | null;
  /** Fremder Spieler: die Phase „Abbau“ ist nur eine Schätzung nach der Altersregel. */
  fremd?: boolean;
  /** Breite Fassung mit Erklärzeile (bis drei Saisons). */
  gross?: boolean;
  wechsel?: KarriereWechsel[];
}) {
  const [art, setArt] = useState<Art>("pp");
  const saisons = jeSaison(zeilen);
  const erste = saisons[0]?.nr ?? 1;
  const letzte = saisons[saisons.length - 1]?.nr ?? erste;
  // Alter der ersten Säule; verdeckt oder ohne Altersregel: kein Phasenband, der Strahl reicht bis zum Vertragsende.
  const mitAlter = saisons.find((s) => s.zeile.alter != null);
  const a0 = mitAlter ? mitAlter.zeile.alter! - (mitAlter.nr - erste) : null;
  const bisNr = Math.max(letzte + 1, vertragBis ?? 0, a0 != null ? erste + (BIS_ALTER - a0) : erste + 7);
  const n = Math.min(24, bisNr - erste + 1);

  const werte = saisons.map((s) => (art === "pp" || art === "wechsel" ? s.pp : wertVon[art](s.zeile))).filter((x): x is number => x != null);
  const laufend = saisons.find((s) => s.zeile.laeuft);
  const hoch = art === "pp" && laufend?.pp != null && gewertet > 0 && gewertet < spieltage ? (laufend.pp / gewertet) * spieltage : null;
  const mitAchse = art === "pp" || art === "mw";
  const max = mitAchse ? schoen(Math.max(1, ...werte, (hoch ?? 0) * 1.05)) : Math.max(...werte, 1);
  const min = Math.min(...werte, max);
  // Höhe in Prozent: beim Rang zählt der Platz (1 = voll), bei der Stärke die Spreizung der Laufbahn, sonst der Anteil an der Achse.
  const hoehe = (z: SichtZeile, x: number) =>
    art === "rang" ? (z.ppRangVon ? (1 - (x - 1) / z.ppRangVon) * 100 : 50) : art === "staerke" ? (max > min ? 30 + ((x - min) / (max - min)) * 65 : 70) : (x / max) * 100;
  const text = (z: SichtZeile, x: number) => (art === "rang" ? `#${x}` : art === "staerke" && z.staerkeSpanne ? spanneText(z.staerkeSpanne) : de(x));

  const hover = (s: Saison): Eintrag[] => [
    { text: "Player Points", rechts: s.pp == null ? "–" : de(s.pp) },
    { text: "PP-Rang", rechts: s.zeile.ppRang == null ? "–" : `${s.zeile.ppRang} von ${s.zeile.ppRangVon}` },
    { text: "Stärke", rechts: s.zeile.staerkeSpanne ? spanneText(s.zeile.staerkeSpanne) : s.zeile.staerke == null ? "–" : de(s.zeile.staerke) },
    { text: "Marktwert", rechts: s.zeile.mwText ?? "–" },
    ...(s.zeile.alter != null ? [{ text: "Alter", rechts: `${s.zeile.alter} J.` }] : []),
  ];

  /** Zusammenhängende Spalten derselben Regelphase. */
  const phasen: Array<{ name: ReturnType<typeof altersPhase>; von: number; bis: number }> = [];
  if (a0 != null) {
    for (let i = 0; i < n; i += 1) {
      const name = altersPhase(a0 + i);
      const p = phasen[phasen.length - 1];
      if (p && p.name === name) p.bis = i;
      else phasen.push({ name, von: i, bis: i });
    }
  }
  const spalte = (i: number) => i + 2;
  const jetztIndex = letzte - erste;
  const vertragIndex = vertragBis != null ? Math.min(n - 1, vertragBis - erste) : null;

  return (
    <Tafel
      titel="Verlauf"
      klein={gross ? (a0 != null ? "Saison und Alter · Phasen nach der Altersregel" : "je Saison") : undefined}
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
      {art === "wechsel" ? (
        <WechselListe eintraege={wechsel} />
      ) : (
      <div className="kr-zs" style={{ gridTemplateColumns: `2.1em repeat(${n}, minmax(0, 1fr))` }}>
        <div className="kr-zs__achse">
          {mitAchse ? (
            <>
              <span style={{ bottom: "100%" }}>{max}</span>
              <span style={{ bottom: "50%" }}>{max / 2}</span>
            </>
          ) : null}
        </div>
        <div className="kr-zs__feld" style={{ gridColumn: `2 / ${n + 2}` }}>
          <i style={{ bottom: "100%" }} />
          <i style={{ bottom: "50%" }} />
          <i className="is-null" />
        </div>
        {saisons.map((s) => {
          const i = s.nr - erste;
          if (i >= n) return null;
          const x = art === "pp" ? s.pp : wertVon[art](s.zeile);
          const erg = art === "pp" || art === "rang" ? platzStufe(s.zeile.ppRang, s.zeile.ppRangVon) : art === "staerke" ? s.zeile.staerkeStufe : null;
          const geist = s.zeile.laeuft ? hoch : null;
          const balken = (prozent: number) => <i className="kr-zs__balken" style={{ height: `${Math.max(2, prozent)}%`, background: farbe(erg) }} />;
          return (
            <span key={s.nr} className="kr-zs__raum" style={{ gridColumn: spalte(i) }}>
              <Tipp klasse="kr-zs__s" inhalt={<Liste titel={`S${s.nr} · ${s.zeile.teamName ?? "–"}`} schild={s.zeile.laeuft ? "läuft" : undefined} eintraege={hover(s)} hinweis={geist != null ? `Hochrechnung: ${de(geist, 0)} PP, wenn es ${spieltage} Spieltage so weitergeht (bisher ${gewertet}).` : undefined} />}>
                {x == null ? (
                  <span className="kr-zs__nix">–</span>
                ) : geist != null ? (
                  <span className="kr-zs__geist" style={{ height: `${(geist / max) * 100}%` }} data-testid="karriere-hochrechnung">
                    <em>
                      Hochrechnung<b>{de(geist, 0)} PP</b>
                    </em>
                    {balken((x / geist) * 100)}
                  </span>
                ) : (
                  <>
                    {mitAchse ? null : <span className="kr-zs__wert">{text(s.zeile, x)}</span>}
                    {balken(hoehe(s.zeile, x) * (mitAchse ? 1 : 0.84))}
                  </>
                )}
              </Tipp>
            </span>
          );
        })}
        {saisons.map((s) => {
          const i = s.nr - erste;
          return i < n ? (
            <span key={`w-${s.nr}`} className="kr-zs__wappen" style={{ gridColumn: spalte(i) }}>
              {s.zeile.logoUrl ? <TeamLink id={s.zeile.teamId} als="span" className="durch-link"><OptimizedMediaImage className="kr-zs__logo" src={s.zeile.logoUrl} alt="" fallback={<></>} /></TeamLink> : null}
            </span>
          ) : null;
        })}
        {vertragIndex != null && vertragIndex > jetztIndex ? (
          <>
            <span className="kr-zs__vertrag" style={{ gridColumn: `${spalte(jetztIndex + 1)} / ${spalte(vertragIndex + 1)}` }} />
            {vertragIndex + 3 < n ? (
              <span className="kr-zs__ende" style={{ gridColumn: `${spalte(vertragIndex + 1)} / span 3` }}>
                Vertrag bis S{vertragBis}
              </span>
            ) : null}
          </>
        ) : null}
        {phasen.map((p) => (
          <span key={p.name} className={`kr-zs__ph is-${p.name.toLowerCase()}${p.bis - p.von < 2 ? " is-eng" : ""}`} title={p.name} style={{ gridColumn: `${spalte(p.von)} / ${spalte(p.bis + 1)}` }}>
            {p.bis - p.von >= 1 || n <= 12 ? (p.name === "Abbau" && fremd ? "Abbau (Schätzung)" : p.name) : null}
          </span>
        ))}
        {Array.from({ length: n }, (_, i) => (
          <span key={`l-${i}`} className={`kr-zs__lab${i === jetztIndex ? " is-heute" : i > jetztIndex ? " is-vor" : ""}`} style={{ gridColumn: spalte(i) }}>
            <b>S{erste + i}</b>
            {a0 != null ? a0 + i : null}
          </span>
        ))}
      </div>
      )}
    </Tafel>
  );
}
