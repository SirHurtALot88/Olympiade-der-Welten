"use client";

/**
 * Ansicht DISZIPLINEN (Mockup 24.11): die Konfigurations-Tabelle der Saison, jede Spalte sortierbar. Original-Position, Reihenfolge, Disziplin, Achse,
 * Format, Wertung (Team-Score / Solo-Duelle), 1. und 2. Durchgang mit Termin und Plaetzen, Mutator 1 und 2, dazu der Kaderstaerke-Rang des eigenen Teams,
 * seine Punkte und der Medaillen-Kurs. Rechts Kennzahlen, Plaetze je Disziplin und die technischen Angaben.
 */
import { LEAGUE_SIZE } from "@/lib/season/league-split";
import { useMemo } from "react";

import { baueDiszZeilen, SP_ACHSE_KURZ, SP_ACHSE_NAME, SP_ACHSEN, type SpAchse, type SpDiszZeile } from "@/lib/foundation/spielplan-modell";
import { WERTUNGS_MODUS_MARKE, type WertungsModus } from "@/lib/resolve/wertungs-modus";
import { useTabellenSortierung } from "@/lib/ui/tabellen-sortierung";

import { formatPunkte } from "@/lib/standings/punkte-format";
import { podPunkteText } from "@/lib/standings/pod-punkte";

import { DiszIcon, deZahl, kuerzelVon, PodZeichen, tippZeilen, type SpKontext } from "./spielplan-teile";
import { traitAnzeige } from "@/lib/traits/trait-anzeige";

type Key = "orig" | "reihenfolge" | "name" | "achse" | "format" | "wertung" | "t1" | "p1" | "t2" | "p2" | "m1" | "m2" | "rang" | "punkte" | "medaille";

const SPALTEN: Array<{ key: Key; kopf: string; breite: string; tipp?: string; rechts?: boolean }> = [
  { key: "orig", kopf: "Orig.", breite: "calc(var(--spu) * 2.8)", tipp: "Position in der offiziellen Matrix" },
  { key: "reihenfolge", kopf: "Reihenfolge", breite: "calc(var(--spu) * 5.4)", tipp: "Erstes Vorkommen im Spielplan dieser Saison" },
  { key: "name", kopf: "Disziplin", breite: "minmax(calc(var(--spu) * 9),1.1fr)" },
  { key: "achse", kopf: "Achse", breite: "calc(var(--spu) * 3.1)" },
  { key: "format", kopf: "Format", breite: "calc(var(--spu) * 5.6)", tipp: "Duell (zwei Teams) oder Vierergruppe (vier Teams, Plätze 1 bis 4)" },
  { key: "wertung", kopf: "Wertung", breite: "calc(var(--spu) * 5.8)", tipp: "Wie die Disziplin in dieser Saison gewertet wird: Team-Score (Summe des Teams) oder Solo-Duelle (1 gegen 1)" },
  { key: "t1", kopf: "1. Durchgang", breite: "calc(var(--spu) * 6.4)" },
  { key: "p1", kopf: "Plätze", breite: "calc(var(--spu) * 4)", tipp: "Spieler je Team im 1. Durchgang" },
  { key: "t2", kopf: "2. Durchgang", breite: "calc(var(--spu) * 6.4)" },
  { key: "p2", kopf: "Plätze", breite: "calc(var(--spu) * 4)", tipp: "Spieler je Team im 2. Durchgang" },
  { key: "m1", kopf: "Mutator 1", breite: "minmax(calc(var(--spu) * 5.2),1fr)", tipp: "Erster gewürfelter Mutator, je Durchgang (Treffer nach der Wertung)" },
  { key: "m2", kopf: "Mutator 2", breite: "minmax(calc(var(--spu) * 5.2),1fr)", tipp: "Zweiter gewürfelter Mutator, je Durchgang" },
  { key: "rang", kopf: "Rang", breite: "calc(var(--spu) * 3.6)", rechts: true, tipp: "Kaderstärke-Rang in der Liga (Mittel der besten sechs). Rang 1 ist der beste." },
  { key: "punkte", kopf: "Punkte", breite: "calc(var(--spu) * 5)", rechts: true, tipp: "Punkte in dieser Disziplin (Sieg 3 Punkte bei 5 oder 6 Plätzen, sonst 2; Remis 1)" },
  { key: "medaille", kopf: "Medaillen-Kurs", breite: "calc(var(--spu) * 6.8)", rechts: true, tipp: "Kurs: Platz in der Disziplin-Wertung der Liga heute. Vergeben wird am Saisonende." },
];

const termin = (z: SpDiszZeile, i: 0 | 1) => z.termine[i] ?? null;

function wertungVon(z: SpDiszZeile): WertungsModus | null {
  return z.termine[0]?.modus ?? z.termine[1]?.modus ?? null;
}

export default function SpielplanDisziplinen({ ctx, achse, setAchse }: { ctx: SpKontext; achse: SpAchse | null; setAchse: (a: SpAchse | null) => void }) {
  const { modell } = ctx;
  const ligaGroesse = modell.teams.filter((t) => t.liga === 1).length || LEAGUE_SIZE;
  const teamId = ctx.ownTeamId && modell.teamVon.has(ctx.ownTeamId) ? ctx.ownTeamId : ctx.blickId;
  const team = modell.teamVon.get(teamId);
  const alle = useMemo(() => baueDiszZeilen(modell, teamId), [modell, teamId]);
  const zeilen = useMemo(() => alle.filter((z) => achse == null || z.disziplin.achse === achse), [alle, achse]);

  const { sortiert, kopf } = useTabellenSortierung<SpDiszZeile, Key>(
    zeilen,
    {
      orig: { wert: (z) => z.disziplin.orig, standard: "auf" },
      reihenfolge: { wert: (z) => z.reihenfolge, standard: "auf" },
      name: { wert: (z) => z.disziplin.name, standard: "auf" },
      achse: { wert: (z) => SP_ACHSEN.indexOf(z.disziplin.achse), standard: "auf" },
      format: { wert: (z) => (z.disziplin.pod ? 1 : 0), standard: "auf" },
      wertung: { wert: (z) => (z.disziplin.pod ? null : (wertungVon(z) ?? null)), standard: "auf" },
      t1: { wert: (z) => termin(z, 0)?.nr ?? null, standard: "auf" },
      p1: { wert: (z) => termin(z, 0)?.spieler ?? null, standard: "ab" },
      t2: { wert: (z) => termin(z, 1)?.nr ?? null, standard: "auf" },
      p2: { wert: (z) => termin(z, 1)?.spieler ?? null, standard: "ab" },
      m1: { wert: (z) => z.termine.map((t) => t.mutatoren[0]).filter(Boolean).map(traitAnzeige).join(" ") || null, standard: "auf" },
      m2: { wert: (z) => z.termine.map((t) => t.mutatoren[1]).filter(Boolean).map(traitAnzeige).join(" ") || null, standard: "auf" },
      rang: { wert: (z) => z.rang, standard: "auf" },
      punkte: { wert: (z) => z.punkte, standard: "ab" },
      medaille: { wert: (z) => z.medaille, standard: "auf" },
    },
    { key: "reihenfolge", richtung: "auf" },
  );

  const raster = SPALTEN.map((s) => s.breite).join(" ");
  const plaetzeGesamt = zeilen.reduce((s, z) => s + z.termine.reduce((a, t) => a + (t.spieler ?? 0), 0), 0);
  const einsaetze = zeilen.reduce((s, z) => s + z.termine.length, 0);
  const pods = zeilen.filter((z) => z.disziplin.pod).length;
  const ohneMutator = zeilen.filter((z) => z.termine.every((t) => !t.mutatoren.some(Boolean))).length;
  const maxPlaetze = Math.max(6, ...zeilen.flatMap((z) => z.termine.map((t) => t.spieler ?? 0)));

  const terminZelle = (z: SpDiszZeile, i: 0 | 1) => {
    const t = termin(z, i);
    if (!t) return <span className="zu">–</span>;
    return (
      <button type="button" className="spl-termin" onClick={() => { ctx.setSt(t.nr); ctx.setAnsicht("saison"); }} title={`Spieltag ${t.nr} öffnen`}>
        <b className={`bc-t${t.aktuell && !t.gewertet ? " jetzt" : t.gewertet ? " alt" : ""}`}>ST {t.nr}</b>
        <small>{t.gewertet ? "gewertet" : t.aktuell ? "als Nächstes" : "offen"}</small>
      </button>
    );
  };
  const plaetzeZelle = (z: SpDiszZeile, i: 0 | 1) => {
    const t = termin(z, i);
    if (!t || t.spieler == null) return null;
    return (
      <span className="pbal">
        <b className="bc-t">{t.spieler}</b>
        <span className="bal">
          <i style={{ width: `${(t.spieler / 6) * 100}%`, background: `var(--spl-${z.disziplin.achse})` }} />
        </span>
      </span>
    );
  };
  const mutZelle = (z: SpDiszZeile, k: 0 | 1) => {
    const labels = z.termine.map((t) => ({ l: t.mutatoren[k], h: t.mutatorTreffer[k], sp: t.mutatorSpieler[k] }));
    if (labels.every((x) => !x.l)) return <span className="zu">keiner</span>;
    return (
      <span className="mut" data-bc-tip={labels
          .map((x, i) => `${i + 1}. Durchgang: ${x.l ? traitAnzeige(x.l) : "keiner"}${x.h != null ? ` · ${x.h} Treffer${x.sp.length ? ` (getroffen: ${x.sp.join(", ")})` : ""}` : " · Treffer stehen nach dem Ergebnis fest"}`)
          .join(" · ")}>
        {labels.map((x, i) => (
          <span key={i}>
            <em>{i + 1}.</em> {x.l ? traitAnzeige(x.l) : "–"}
            {x.h != null && x.l ? <small className="bc-t"> {x.h}×</small> : null}
          </span>
        ))}
      </span>
    );
  };

  const zelle = (z: SpDiszZeile, key: Key) => {
    switch (key) {
      case "orig":
        return <span className="bc-t stumm">{z.disziplin.orig}</span>;
      case "reihenfolge":
        return <span className="bc-t">ab ST {z.termine[0]?.nr ?? "–"}</span>;
      case "name":
        return (
          <span className="dname">
            <DiszIcon id={z.disziplin.id} name={z.disziplin.name} />
            {z.disziplin.name}
          </span>
        );
      case "achse":
        return <b className={`ac a-${z.disziplin.achse}`}>{SP_ACHSE_KURZ[z.disziplin.achse]}</b>;
      case "format": {
        if (z.disziplin.pod) {
          return (
            <span className="spl-tag pod vier" data-bc-tip={z.disziplin.id === "staffel" ? "Vierergruppe: vier Teams gleichzeitig, Platz 1 bis 4. Hat die Liga 16 oder 20 Teams und gilt das große Format, startet die Staffel stattdessen mit allen Teams der Liga gemeinsam." : `Vierergruppe: vier Teams gleichzeitig, Platz 1 bis 4 (${[...new Set(z.termine.map((t) => podPunkteText(t.siegPunkte)))].join(" bzw. ")} Punkte)`} tabIndex={0}>
              <PodZeichen art="vier" />
              Vierergruppe
            </span>
          );
        }
        // FORMAT JE SPIEL (29.11.): je Termin das gezogene Format („Shootout · Feldspiel“), Varianten in Gold.
        if (z.termine.some((t) => t.formatName)) {
          return (
            <span className="fvl" data-testid={`spielplan-format-${z.disziplin.id}`}>
              {z.termine.map((t, i) => (
                <span key={t.nr} className={`spl-tag fv${t.formatVariante ? " v" : ""}`} data-bc-tip={t.formatTipp ? tippZeilen(t.formatTipp) : undefined}>
                  {i + 1}. {t.formatKurz ?? t.formatName ?? "–"}
                </span>
              ))}
            </span>
          );
        }
        return <span className="spl-tag">Duell</span>;
      }
      case "wertung": {
        if (z.disziplin.pod) return <span className="zu">Platz 1 bis 4</span>;
        const m = wertungVon(z);
        return m ? <span className={`spl-tag modus m-${m}`}>{WERTUNGS_MODUS_MARKE[m]}</span> : <span className="zu">–</span>;
      }
      case "t1":
        return terminZelle(z, 0);
      case "p1":
        return plaetzeZelle(z, 0);
      case "t2":
        return terminZelle(z, 1);
      case "p2":
        return plaetzeZelle(z, 1);
      case "m1":
        return mutZelle(z, 0);
      case "m2":
        return mutZelle(z, 1);
      case "rang":
        return z.rang != null ? <b className={`bc-t ${z.rang <= 4 ? "plus" : z.rang > ligaGroesse - 4 ? "minus" : ""}`}>{z.rang}.</b> : <span className="zu">–</span>;
      case "punkte":
        return (
          <span className="bz2">
            <b className="bc-t">{z.punkte != null ? `${formatPunkte(z.punkte)} P` : "–"}</b>
            <small>{z.einsaetze ? `aus ${z.einsaetze}` : "noch offen"}</small>
          </span>
        );
      case "medaille":
        return z.medaille != null ? (
          <span className="bz2">
            <b className={`bc-t ${z.medaille <= 3 ? "plus" : ""}`}>{z.medaille}.</b>
            <small>von {z.medailleVon}</small>
          </span>
        ) : (
          <span className="zu">noch offen</span>
        );
    }
  };

  const nr = zeilen.length || 1;
  return (
    <>
    <section className="spl-pan spl-fbar" aria-label="Filter" data-testid="spielplan-filter-disz">
      <span className="gk">Achse</span>
      <span className="seg" role="group" aria-label="Achse">
        <button type="button" className={achse == null ? "an" : ""} aria-pressed={achse == null} onClick={() => setAchse(null)}>
          Alle
        </button>
        {SP_ACHSEN.map((a) => (
          <button key={a} type="button" className={achse === a ? "an" : ""} aria-pressed={achse === a} onClick={() => setAchse(achse === a ? null : a)} data-testid={`spielplan-achse-${a}`}>
            <b className={achse === a ? "" : `a-${a} ac`}>{SP_ACHSE_NAME[a]}</b>
          </button>
        ))}
      </span>
      <span className="hin">Jede Disziplin kommt genau zweimal je Saison vor, mit eigener Platzzahl je Durchgang.</span>
    </section>
    <div className="spl-disz" data-testid="spielplan-disziplinen">
      <section className="spl-pan spl-dz-pan">
        <div className="spl-pk">
          <h2>Disziplinen der Saison</h2>
          <span className="spl-tag go">{zeilen.length} Disziplinen</span>
          <span className="sp" />
          <small className="u">Klick auf eine Spalte sortiert · Klick auf einen Termin öffnet den Spieltag · Rang, Punkte und Kurs für {team?.name ?? "dein Team"}</small>
        </div>
        <div className="spl-tbl" role="table" aria-label="Disziplinen der Saison">
          <div className="th" role="row" style={{ gridTemplateColumns: raster }}>
            {SPALTEN.map((s) => {
              const h = kopf(s.key);
              return (
                <button key={s.key} type="button" role="columnheader" className={`${h.aktiv ? "so" : ""}${s.rechts ? " r" : ""}`} aria-sort={h.ariaSort} data-bc-tip={s.tipp} onClick={h.onKlick} data-testid={`spielplan-disz-sort-${s.key}`}>
                  {s.kopf}
                  {h.pfeil}
                </button>
              );
            })}
          </div>
          <div className="zeilen" style={{ gridTemplateRows: `repeat(${nr}, minmax(0, 1fr))` }}>
            {sortiert.map((z) => (
              <div key={z.disziplin.id} className={`tz${ctx.dFilter === z.disziplin.id ? " an" : ""}`} role="row" style={{ gridTemplateColumns: raster }} data-testid="spielplan-disz-zeile">
                {SPALTEN.map((s) => (
                  <span key={s.key} role="cell" className={s.rechts ? "r" : undefined}>
                    {zelle(z, s.key)}
                  </span>
                ))}
              </div>
            ))}
          </div>
        </div>
        <div className="spl-tfuss">
          <span>
            Reihenfolge und Plätze stammen aus dem Saison-Seed und stehen mit dem Saisonstart fest · Wertung je Disziplin: {WERTUNGS_MODUS_MARKE.team} oder {WERTUNGS_MODUS_MARKE.solo}
            {modell.medaillenAktiv ? "" : " · Medaillen-Regel in diesem Spielstand aus: der Kurs zeigt nur den Stand"}
          </span>
        </div>
      </section>
      <section className="spl-pan spl-uebers">
        <div className="spl-pk">
          <h2>Überblick</h2>
        </div>
        <div className="spl-pb">
          <div className="spl-wert3">
            <div>
              <small>Disziplinen</small>
              <strong className="bc-t">{zeilen.length}</strong>
              <em>davon {pods} in Vierergruppen</em>
            </div>
            <div>
              <small>Plätze gesamt</small>
              <strong className="bc-t">{plaetzeGesamt}</strong>
              <em>über beide Durchgänge</em>
            </div>
            <div>
              <small>Ø Plätze je Einsatz</small>
              <strong className="bc-t">{einsaetze ? deZahl(plaetzeGesamt / einsaetze) : "–"}</strong>
              <em>zwischen 2 und 6</em>
            </div>
            <div>
              <small>Ohne Mutator</small>
              <strong className="bc-t">{ohneMutator}</strong>
              <em>von {zeilen.length}</em>
            </div>
          </div>
          <h4 className="spl-wk">Plätze je Disziplin · 1. und 2. Durchgang</h4>
          <div className="spl-balk">
            {zeilen.map((z) => (
              <div key={z.disziplin.id} data-bc-tip={`${z.disziplin.name}: ${z.termine.map((t) => t.spieler ?? "–").join(" und ")} Plätze`}>
                <i style={{ height: `${((z.termine[1]?.spieler ?? 0) / maxPlaetze) * 100}%`, background: `var(--spl-${z.disziplin.achse})`, opacity: 0.5 }} />
                <i style={{ height: `${((z.termine[0]?.spieler ?? 0) / maxPlaetze) * 100}%`, background: `var(--spl-${z.disziplin.achse})` }} />
              </div>
            ))}
          </div>
          <div className="spl-balkx">
            {zeilen.map((z) => (
              <span key={z.disziplin.id}>{kuerzelVon(z.disziplin.id, z.disziplin.name)}</span>
            ))}
          </div>
          <div className="spl-z2">
            <span>Wer viele Plätze braucht</span>
            <b>breiter Kader zählt</b>
          </div>
          <div className="spl-z2">
            <span>Vierergruppen</span>
            <b>{modell.disziplinen.filter((d) => d.pod).map((d) => d.name).join(" · ")}</b>
          </div>
          <div className="spl-z2">
            <span>Paarung</span>
            <b>gilt für beide Disziplinen des Spieltags</b>
          </div>
          <span className="spl-fuell" />
          <div className="spl-technik">
            {modell.hatPaarungen ? "Der Spielplan steht mit dem Saisonstart fest und ändert sich nicht mehr." : "Dieser Spielstand hat noch keine Paarungen: gezeigt werden nur die Disziplinen."}
          </div>
        </div>
      </section>
    </div>
    </>
  );
}
