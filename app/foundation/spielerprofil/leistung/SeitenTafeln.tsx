"use client";

/** Rechte Spalte unten: „Im Kader“ (Liste scrollt), „PP je Bereich“ und „Team mit und ohne“; jede Zeile mit Auflistung im Hover. */
import { useState, type ReactNode } from "react";

import { KlasseIkon } from "@/app/foundation/ClassIcon";
import OptimizedMediaImage from "@/app/foundation/OptimizedMediaImage";
import { PassendText } from "@/components/foundation/PassendText";
import { HoverKarte } from "@/components/foundation/broadcast/HoverKarte";
import type { GameState } from "@/lib/data/olyDataTypes";
import { getPlayerPortraitMediaModel } from "@/lib/data/mediaAssets";
import type { SaisonBilanzZeile, SaisonKaderZeile, SaisonLeistung } from "@/lib/foundation/spielerprofil-leistung-saison";

import { HoverListe } from "../gemeinsam/HoverListe";
import { MedailleZeichen } from "../start/Zeichen";
import { Delta, NIX, Nix, RangKaestchen, SortKopf, Tipp, de, vz, type Richtung } from "./teile";

/* ---------------------------------------------------------------- Im Kader */
type KaderSpalte = "name" | "einsaetze" | "pp" | "schnitt" | "delta" | "gold" | "silber" | "bronze" | "rang";

const KADER_SPALTEN: ReadonlyArray<readonly [KaderSpalte, ReactNode, string, "" | "li" | "mi"]> = [
  ["name", "Spieler", "Spieler", "li"],
  ["einsaetze", "Eins.", "Einsätze", ""],
  ["pp", "PP", "Player Points", ""],
  ["schnitt", "Ø PP", "Ø PP je Einsatz", ""],
  ["delta", "± Erw.", "Abstand zur Erwartung", ""],
  ["gold", <MedailleZeichen key="g" stufe="gold" />, "Gold", "mi"],
  ["silber", <MedailleZeichen key="s" stufe="silber" />, "Silber", "mi"],
  ["bronze", <MedailleZeichen key="b" stufe="bronze" />, "Bronze", "mi"],
  ["rang", "Rang", "PP-Rang, beide Ligen", ""],
];

export function KaderTafel({ leistung: l, gameState, onOpenPlayer }: { leistung: SaisonLeistung; gameState: GameState; onOpenPlayer?: (playerId: string) => void }) {
  const [sort, setSort] = useState<{ spalte: KaderSpalte; richtung: Richtung }>({ spalte: "pp", richtung: -1 });
  const onSort = (spalte: KaderSpalte) =>
    setSort((alt) => ({ spalte, richtung: alt.spalte === spalte ? (alt.richtung === 1 ? -1 : 1) : spalte === "name" || spalte === "rang" ? 1 : -1 }));
  const spielerVon = new Map(gameState.players.map((p) => [p.id, p] as const));
  const wert = (z: SaisonKaderZeile): string | number | null => (sort.spalte === "name" ? z.name : sort.spalte === "rang" ? z.ppRang : z[sort.spalte]);
  const zeilen = [...l.kader.spieler].sort((a, b) => {
    const x = wert(a);
    const y = wert(b);
    if (x == null || y == null) return x == null && y == null ? 0 : x == null ? 1 : -1;
    const cmp = typeof x === "string" ? x.localeCompare(String(y), "de") : x - Number(y);
    return cmp !== 0 ? cmp * sort.richtung : b.pp - a.pp;
  });
  const kaderPlatz = new Map(l.kader.spieler.map((z, i) => [z.playerId, i + 1] as const));
  const zahl = (n: number) => (n > 0 ? n : <Nix />);

  return (
    <section className="spl-tafel spl-kader" data-testid="spielerprofil-leistung-kader">
      <header>
        <h2>Im Kader</h2>
        <small>
          {l.kader.spieler.length} Spieler · Kader-Ø {de(l.kader.schnittPpJeEinsatz, 2)} PP je Einsatz
        </small>
      </header>
      {l.kader.spieler.length === 0 ? <p className="splg-leer">Ohne Verein gibt es keinen Kader.</p> : null}
      <div className="spl-rolle-huelle">
      <div className="spl-rolle" role="table" aria-label="Mitspieler der Saison">
        <div className="spl-kz spl-kd" role="row">
          <span aria-hidden="true" />
          {KADER_SPALTEN.map(([id, kopf, titel, cls]) => (
            <SortKopf key={id} testId="kader" spalte={id} sort={sort} onSort={onSort} titel={titel} className={cls || undefined}>
              {kopf}
            </SortKopf>
          ))}
        </div>
        {zeilen.map((z) => {
          const spieler = spielerVon.get(z.playerId);
          const portrait = spieler ? getPlayerPortraitMediaModel(spieler) : null;
          return (
            <HoverKarte<HTMLDivElement>
              key={z.playerId}
              seitlich="links"
              inhalt={
                <HoverListe
                  titel={z.name}
                  zeilen={[
                    { name: "Einsätze", wert: z.einsaetze },
                    { name: "Player Points", wert: de(z.pp) },
                    { name: "Ø PP je Einsatz", wert: de(z.schnitt, 2) },
                    { name: "Gegen die Erwartung", wert: z.delta != null ? vz(z.delta) : NIX },
                    { name: "Gold · Silber · Bronze", wert: `${z.gold} · ${z.silber} · ${z.bronze}` },
                    { name: "PP-Rang, beide Ligen", wert: `${z.ppRang} von ${l.kopf.pp.rangVon}` },
                  ]}
                />
              }
            >
              {(p) => (
                <div {...p} role="row" className={`spl-z spl-kd${z.ich ? " is-ich" : ""}`} aria-current={z.ich ? "true" : undefined}>
                  <span role="cell">{kaderPlatz.get(z.playerId)}.</span>
                  <span role="cell" className="li">
                    <OptimizedMediaImage className="spl-portrait" src={portrait?.src} alt="" fallbackLabel={portrait?.initials ?? "?"} />
                    {!z.ich && onOpenPlayer ? (
                      <button type="button" className="spl-name" onClick={() => onOpenPlayer(z.playerId)}>
                        <PassendText className="spl-name__t" title="" mindest={0.74}>
                          {z.name}
                        </PassendText>
                      </button>
                    ) : (
                      <PassendText className="spl-name spl-name__t" title="" mindest={0.74}>
                        {z.name}
                      </PassendText>
                    )}
                    <KlasseIkon klasse={z.klasse} size="1em" />
                  </span>
                  <span role="cell">{z.einsaetze}</span>
                  <span role="cell">
                    <b>{de(z.pp)}</b>
                  </span>
                  <span role="cell">{de(z.schnitt, 2)}</span>
                  <span role="cell">{z.delta != null ? <Delta wert={z.delta} /> : <Nix />}</span>
                  <span role="cell" className="mi">{zahl(z.gold)}</span>
                  <span role="cell" className="mi">{zahl(z.silber)}</span>
                  <span role="cell" className="mi">{zahl(z.bronze)}</span>
                  <span role="cell">
                    <RangKaestchen rang={z.ppRang} von={l.kopf.pp.rangVon} />
                  </span>
                </div>
              )}
            </HoverKarte>
          );
        })}
      </div>
      </div>
    </section>
  );
}

/* ---------------------------------------------------------------- PP je Bereich */
const BEREICH_NAME = { pow: "POW", spe: "SPE", men: "MEN", soc: "SOC" } as const;

export function BereichTafel({ leistung: l, label }: { leistung: SaisonLeistung; label: (disziplinId: string) => string }) {
  const max = Math.max(1, ...l.bereiche.map((b) => b.pp));
  return (
    <section className="spl-tafel spl-bereiche" data-testid="spielerprofil-leistung-bereiche">
      <header>
        <h2>PP je Bereich</h2>
        <small>Summe · Ø · Rang</small>
      </header>
      <div className="spl-br">
        {l.bereiche.map((b) => (
          <Tipp
            key={b.achse}
            className={`spl-br__z is-${b.achse}`}
            inhalt={
              <HoverListe
                titel={`${BEREICH_NAME[b.achse]} · ${b.einsaetze} ${b.einsaetze === 1 ? "Einsatz" : "Einsätze"}`}
                zeilen={
                  b.liste.length
                    ? [
                        ...b.liste.map((z) => ({ name: `ST ${z.spieltag} · ${label(z.disziplinId)}`, wert: de(z.pp) })),
                        { name: "Summe", wert: de(b.pp), summe: true },
                        ...(b.rang != null ? [{ name: "Rang unter allen mit Einsatz", wert: `${b.rang} von ${b.rangVon}` }] : []),
                      ]
                    : [{ name: "Noch kein Einsatz" }]
                }
              />
            }
          >
            <span className="spl-br__lab">
              <i aria-hidden="true" />
              {BEREICH_NAME[b.achse]}
            </span>
            <span className="spl-br__bn">
              <i style={{ width: `${(b.pp / max) * 100}%` }} />
            </span>
            <b>{b.einsaetze ? de(b.pp) : <Nix />}</b>
            <span className="spl-br__s">{b.schnitt != null ? de(b.schnitt, 2) : <Nix />}</span>
            <span className="spl-br__r">{b.rang != null ? <RangKaestchen rang={b.rang} von={b.rangVon} /> : <Nix />}</span>
          </Tipp>
        ))}
      </div>
    </section>
  );
}

/* ---------------------------------------------------------------- Team mit und ohne */
type BilanzSpalte = "dreiP" | "zweiP" | "u" | "n" | "punkte" | "schnitt";
const BILANZ_SPALTEN: ReadonlyArray<readonly [BilanzSpalte, string, string]> = [
  ["dreiP", "3P", "Siege mit 3 Punkten"],
  ["zweiP", "2P", "Siege mit 2 Punkten"],
  ["u", "U", "Unentschieden"],
  ["n", "N", "Niederlagen"],
  ["punkte", "Pkt", "Tabellenpunkte"],
  ["schnitt", "Ø", "Punkte je Disziplin"],
];

export function MitOhneTafel({ leistung: l, name, mit, ohne }: { leistung: SaisonLeistung; name: string; mit: string; ohne: string }) {
  const [sort, setSort] = useState<{ spalte: BilanzSpalte; richtung: Richtung } | null>(null);
  const zeilen: Array<{ id: "mit" | "ohne"; titel: string; kurz: string; b: SaisonBilanzZeile }> = [
    { id: "mit", titel: `Mit ${name}`, kurz: mit, b: l.mitOhne.mit },
    { id: "ohne", titel: `Ohne ${name}`, kurz: ohne, b: l.mitOhne.ohne },
  ];
  if (sort) zeilen.sort((a, b) => ((a.b[sort.spalte] ?? -1) - (b.b[sort.spalte] ?? -1)) * sort.richtung);
  const beste = Math.max(l.mitOhne.mit.schnitt ?? -1, l.mitOhne.ohne.schnitt ?? -1);

  return (
    <section className="spl-tafel spl-mitohne" data-testid="spielerprofil-leistung-mitohne">
      <header>
        <h2>Team mit und ohne</h2>
      </header>
      <div role="table" aria-label={`Team mit und ohne ${name}`}>
        <div className="spl-kz spl-mo" role="row">
          <span aria-hidden="true" />
          {BILANZ_SPALTEN.map(([id, kopf, titel]) => (
            <SortKopf
              key={id}
              testId="bilanz"
              spalte={id}
              sort={sort ?? { spalte: "" as BilanzSpalte, richtung: -1 }}
              onSort={(spalte) => setSort((alt) => ({ spalte, richtung: alt?.spalte === spalte ? (alt.richtung === 1 ? -1 : 1) : -1 }))}
              titel={titel}
            >
              {kopf}
            </SortKopf>
          ))}
        </div>
        {zeilen.map((z) => (
          <HoverKarte<HTMLDivElement>
            key={z.id}
            seitlich="links"
            inhalt={
              <HoverListe
                titel={z.titel}
                zeilen={[
                  { name: "Disziplinen", wert: z.b.disziplinen },
                  { name: "Siege mit 3 Punkten", wert: z.b.dreiP },
                  { name: "Siege mit 2 Punkten", wert: z.b.zweiP },
                  { name: "Unentschieden", wert: z.b.u },
                  { name: "Niederlagen", wert: z.b.n },
                  { name: "Punkte", wert: de(z.b.punkte, 0), summe: true },
                ]}
              />
            }
          >
            {(p) => (
              <div {...p} role="row" className="spl-z spl-mo" data-testid={`spielerprofil-leistung-bilanz-${z.id}`}>
                <span role="cell" className="li">{z.kurz}</span>
                <span role="cell">{z.b.dreiP}</span>
                <span role="cell">{z.b.zweiP}</span>
                <span role="cell">{z.b.u}</span>
                <span role="cell">{z.b.n}</span>
                <span role="cell">{de(z.b.punkte, 0)}</span>
                <span role="cell">
                  <b className={z.b.schnitt != null && z.b.schnitt === beste && l.mitOhne.mit.schnitt !== l.mitOhne.ohne.schnitt ? "spl-best" : undefined}>{de(z.b.schnitt, 2)}</b>
                </span>
              </div>
            )}
          </HoverKarte>
        ))}
      </div>
    </section>
  );
}
