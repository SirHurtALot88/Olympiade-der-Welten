"use client";

import { useEffect, useRef } from "react";

import { WertBalken, WertKaestchen } from "@/components/foundation/broadcast/WertKaestchen";
import type { DisziplinZeile } from "@/lib/foundation/spielerprofil-disziplinen-modell";
import { Ach, Tip, de, type HoverKontext } from "./hover";
import { WertZelle, nix } from "./zellen";

const ZEILEN = 10;

/** „Eignung in X“: Gewicht × Wert = Beitrag je Attribut. Verdeckt: Gewichte offen, Werte nur, soweit bekannt, keine Beiträge. */
export function EignungTafel({ ktx, zeile }: { ktx: HoverKontext; zeile: DisziplinZeile }) {
  const oben = zeile.traegt.slice(0, ZEILEN);
  const rest = zeile.traegt.slice(ZEILEN);
  const max = Math.max(0.01, ...zeile.traegt.map((x) => x.beitrag ?? 0));
  const exakt = zeile.traegt.every((x) => x.beitrag != null);
  const summe = zeile.traegt.reduce((s, x) => s + (x.beitrag ?? 0), 0);
  const gewichte = zeile.traegt.reduce((s, x) => s + x.gewicht, 0);
  return (
    <section className="spd-tafel spd-eig" data-testid="spielerprofil-diszi-erklaerung">
      <header>
        <h2>Eignung in {zeile.name}</h2>
        <small>Gewicht × Wert</small>
      </header>
      <div className="spd-wo">
        <div className="spd-wo-kopf">
          <span>Attribut</span>
          <span>Gewicht</span>
          <span>Wert</span>
          <span>Beitrag</span>
          <span />
        </div>
        {oben.map((x) => (
          <div key={x.attribut} className="spd-wo-z">
            <Tip
              className="spd-wo-name"
              inhalt={{
                titel: `${x.name} in ${zeile.name}`,
                zeilen: [
                  { name: `Wert von ${ktx.name}`, wert: x.wertText },
                  { name: "Gewicht in dieser Disziplin", wert: `${x.gewicht} %` },
                  { name: "Beitrag", wert: x.beitrag != null ? de(x.beitrag) : "?", summe: true },
                  ...(ktx.modell.attributLigaMittel[x.attribut] != null ? [{ name: `${ktx.liga}, Schnitt`, wert: de(ktx.modell.attributLigaMittel[x.attribut]) }] : []),
                ],
                fuss: x.beitrag == null ? "Wert und Beitrag ohne Scouting verdeckt." : undefined,
              }}
            >
              <Ach bereich={x.bereich} />
              {x.name}
            </Tip>
            <span>{x.gewicht} %</span>
            <span data-testid="spielerprofil-diszi-attributbalken">
              {x.wert != null ? <WertKaestchen wert={x.wert} skala="fest" ohneHover text={x.wertText} /> : <span className="spd-nix">{x.wertText}</span>}
            </span>
            <span className="spd-bk">{x.wert != null && x.beitrag != null ? <WertBalken wert={x.wert} skala="fest" max={max} laenge={x.beitrag} tip={`Beitrag ${de(x.beitrag)}`} /> : null}</span>
            <b>{x.beitrag != null ? de(x.beitrag) : nix}</b>
          </div>
        ))}
        {rest.length ? (
          <div className="spd-wo-z">
            <span className="spd-wo-name spd-leise">{rest.map((x) => x.name).join(", ")}</span>
            <span>{rest.reduce((s, x) => s + x.gewicht, 0)} %</span>
            <span />
            <span />
            <b>{exakt ? de(rest.reduce((s, x) => s + (x.beitrag ?? 0), 0)) : nix}</b>
          </div>
        ) : null}
        <div className="spd-wo-z is-summe">
          <Tip
            className="spd-wo-name"
            inhalt={{
              titel: `${zeile.name}: Eignung`,
              zeilen: [
                ...(exakt ? [{ name: "Summe Gewicht × Wert", wert: de(summe) }] : []),
                { name: "Eignung", wert: zeile.wert.text, summe: true },
                ...(zeile.ligaMittel != null ? [{ name: `${ktx.liga}, Mitte`, wert: de(zeile.ligaMittel) }] : []),
              ],
              fuss: "Die Eignung steht auf der Skala des Spiels; sie ist nicht genau die Summe der Beiträge.",
            }}
          >
            Eignung
          </Tip>
          <span>{gewichte} %</span>
          <span />
          <span className="spd-leise">{zeile.ligaMittel != null ? `${ktx.liga} ${de(zeile.ligaMittel)}` : ""}</span>
          <b>{zeile.wert.text}</b>
        </div>
      </div>
    </section>
  );
}

/** „Im Kader“: Rangliste des Kaders in dieser Disziplin, gestrichelte Linie unter dem letzten Stammplatz. */
export function KaderTafel({ ktx, zeile }: { ktx: HoverKontext; zeile: DisziplinZeile }) {
  const liste = ktx.modell.kaderListe?.(zeile.id) ?? null;
  const rolle = useRef<HTMLDivElement>(null);
  const plaetze = zeile.plaetze ?? 0;
  const feld = ktx.modell.feldAbsolut.get(zeile.id);
  // Die eigene Zeile bleibt sichtbar, auch wenn sie weit unten steht.
  useEffect(() => {
    const huelle = rolle.current;
    const eigen = huelle?.querySelector<HTMLElement>(".is-ich");
    if (!huelle || !eigen) return;
    const oben = eigen.offsetTop - huelle.offsetTop;
    huelle.scrollTop = oben + eigen.offsetHeight > huelle.clientHeight ? oben - huelle.clientHeight / 2 : 0;
  }, [zeile.id]);
  return (
    <section className="spd-tafel spd-kader" data-testid="spielerprofil-kader-rangliste">
      <header>
        <h2>Im Kader</h2>
        <small>
          {zeile.plaetze != null ? `${zeile.plaetze} Plätze` : ""}
          {zeile.kader.rang != null ? ` · ${zeile.kader.stamm ? (zeile.kader.rang === 1 ? "Nummer 1" : "Stammplatz") : "kein Stammplatz"}` : ""}
        </small>
      </header>
      {liste ? (
        <>
          <div className="spd-ik-kopf">
            <span>Nr.</span>
            <span>Spieler</span>
            <span>Wert</span>
          </div>
          <div className="spd-ik" ref={rolle}>
            {liste.map((e) => (
              <div key={e.playerId} className={`spd-ik-z${e.ich ? " is-ich" : ""}${plaetze && e.platz === plaetze + 1 ? " is-schnitt" : ""}${plaetze && e.platz > plaetze ? " is-raus" : ""}`}>
                <span>{e.platz}.</span>
                <Tip
                  className="spd-ik-name"
                  inhalt={plaetze && e.platz === plaetze + 1 ? { titel: "Ab hier kein Stammplatz", zeilen: [{ name: "Plätze je Team", wert: plaetze }], fuss: "Die gestrichelte Linie trennt die Besten des Kaders vom Rest." } : null}
                >
                  {e.name}
                </Tip>
                <span>
                  <WertZelle wert={{ art: "exakt", von: e.wert, bis: e.wert, text: de(e.wert) }} feld={feld} />
                </span>
              </div>
            ))}
          </div>
        </>
      ) : (
        <p className="spd-leer" data-testid="spielerprofil-kader-verdeckt">
          <Tip inhalt={{ titel: "Im Kader", fuss: ktx.modell.verdeckt ? "Die Rangliste im Kader gibt es erst, wenn der Spieler voll gescoutet ist." : "Der Spieler steht in keinem Kader." }}>
            {ktx.modell.verdeckt ? "Ohne Scouting verdeckt" : "Kein Kader"}
          </Tip>
        </p>
      )}
    </section>
  );
}
