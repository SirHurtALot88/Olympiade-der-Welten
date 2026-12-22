"use client";

/**
 * „Verlauf“: drei Bestmarken und je Spieltag eine Säule (umschaltbar PP, Platz, Form). Weißer Strich = gespeicherte Erwartung,
 * rotes Kreuz = verletzt gefehlt, gestrichelt = Schätzung für kommende Spieltage. Farbe = Stufe des Platzes im Starterfeld.
 */
import { useState, type ReactNode } from "react";

import { DisziplinIkon } from "@/app/foundation/DisciplineIcon";
import type { SaisonLeistung } from "@/lib/foundation/spielerprofil-leistung-saison";
import { STUFE7_ART, stufe7AusAnteil } from "@/lib/foundation/stufen-farbe";

import { HoverListe } from "../gemeinsam/HoverListe";
import { NIX, Tipp, de, rangFarbe, vz } from "./teile";

type Modus = "pp" | "platz" | "form";
type Punkt = SaisonLeistung["verlauf"]["punkte"][number];

export function VerlaufTafel({ leistung: l, label, aktuellerSpieltag }: { leistung: SaisonLeistung; label: (disziplinId: string) => string; aktuellerSpieltag: number | null }) {
  const [wahl, setWahl] = useState<Modus>("pp");
  const modi: ReadonlyArray<readonly [Modus, string]> = [["pp", "PP"], ["platz", "Platz"], ...(l.nebel ? [] : [["form", "Form"] as const])];
  const modus: Modus = modi.some(([m]) => m === wahl) ? wahl : "pp";
  const v = l.verlauf;
  const maxPp = Math.max(1, ...v.punkte.flatMap((p) => [p.pp ?? 0, p.erwartet ?? 0])) * 1.08;
  const name = (p: Punkt) => (p.disziplinId ? label(p.disziplinId) : "kein Einsatz");
  const eintrag = (z: { spieltag: number; disziplinId: string }) => `ST ${z.spieltag} · ${label(z.disziplinId)}`;

  const anteil = (p: Punkt): number => {
    if (modus === "pp") return (p.pp ?? 0) / maxPp;
    if (modus === "platz") return p.platz != null && p.feld ? 1 - (p.platz - 1) / p.feld : 0;
    return (p.form ?? 0) / 100;
  };
  const wertText = (p: Punkt) => (modus === "pp" ? (p.pp != null ? de(p.pp) : "") : modus === "platz" ? (p.platz != null ? String(p.platz) : "") : p.form != null ? de(p.form, 0) : "");

  const marke = (titel: string, wert: ReactNode, hover: ReactNode) => (
    <Tipp inhalt={hover} className="spl-bm__feld">
      <small>{titel}</small>
      <b>{wert}</b>
    </Tipp>
  );

  return (
    <section className="spl-tafel spl-verlauf" data-testid="spielerprofil-leistung-verlauf">
      <header>
        <h2>Verlauf</h2>
        {modus === "pp" && !l.nebel ? (
          <span className="spl-leg">
            <u aria-hidden="true" />
            Erwartung
          </span>
        ) : null}
        <div className="spl-chips" role="group" aria-label="Grafik zeigt">
          {modi.map(([m, t]) => (
            <button key={m} type="button" className={m === modus ? "is-an" : undefined} aria-pressed={m === modus} onClick={() => setWahl(m)} data-testid={`spielerprofil-leistung-grafik-${m}`}>
              {t}
            </button>
          ))}
        </div>
      </header>
      <div className="spl-bm">
        {marke(
          "Bester Tag",
          v.besterTag ? `ST ${v.besterTag.spieltag} · ${de(v.besterTag.pp)} PP` : NIX,
          <HoverListe titel="Beste Tage" zeilen={v.besteTage.map((z) => ({ name: eintrag(z), wert: `${de(z.pp)} PP` }))} />,
        )}
        {marke(
          "Über der Erwartung",
          v.ueberErwartung ? `${v.ueberErwartung.anzahl} von ${v.ueberErwartung.von} Einsätzen` : NIX,
          v.ueberErwartung ? (
            <HoverListe titel="Über der Erwartung" zeilen={v.ueberErwartung.liste.map((z) => ({ name: eintrag(z), wert: vz(z.delta) }))} />
          ) : (
            <HoverListe titel="Über der Erwartung" fuss={l.nebel ? "Bei fremden Spielern nicht bekannt." : "Noch keine Erwartung gespeichert."} />
          ),
        )}
        {marke(
          "Laufende Serie",
          v.serie ? (v.serie.laenge > 0 ? `${v.serie.laenge} × darüber` : "keine") : NIX,
          v.serie ? (
            <HoverListe titel="Serie über der Erwartung" zeilen={v.serie.liste.map((z) => ({ name: eintrag(z), wert: vz(z.delta) }))} fuss="Einsätze in Folge bis zum letzten Einsatz." />
          ) : (
            <HoverListe titel="Serie über der Erwartung" fuss={l.nebel ? "Bei fremden Spielern nicht bekannt." : "Noch keine Erwartung gespeichert."} />
          ),
        )}
      </div>
      <div className="spl-graf" style={{ gridTemplateColumns: `repeat(${Math.max(1, v.punkte.length)}, minmax(0, 1fr))` }} role="img" aria-label="Verlauf je Spieltag">
        {v.punkte.map((p, i) => {
          const gespielt = p.art === "gespielt";
          const stufe = p.platz != null && p.feld ? stufe7AusAnteil((p.platz - 1) / p.feld) : null;
          const farbe = p.platz != null && p.feld ? `var(--stufe-${rangFarbe(p.platz, p.feld)})` : "var(--bc-leise)";
          const blass = stufe != null && STUFE7_ART[stufe - 1] === "rahmen";
          const hover = gespielt ? (
            <HoverListe
              titel={`Spieltag ${p.spieltag} · ${name(p)}`}
              zeilen={[
                { name: "Player Points", wert: de(p.pp) },
                { name: "Erwartet", wert: de(p.erwartet) },
                { name: "Platz", wert: p.platz != null ? `${p.platz} von ${p.feld}` : NIX },
                ...(l.nebel ? [] : [{ name: "Form danach", wert: de(p.form, 0) }]),
              ]}
            />
          ) : (
            <HoverListe
              titel={`Spieltag ${p.spieltag}${p.disziplinId ? ` · ${name(p)}` : ""}`}
              zeilen={
                p.erwartet != null
                  ? [{ name: "Erwartet (Schätzung)", wert: `${de(p.erwartet)} PP` }]
                  : [{ name: p.art === "verletzt" ? "Verletzt" : p.art === "gesperrt" ? "Gesperrt" : p.art === "nicht_aufgestellt" ? "Nicht aufgestellt" : p.art === "ohne_verein" ? "Ohne Verein" : "Noch offen" }]
              }
            />
          );
          return (
            <Tipp key={`${p.spieltag}-${i}`} inhalt={hover} className={`spl-s${p.spieltag === aktuellerSpieltag ? " is-heute" : ""}`}>
              <span className="spl-s__wert">{gespielt ? wertText(p) : ""}</span>
              <span className="spl-s__raum">
                {gespielt ? (
                  <>
                    {wertText(p) ? <i style={{ height: `${Math.max(3, anteil(p) * 100)}%`, background: blass ? `color-mix(in srgb, ${farbe} 55%, transparent)` : farbe }} /> : null}
                    {modus === "pp" && p.erwartet != null ? <u style={{ bottom: `${(p.erwartet / maxPp) * 100}%` }} /> : null}
                  </>
                ) : p.art === "verletzt" ? (
                  <em className="is-kreuz">✚</em>
                ) : p.art === "nicht_aufgestellt" || p.art === "gesperrt" || p.art === "ohne_verein" ? (
                  <em>–</em>
                ) : p.erwartet != null && modus === "pp" ? (
                  <i className="is-offen" style={{ height: `${(p.erwartet / maxPp) * 100}%` }} />
                ) : null}
              </span>
              <span className="spl-s__bild">{p.disziplinId ? <DisziplinIkon disciplineId={p.disziplinId} label={label(p.disziplinId)} rand="0" size="100%" /> : null}</span>
              <span className="spl-s__nr">{p.spieltag}</span>
            </Tipp>
          );
        })}
      </div>
    </section>
  );
}
