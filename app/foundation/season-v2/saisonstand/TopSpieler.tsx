"use client";

/**
 * SAISONSTAND „Die zehn besten Spieler“ (30.12., ersetzt „Deine Konkurrenten“: die Tabelle steht ja daneben). Zwei Spalten zu fünf.
 * Zahlen aus den Modellen der Bestenliste; vor dem ersten Spieltag die sichtbar Stärksten. Reine Anzeige.
 */
import { useMemo, useState, type CSSProperties } from "react";

import { naechsterSort, Portrait, sortiere, Spaltenkopf, TipInhalt, Tz, type Sort, type Spalte } from "@/app/foundation/bestenliste/teile";
import { DIkon, TeamWappen, zahl, type SaisonKontext } from "@/app/foundation/season-v2/saisonstand/gemeinsam";
import { NamenLink } from "@/components/foundation/broadcast";
import type { GameState } from "@/lib/data/olyDataTypes";
import { getPlayerPortraitMediaModel } from "@/lib/data/mediaAssets";
import { baueSaisonSpieler } from "@/lib/foundation/bestenlisten/saison-modell";
import { baueSpielerBestenliste } from "@/lib/foundation/bestenlisten/spieler-modell";
import { topNachPp, topNachStaerke, type TopZeile } from "@/lib/season/saisonstand-top-spieler";

type TSpalte = Spalte & { aufsteigend?: boolean; wert: (z: TopZeile & { rang: number }) => string | number | null };

export default function TopSpieler({
  ctx,
  gameState,
  ownTeamId,
  vorschau = [],
  schmal = false,
  onSpieler,
  onBestenliste,
}: {
  ctx: SaisonKontext;
  gameState: GameState;
  ownTeamId: string | null;
  /** Playoff-Paarungen nach heutigem Stand. */
  vorschau?: readonly string[];
  /** Schmale rechte Spalte (Matrix, Verlauf): ohne Form und beste Disziplin, damit die Namen ganz bleiben. */
  schmal?: boolean;
  onSpieler: (playerId: string) => void;
  onBestenliste?: () => void;
}) {
  const { modell } = ctx;
  // Nur neu rechnen, wenn sich der Spielstand ändert.
  const bestenliste = useMemo(() => {
    const spieler = baueSpielerBestenliste(gameState);
    return { nr: spieler.saisons.aktuelleNr, saison: baueSaisonSpieler(gameState, spieler) };
  }, [gameState]);
  const vorSaison = bestenliste.saison.spieltage.length === 0;
  const zehn = useMemo(() => {
    const inLiga = (teamId: string) => modell.nachId.has(teamId);
    const liste = vorSaison
      ? topNachStaerke(gameState, ownTeamId, inLiga, (p) => {
          const m = getPlayerPortraitMediaModel(p);
          return { portraitSrc: m.thumbSrc, initials: m.initials };
        })
      : topNachPp(bestenliste.saison, bestenliste.nr, inLiga);
    return liste.map((z, i) => ({ ...z, rang: i + 1 }));
  }, [vorSaison, bestenliste, gameState, ownTeamId, modell]);

  const [sort, setSort] = useState<Sort>({ k: "rang", d: 1 });
  const hatForm = !vorSaison && !schmal;
  const formSumme = (z: TopZeile) => z.form.reduce((s, f) => s + (f.pp ?? 0), 0);
  const maxPp = Math.max(0.1, ...zehn.flatMap((z) => z.form.map((f) => f.pp ?? 0)));
  const alleSpalten: TSpalte[] = [
    { k: "rang", kopf: "#", breite: schmal ? "1.5em" : "1.9em", art: "mi", aufsteigend: true, titel: "Rang", wert: (z) => z.rang },
    { k: "name", kopf: "Spieler", breite: "minmax(0, 1fr)", art: "li", aufsteigend: true, titel: "Spieler", erklaerung: "Klick auf den Namen öffnet die Spielerakte.", wert: (z) => z.name },
    { k: "klub", kopf: "Klub", breite: schmal ? "1.9em" : "2.4em", art: "mi", aufsteigend: true, titel: "Klub", wert: (z) => modell.nachId.get(z.teamId)?.zeile.teamName ?? "" },
    vorSaison
      ? { k: "wert", kopf: "Stärke", breite: "4em", titel: "Stärke heute", erklaerung: "Eigene Spieler genau, fremde nur, was du weißt.", wert: (z) => z.wert }
      : { k: "wert", kopf: "PP", breite: "2.9em", titel: "Player Points", erklaerung: "Diese Saison, wie in der Bestenliste.", wert: (z) => z.wert },
    ...(hatForm ? [{ k: "form", kopf: "Form", breite: "3.4em", art: "mi", titel: "Form", erklaerung: "PP je Spieltag, die letzten fünf, der neueste rechts.", wert: formSumme } satisfies TSpalte] : []),
    { k: "beste", kopf: "Beste", breite: "7.2em", art: "li", aufsteigend: true, titel: "Beste Disziplin", erklaerung: vorSaison ? "Nach dem, was du über den Spieler weißt." : "Disziplin mit den meisten PP dieser Saison.", wert: (z) => (z.beste ? ctx.disziplin(z.beste.disziplinId).name : null) },
  ];
  const spalten = alleSpalten.filter((s) => !schmal || s.k !== "beste");
  const aktiv = spalten.find((s) => s.k === sort.k) ?? spalten[0]!;
  const zeilen = sortiere(zehn, aktiv.wert, sort.d, (a, b) => a.rang - b.rang);
  const haelfte = Math.ceil(zeilen.length / 2);
  const titel = vorSaison ? "Die zehn Stärksten" : "Die zehn Besten";

  return (
    <section className={`bl-tafel ssn-top${schmal ? " ssn-top--schmal" : ""}`} data-testid="ssn-top">
      <header>
        <h2>
          {onBestenliste ? <button type="button" onClick={onBestenliste} data-testid="ssn-top-bestenliste" title="Zur Bestenliste">{titel} ›</button> : titel}
        </h2>
        <small>{vorSaison ? `Liga ${ctx.liga} · nach Kaderwerten, noch kein Spieltag` : `Liga ${ctx.liga} · Player Points der Saison`}</small>
        {vorschau.length > 0 ? (
          <Tz className="ssn-schild" inhalt={<TipInhalt titel="Playoff nach heutigem Stand" zeilen={vorschau.map((t, i) => ({ l: `Duell ${i + 1}`, w: t }))} fuss="Best of 3 nach dem letzten Spieltag." />} ausrichtung="rechts">
            Playoff heute
          </Tz>
        ) : null}
      </header>
      <div className="ssn-topsp" style={{ "--sp": spalten.map((s) => s.breite).join(" ") } as CSSProperties}>
        {[zeilen.slice(0, haelfte), zeilen.slice(haelfte)].map((haelfteZeilen, h) => (
          <div key={h} role="table">
            <Spaltenkopf spalten={spalten} sort={{ k: aktiv.k, d: sort.d }} onSort={(k) => setSort((alt) => naechsterSort(alt, k, spalten.find((s) => s.k === k)?.aufsteigend))} />
            {haelfteZeilen.map((z) => {
              const team = modell.nachId.get(z.teamId);
              const disziplin = z.beste ? ctx.disziplin(z.beste.disziplinId) : null;
              return (
                <div key={z.playerId} role="row" className={`bl-lz${z.teamId === ownTeamId ? " mein" : ""}`} data-testid="ssn-top-zeile" data-player-id={z.playerId}>
                  <span className="mi ssn-rang">{z.rang}</span>
                  <span className="li">
                    <Portrait s={z} />
                    <NamenLink als="span" className="bl-nm ssn-spn" onOpen={() => onSpieler(z.playerId)} titel={`${z.name} · Spielerakte öffnen`}>{z.name}</NamenLink>
                  </span>
                  <span className="mi">{team ? <TeamWappen team={team} /> : "–"}</span>
                  <span className="staerke">{z.staerke ? (z.staerke.von === z.staerke.bis ? zahl(z.staerke.von) : `${zahl(z.staerke.von)}–${zahl(z.staerke.bis)}`) : zahl(z.wert)}</span>
                  {hatForm ? (
                    <Tz className="mi" inhalt={<TipInhalt titel={`Form · ${z.name}`} zeilen={z.form.map((f) => ({ l: `Spieltag ${f.spieltag}`, w: f.pp == null ? "–" : `${zahl(f.pp)} PP` }))} />}>
                      <span className="bl-vl" style={{ gridTemplateColumns: `repeat(${z.form.length}, 1fr)` }}>
                        {z.form.map((f) => (f.pp == null ? <i key={f.spieltag} className="leer" /> : <i key={f.spieltag} style={{ height: `${Math.max(8, Math.min(100, Math.round((f.pp / maxPp) * 100)))}%` }} />))}
                      </span>
                    </Tz>
                  ) : null}
                  {schmal ? null : disziplin ? (
                    <Tz className="li ssn-bd" ausrichtung="rechts" inhalt={<TipInhalt titel={disziplin.name} zeilen={z.beste?.pp == null ? [] : [{ l: "PP dieser Saison", w: zahl(z.beste.pp) }]} />}>
                      <DIkon d={disziplin} />
                      <span>{disziplin.name}</span>
                    </Tz>
                  ) : <span className="mi bl-m0">–</span>}
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </section>
  );
}
