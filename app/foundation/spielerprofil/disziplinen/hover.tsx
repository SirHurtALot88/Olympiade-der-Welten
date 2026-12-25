"use client";

import { formatPunkte } from "@/lib/standings/punkte-format";
import type { ReactNode } from "react";

import { HoverKarte } from "@/components/foundation/broadcast/HoverKarte";
import { EIGNUNG_ERKLAERUNG, type DisziplinenModell, type DisziplinZeile, type KaderEintrag } from "@/lib/foundation/spielerprofil-disziplinen-modell";
import { HoverListe, type HoverZeile } from "../gemeinsam/HoverListe";

/** Hover-Auflistung (Mockup: `tip(titel, zeilen, fuß)`). Ohne Zeilen und Fuß bleibt die Karte weg. */
export type TipInhalt = { titel: ReactNode; zeilen?: HoverZeile[]; fuss?: ReactNode } | null;

export function Tip({ inhalt, children, className }: { inhalt: TipInhalt; children: ReactNode; className?: string }) {
  return (
    <HoverKarte<HTMLSpanElement> inhalt={inhalt ? <HoverListe titel={inhalt.titel} zeilen={inhalt.zeilen} fuss={inhalt.fuss} /> : null}>
      {(p) => (
        <span {...p} className={className ? `spd-tip ${className}` : "spd-tip"}>
          {children}
        </span>
      )}
    </HoverKarte>
  );
}

export const de = (x: number | null | undefined, n = 1) =>
  x == null || !Number.isFinite(x) ? "–" : x.toLocaleString("de-DE", { minimumFractionDigits: n, maximumFractionDigits: n });

export const vz = (x: number | null | undefined, n = 1) =>
  x == null || !Number.isFinite(x) ? "–" : `${x > 0 ? "+" : x < 0 ? "−" : "±"}${de(Math.abs(x), n)}`;

export const Ach = ({ bereich }: { bereich: string }) => <i className={`spd-ach spd-b-${bereich}`} aria-hidden="true" />;

/* ------------------------------------------------------------------ Inhalte je Spalte */

export type HoverKontext = {
  modell: DisziplinenModell;
  name: string;
  /** Liga-Name des Vergleichsfelds, zum Beispiel „Liga 1“. */
  liga: string;
  /** Anzahl Teams im Spiel (Starter je Spieltag). */
  teams: number;
  siegPunkte: (slots: number, disciplineId?: string) => number;
};

const VERDECKT = "Ohne Scouting verdeckt.";

export function tipEignung(k: HoverKontext, z: DisziplinZeile): TipInhalt {
  const zeigen = z.traegt.slice(0, 5);
  const rest = z.traegt.slice(5);
  const summeRest = rest.reduce((s, x) => s + (x.beitrag ?? 0), 0);
  const summe = z.traegt.reduce((s, x) => s + (x.beitrag ?? 0), 0);
  const exakt = z.traegt.every((x) => x.beitrag != null);
  return {
    titel: `${z.name}: woraus die Eignung kommt`,
    zeilen: [
      ...zeigen.map((x) => ({
        name: (
          <>
            <Ach bereich={x.bereich} />
            {x.name} {x.wertText} × {x.gewicht} %
          </>
        ),
        wert: x.beitrag != null ? de(x.beitrag) : "?",
      })),
      ...(rest.length ? [{ name: `${rest.length} weitere Attribute`, wert: exakt ? de(summeRest) : "?" }] : []),
      ...(exakt ? [{ name: "Summe Gewicht × Wert", wert: de(summe), summe: true }] : []),
      { name: "Eignung", wert: z.wert.text, summe: !exakt },
      ...(z.ligaMittel != null ? [{ name: `${k.liga}, Mitte`, wert: de(z.ligaMittel) }] : []),
    ],
    fuss: exakt ? `${EIGNUNG_ERKLAERUNG} Trait und Form kommen am Spieltag dazu.` : "Die Gewichte sind offen, Attribute und Beiträge ohne Scouting verdeckt.",
  };
}

export function tipTraegt(z: DisziplinZeile): TipInhalt {
  return {
    titel: `${z.name}: welche Attribute zählen`,
    zeilen: [...z.traegt]
      .sort((a, b) => b.gewicht - a.gewicht)
      .map((x) => ({
        name: (
          <>
            <Ach bereich={x.bereich} />
            {x.name}
          </>
        ),
        wert: `${x.gewicht} %`,
      })),
    fuss: "Die Gewichte stehen fest und gelten für alle Spieler.",
  };
}

export function tipLiga(k: HoverKontext, z: DisziplinZeile): TipInhalt {
  if (k.modell.verdeckt) {
    return { titel: `${z.name}: Einordnung`, zeilen: [{ name: "Eignung", wert: z.wert.text }, { name: "Unter allen Aktiven", wert: z.liga.grob ?? "–" }], fuss: VERDECKT };
  }
  return {
    titel: `${z.name}: Rang`,
    zeilen: [
      { name: "Eignung", wert: z.wert.text },
      { name: `${k.liga}, Mitte`, wert: de(z.ligaMittel) },
      { name: "Vorsprung", wert: vz(z.ligaDelta) },
      { name: `Rang in ${k.liga}`, wert: z.liga.eigenRang != null ? `${z.liga.eigenRang} von ${z.liga.eigenVon}` : "–" },
      { name: "Rang unter allen Spielern", wert: z.liga.rang != null ? `${z.liga.rang} von ${z.liga.von}` : "–", summe: true },
    ],
    fuss: `${k.liga}, Mitte = Median der besten sechs je Kader.`,
  };
}

export function tipKader(k: HoverKontext, z: DisziplinZeile): TipInhalt {
  const liste: KaderEintrag[] | null = k.modell.kaderListe?.(z.id) ?? null;
  if (!liste) return { titel: `${z.name}: Rangliste im Kader`, fuss: k.modell.verdeckt ? VERDECKT : "Kein Kader." };
  const plaetze = z.plaetze ?? 0;
  const ich = liste.find((e) => e.ich);
  const bis = Math.max(plaetze + 1, ich?.platz ?? 0);
  const fuss =
    z.kader.rang == null
      ? `${plaetze} Plätze je Team.`
      : z.kader.stamm
        ? z.kader.rang === 1
          ? `${plaetze} Plätze je Team. ${k.name} ist die Nummer 1.`
          : `${plaetze} Plätze je Team. ${k.name} gehört zu den Besten des Kaders.`
        : `${plaetze} Plätze je Team. Bis zum Stammplatz fehlen ${z.kader.rang - plaetze} ${z.kader.rang - plaetze === 1 ? "Platz" : "Plätze"}.`;
  return {
    titel: `${z.name}: Rangliste im Kader`,
    zeilen: liste.slice(0, Math.min(bis, 14)).map((e) => ({ name: e.ich ? <b className="spd-gold">{`${e.platz}. ${e.name}`}</b> : `${e.platz}. ${e.name}`, wert: de(e.wert) })),
    fuss,
  };
}

const terminText = (z: DisziplinZeile, t: DisziplinZeile["saison"]["termine"][number]): HoverZeile => {
  if (t.status === "gespielt") return { name: `Spieltag ${t.spieltag}: Platz ${t.platz ?? "–"}${t.feld ? ` von ${t.feld}` : ""}`, wert: `${de(t.pp)} PP` };
  const wort =
    t.status === "verletzt"
      ? [t.kommt ? "fällt verletzt aus" : "verletzt gefehlt", t.diagnose].filter(Boolean).join(": ")
      : t.status === "gesperrt"
        ? t.kommt ? "gesperrt" : "gesperrt gefehlt"
      : t.status === "andere"
        ? `spielte ${t.andere}`
        : t.status === "nicht"
          ? "nicht aufgestellt"
          : t.status === "gesetzt"
            ? "eingeplant"
            : "offen";
  return { name: `Spieltag ${t.spieltag}${t.heute ? " (heute)" : ""}`, wert: wort };
};

export function tipSaison(k: HoverKontext, z: DisziplinZeile): TipInhalt {
  const saison = k.modell.saisonNummer ?? "";
  return {
    titel: `${z.name} in Saison ${saison}`,
    zeilen: z.saison.termine.map((t) => terminText(z, t)),
    fuss: "Je Spieltag höchstens ein Einsatz.",
  };
}

export function tipLaufbahn(k: HoverKontext, z: DisziplinZeile): TipInhalt {
  const l = z.laufbahn;
  return {
    titel: `${z.name}: Laufbahn`,
    zeilen: [
      { name: "Einsätze aller Saisons", wert: l.einsaetze ?? "–" },
      { name: "All-Time Player Points", wert: de(l.pp) },
      { name: "All-Time-Rang", wert: l.ppRang != null ? `#${l.ppRang}` : "–" },
      { name: "Gold", wert: l.gold ?? "–" },
      ...(l.silber != null ? [{ name: "Silber", wert: l.silber }, { name: "Bronze", wert: l.bronze ?? "–" }] : [{ name: "Platz 2 oder 3", wert: l.podium ?? "–" }]),
      { name: "Top 10 (mit Medaillen)", wert: l.top10 ?? "–" },
      { name: "Bester Platz", wert: l.bestRang ?? "–" },
      { name: "Ø Platz", wert: de(l.oePlatz) },
    ],
    fuss:
      l.mitPlatz != null && l.einsaetze != null && l.mitPlatz < l.einsaetze
        ? `Platzangaben aus ${l.mitPlatz} von ${l.einsaetze} Einsätzen (ältere Saisons ohne Plätze).`
        : undefined,
  };
}

export function tipPlaetze(k: HoverKontext, z: DisziplinZeile): TipInhalt {
  if (z.plaetze == null) return null;
  const punkte = k.siegPunkte(z.plaetze, z.id);
  return {
    titel: `${z.name}: ${z.plaetze} Plätze je Team`,
    zeilen: [
      { name: `Starter je Spieltag (${k.teams} Teams)`, wert: z.plaetze * k.teams },
      { name: "Sieg bringt dem Team", wert: `${formatPunkte(punkte)} Punkte` },
    ],
    fuss: z.plaetze >= 5 && punkte > 2 ? "Diese Disziplin zählt mehr und hat eine goldene Platzzahl." : undefined,
  };
}
