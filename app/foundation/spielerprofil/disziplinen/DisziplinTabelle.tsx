"use client";

import { Fragment, type ReactNode } from "react";

import { SkalaSchild } from "@/components/foundation/broadcast/WertKaestchen";
import {
  grobKurz,
  sortiereZeilen,
  startSortRichtungKleinZuerst,
  type DisziplinZeile,
  type SortSchluessel,
  type Zusammenfassung,
} from "@/lib/foundation/spielerprofil-disziplinen-modell";
import { MedailleZeichen } from "../start/Zeichen";
import { Tip, de, tipEignung, tipKader, tipLaufbahn, tipLiga, tipPlaetze, tipSaison, tipTraegt, vz, type HoverKontext, Ach } from "./hover";
import { Delta, DisziplinName, Medaillen, RangZelle, WertZelle, nix } from "./zellen";

export type Sortierung = { k: SortSchluessel; umgekehrt: boolean };

type Spalte = {
  k: SortSchluessel | null;
  kopf: string;
  align?: "li" | "mi";
  /** Breite in Teilen (fr); `null` = Lücke zwischen den Gruppen. */
  fr: number;
  zelle?: (z: DisziplinZeile) => ReactNode;
  fuss?: ReactNode;
};

const MEDAILLE = ["gold", "silber", "bronze"] as const;

function spalten(ktx: HoverKontext, z: Zusammenfassung, gewaehlt: (id: string) => void): Array<Spalte | null> {
  const { modell } = ktx;
  const saisonVerdeckt = modell.verdeckt;
  const oe = z.oeWert;
  return [
    {
      k: "name",
      kopf: "Disziplin",
      align: "li",
      fr: modell.verdeckt ? 10.4 : 9.6,
      zelle: (d) => (
        <button type="button" className="spd-wahl" onClick={() => gewaehlt(d.id)} data-testid={`spielerprofil-diszi-${d.id}`}>
          <DisziplinName id={d.id} name={d.name} />
        </button>
      ),
      fuss: "Alle 20",
    },
    {
      k: "gruppe",
      kopf: "Ecke",
      align: "li",
      fr: 6.9,
      zelle: (d) => (
        <span className="spd-ecke">
          <i className={`spd-b-${d.bereich}`} aria-hidden="true" />
          {d.gruppeName}
        </span>
      ),
    },
    {
      k: "plaetze",
      kopf: "Plätze",
      align: "mi",
      fr: 2.9,
      zelle: (d) =>
        d.plaetze == null ? (
          nix
        ) : (
          <Tip inhalt={tipPlaetze(ktx, d)}>
            <span className={`spd-pl${ktx.siegPunkte(d.plaetze) > 2 ? " is-gross" : ""}`}>{d.plaetze}</span>
          </Tip>
        ),
    },
    null,
    {
      k: "wert",
      kopf: "Wert",
      fr: modell.verdeckt ? 4.6 : 3.7,
      zelle: (d) => (
        <Tip inhalt={tipEignung(ktx, d)}>
          <WertZelle wert={d.wert} feld={modell.feldAbsolut.get(d.id)} />
        </Tip>
      ),
      fuss: (
        <Tip inhalt={{ titel: "Schnitt der 20 Eignungen", zeilen: [{ name: ktx.name, wert: oe.text }, { name: `${ktx.liga}, Mitte`, wert: de(z.oeLiga) }] }}>
          <WertZelle wert={oe} feld={modell.feldSchnitt} />
        </Tip>
      ),
    },
    {
      k: "delta",
      kopf: "± Saison",
      fr: 4.2,
      zelle: (d) => (
        <Tip inhalt={{ titel: `${d.name}: Veränderung`, zeilen: [{ name: "Zur Vorsaison", wert: vz(d.delta) }] }}>
          <Delta x={d.delta} />
        </Tip>
      ),
      fuss: <Delta x={z.oeDelta} />,
    },
    {
      k: "ligaDelta",
      kopf: "± Liga",
      fr: 4.2,
      zelle: (d) => (
        <Tip inhalt={tipLiga(ktx, d)}>
          <Delta x={d.ligaDelta} />
        </Tip>
      ),
      fuss: <Delta x={z.oeLigaDelta} />,
    },
    {
      k: "traegt",
      kopf: "getragen von",
      align: "li",
      // Unter Spannen stehen Bereiche („Intelligence 15–35“) statt Zahlen; die Nachbarspalten sind dann leer und geben Platz ab.
      fr: modell.verdeckt ? 18.5 : 12.7,
      zelle: (d) => (
        <Tip inhalt={tipTraegt(d)} className="spd-tr">
          {d.traegt.slice(0, 2).map((x) => (
            <Fragment key={x.attribut}>
              <Ach bereich={x.bereich} />
              <span>{x.name}</span> <b>{x.wertText}</b>
            </Fragment>
          ))}
        </Tip>
      ),
      fuss: (
        <Tip inhalt={{ titel: "Alle 20", fuss: "Der Schnitt der 20 Eignungen. Jedes Attribut zählt über alle Disziplinen etwa gleich viel." }} className="spd-leise">
          Ø der 20 Werte
        </Tip>
      ),
    },
    null,
    {
      k: "kader",
      kopf: "Kader",
      align: "li",
      fr: 6,
      zelle: (d) => (
        <Tip inhalt={tipKader(ktx, d)} className="spd-kr">
          {d.kader.rang == null ? (
            nix
          ) : d.kader.stamm ? (
            <>
              <b>Nr. {d.kader.rang}</b>
              <span className="spd-stamm">STAMM</span>
            </>
          ) : (
            <span className="spd-leise">Nr. {d.kader.rang}</span>
          )}
        </Tip>
      ),
      fuss: modell.verdeckt ? nix : <b>{z.stamm.length} × Stamm</b>,
    },
    {
      k: "liga",
      kopf: "Alle",
      fr: modell.verdeckt ? 5 : 3.6,
      zelle: (d) => (
        <Tip inhalt={tipLiga(ktx, d)}>
          {d.liga.rang != null ? <RangZelle rang={d.liga.rang} von={d.liga.von} /> : d.liga.grob ? <span className="spd-grob">{grobKurz(d.liga.grob)}</span> : nix}
        </Tip>
      ),
      fuss: z.oeLigaRang != null ? `Ø ${z.oeLigaRang}` : nix,
    },
    null,
    {
      k: "einsaetze",
      kopf: "Einsätze",
      align: "mi",
      fr: 4,
      zelle: (d) =>
        d.saison.termine ? (
          <Tip inhalt={tipSaison(ktx, d)} className="spd-pkt">
            {d.saison.termine.map((t) => (
              <i key={t.spieltag} className={t.status === "gespielt" ? "is-da" : t.status === "verletzt" ? "is-weg" : t.status === "gesetzt" ? "is-kommt" : undefined} />
            ))}
          </Tip>
        ) : (
          nix
        ),
      fuss: z.einsaetze != null ? <b>{z.einsaetze}</b> : nix,
    },
    {
      k: "pp",
      kopf: "PP",
      fr: 2.9,
      zelle: (d) =>
        d.saison.pp != null ? (
          <Tip inhalt={tipSaison(ktx, d)}>
            <b>{de(d.saison.pp)}</b>
          </Tip>
        ) : (
          nix
        ),
      fuss: z.saisonPp != null ? <b>{de(z.saisonPp)}</b> : nix,
    },
    {
      k: "oePlatz",
      kopf: "Ø Platz",
      fr: 3.9,
      zelle: (d) =>
        d.saison.oePlatz != null ? (
          <Tip inhalt={tipSaison(ktx, d)}>
            <RangZelle rang={d.saison.oePlatz} von={d.saison.feld} text={de(d.saison.oePlatz, Number.isInteger(d.saison.oePlatz) ? 0 : 1)} />
          </Tip>
        ) : (
          nix
        ),
      fuss: z.oePlatzSaison != null ? de(z.oePlatzSaison) : nix,
    },
    {
      k: "bester",
      kopf: "Bester",
      fr: 4.9,
      zelle: (d) =>
        d.saison.bester != null ? (
          <Tip inhalt={tipSaison(ktx, d)} className="spd-best">
            {d.saison.bester <= 3 ? <MedailleZeichen stufe={MEDAILLE[d.saison.bester - 1]!} /> : null}
            {d.saison.bester}.{d.saison.feld ? <small>/ {d.saison.feld}</small> : null}
          </Tip>
        ) : (
          nix
        ),
      fuss: z.besterSaison != null ? `${z.besterSaison}.` : nix,
    },
    {
      k: "ppRang",
      kopf: "PP-Rang",
      fr: 3.9,
      zelle: (d) =>
        d.saison.ppRang != null ? (
          <Tip
            inhalt={{
              titel: `${d.name}: PP-Rang der Saison`,
              zeilen: [
                { name: "Player Points", wert: de(d.saison.pp) },
                { name: "Rang unter allen, die sie bestritten", wert: d.saison.ppVon ? `${d.saison.ppRang} von ${d.saison.ppVon}` : d.saison.ppRang },
              ],
            }}
          >
            <RangZelle rang={d.saison.ppRang} von={d.saison.ppVon} />
          </Tip>
        ) : (
          nix
        ),
    },
    null,
    {
      k: "lbEinsaetze",
      kopf: "Eins.",
      fr: 2.8,
      zelle: (d) => (
        <Tip inhalt={tipLaufbahn(ktx, d)}>{d.laufbahn.einsaetze ? d.laufbahn.einsaetze : nix}</Tip>
      ),
      fuss: z.laufbahn.einsaetze ?? nix,
    },
    {
      k: "lbPp",
      kopf: "PP",
      fr: 3.6,
      zelle: (d) => (
        <Tip inhalt={tipLaufbahn(ktx, d)}>{d.laufbahn.pp != null ? <span data-testid="spielerprofil-diszi-alltime">{de(d.laufbahn.pp)}</span> : nix}</Tip>
      ),
      fuss: z.laufbahn.pp != null ? de(z.laufbahn.pp, 0) : nix,
    },
    {
      k: "lbMedaillen",
      kopf: "Medaillen",
      align: "mi",
      fr: 7.6,
      zelle: (d) => (
        <Tip inhalt={tipLaufbahn(ktx, d)}>
          <Medaillen gold={d.laufbahn.gold} silber={d.laufbahn.silber} bronze={d.laufbahn.bronze} podium={d.laufbahn.podium} />
        </Tip>
      ),
      fuss: <Medaillen gold={z.laufbahn.gold} silber={z.laufbahn.silber} bronze={z.laufbahn.bronze} podium={z.laufbahn.podium} />,
    },
    {
      k: "lbTop10",
      kopf: "Top 10",
      fr: 3,
      zelle: (d) => (d.laufbahn.top10 ? d.laufbahn.top10 : nix),
      fuss: z.laufbahn.top10 ?? nix,
    },
    {
      k: "lbOePlatz",
      kopf: "Ø Platz",
      fr: 3.6,
      zelle: (d) => (d.laufbahn.oePlatz != null ? de(d.laufbahn.oePlatz) : nix),
      fuss: z.laufbahn.oePlatz != null ? de(z.laufbahn.oePlatz) : nix,
    },
    null,
    {
      k: "naechster",
      kopf: "Nächster",
      align: "li",
      fr: 7.4,
      zelle: (d) => {
        const n = d.naechster;
        if (!n) return <span className="spd-leise">durch</span>;
        const inhalt = saisonVerdeckt ? null : tipSaison(ktx, d);
        return (
          <Tip inhalt={inhalt} className={`spd-kom${n.heute && n.gesetzt ? " is-heute" : n.gesetzt ? " is-ja" : ""}`}>
            {n.heute ? "heute" : `ST ${n.spieltag}`}
            {n.gesetzt ? " · gesetzt" : ""}
          </Tip>
        );
      },
    },
  ];
}

export function DisziplinTabelle({
  ktx,
  zusammenfassung,
  sortierung,
  onSortiere,
  gewaehlt,
  onWaehle,
  ecke,
}: {
  ktx: HoverKontext;
  zusammenfassung: Zusammenfassung;
  sortierung: Sortierung;
  onSortiere: (k: SortSchluessel) => void;
  gewaehlt: string;
  onWaehle: (id: string) => void;
  /** Gewählte Netz-Ecke: nur ihre Disziplinen bleiben hell. */
  ecke: string | null;
}) {
  const cols = spalten(ktx, zusammenfassung, onWaehle);
  const raster = cols.map((c) => `minmax(0, ${c ? c.fr : 0.4}fr)`).join(" ");
  const zeilen = sortiereZeilen(ktx.modell.zeilen, sortierung.k, sortierung.umgekehrt);
  const aufsteigend = startSortRichtungKleinZuerst(sortierung.k) !== sortierung.umgekehrt;
  const saison = ktx.modell.saisonNummer;
  const gruppen: Array<[string, number]> = [["", 3], ["Eignung", 4], ["Rang", 2], [saison != null ? `Saison ${saison}` : "Saison", 5], ["Laufbahn", 5], ["", 1]];
  const klasse = (c: Spalte) => `${c.align ?? "re"}`;
  return (
    <section className="spd-tafel spd-liste" data-testid="spielerprofil-diszi-tabelle">
      <header>
        <Tip inhalt={{ titel: "Alle 20 Disziplinen", fuss: "Klick auf eine Zeile zeigt rechts, woraus die Eignung kommt. Klick auf einen Spaltenkopf sortiert." }}>
          <h2>Alle 20 Disziplinen</h2>
        </Tip>
        <SkalaSchild skala="absolut" name="Skala absolut · alle Spieler" className="spd-schild" />
      </header>
      <div className="spd-st" style={{ gridTemplateColumns: raster }} role="table">
        <div className="spd-gr" role="row">
          {gruppen.map(([name, n], i) => (
            <Fragment key={i}>
              <span className={name ? undefined : "is-leer"} style={{ gridColumn: `span ${n}` }}>
                {name}
              </span>
              {i < gruppen.length - 1 ? <span className="is-leer" /> : null}
            </Fragment>
          ))}
        </div>
        <div className="spd-kp" role="row">
          {cols.map((c, i) =>
            c ? (
              <button
                key={c.k}
                type="button"
                role="columnheader"
                aria-sort={sortierung.k === c.k ? (aufsteigend ? "ascending" : "descending") : undefined}
                className={`${klasse(c)}${sortierung.k === c.k ? ` is-sort${aufsteigend ? " is-hoch" : ""}` : ""}`}
                onClick={() => c.k && onSortiere(c.k)}
                data-testid={`spielerprofil-diszi-sort-${c.k}`}
              >
                {c.kopf}
              </button>
            ) : (
              <span key={`l${i}`} />
            ),
          )}
        </div>
        {zeilen.map((d) => (
          <div
            key={d.id}
            role="row"
            className={`spd-z${d.id === gewaehlt ? " is-gew" : ""}${ecke && d.gruppe !== ecke ? " is-matt" : ""}`}
            onClick={() => onWaehle(d.id)}
            data-testid={`spielerprofil-diszi-zeile-${d.id}`}
            data-gruppe={d.gruppe}
          >
            {cols.map((c, i) =>
              c ? (
                <span key={c.k} role="cell" className={`${klasse(c)} spd-zelle`}>
                  {c.zelle?.(d)}
                </span>
              ) : (
                <span key={`l${i}`} className="spd-lk" />
              ),
            )}
          </div>
        ))}
        <div className="spd-z is-summe" role="row" data-testid="spielerprofil-diszi-summe">
          {cols.map((c, i) =>
            c ? (
              <span key={c.k} role="cell" className={`${klasse(c)} spd-zelle`}>
                {c.fuss ?? null}
              </span>
            ) : (
              <span key={`l${i}`} className="spd-lk" />
            ),
          )}
        </div>
      </div>
    </section>
  );
}
