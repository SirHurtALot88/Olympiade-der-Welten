"use client";

import { WertBalken, WertKaestchen } from "@/components/foundation/broadcast/WertKaestchen";
import { stufe7GrenzenAusFeld } from "@/lib/foundation/stufen-farbe";
import { grobBereich, type DisziplinRang } from "@/lib/foundation/spielerprofil-modell";
import { spanneMitte, type Spanne } from "@/lib/scouting/scout-spanne";
import { bereichFarbTip } from "@/lib/foundation/bereich-relativ";
import type { SpielerprofilModell } from "./use-spielerprofil-modell";
import { nebelKorb } from "@/lib/foundation/nebel-korb";

/**
 * Stufenfarben im Spielerprofil (Farbkonzept, Schritt 4, 19.12.): alle Zahlen mit Wertung laufen ueber `WertKaestchen` und `WertBalken`.
 * - Disziplinwerte und OVR: Skala „Liga“ (beste sechs je Kader der Liga, `modell.liga`), Schild an der Tafel.
 * - Attribute: feste Skala 0 bis 100.
 * - Raenge: „weniger ist besser“ gegen die Plaetze 1 bis N.
 * Nebel: gestrichelter Rahmen, es zaehlt die Untergrenze des Bereichs; der Hover nennt nie einen Platz (vorgerechnete Grenzen).
 */

const zahlText = (wert: number, stellen: number) => wert.toLocaleString("de-DE", { minimumFractionDigits: stellen, maximumFractionDigits: stellen });

export const ligaName = (modell: Pick<SpielerprofilModell, "liga">) => modell.liga?.name ?? "Liga";

/** „48–68“ oder, wenn nichts mehr offen ist, „58“. */
export const spanneText = (spanne: Spanne) => (spanne.von === spanne.bis ? String(spanne.von) : `${spanne.von}–${spanne.bis}`);

/** Ab dieser Breite steht die Spanne blass: man weiß noch wenig. */
export const SPANNE_BLASS_AB = 12;

export const spanneUnsicher = (spanne: Spanne) => spanne.bis - spanne.von >= SPANNE_BLASS_AB;

/** Disziplintext im Profil: Spanne (Scouting-Spannen), grober Bereich (Nebel) oder die Zahl. */
export function disziplinText(modell: Pick<SpielerprofilModell, "nebel" | "nebelBreite" | "spannen">, disziplinId: string, wert: number | null | undefined, stellen = 0): string {
  const spanne = modell.spannen?.disziplinen[disziplinId];
  if (spanne) return spanneText(spanne);
  if (modell.nebel) return grobBereich(wert, modell.nebelBreite) ?? "?";
  return wert != null && Number.isFinite(wert) ? zahlText(wert, stellen) : "—";
}

/**
 * Kästchen für eine Spanne: die Mitte gibt die Farbe (Chris 22.12.: 30–60 wie eine 45), der Text die Spanne. Eine weite Spanne
 * steht blass, eine enge klar, eine geschlossene als Zahl im normalen Kästchen.
 */
export function SpanneKaestchen({
  spanne,
  skala,
  feld,
  feldName,
  gross,
  className,
  tip,
}: {
  spanne: Spanne;
  skala: "liga" | "absolut" | "fest";
  feld: readonly number[] | undefined;
  feldName: string;
  gross?: boolean;
  className?: string;
  tip?: string;
}) {
  if (spanne.von === spanne.bis) {
    return <WertKaestchen wert={spanne.von} skala={skala} feld={feld} feldName={feldName} gross={gross} className={className} tip={tip} text={spanneText(spanne)} />;
  }
  return (
    <WertKaestchen
      wert={spanneMitte(spanne)}
      skala={skala}
      grenzen={feld ? stufe7GrenzenAusFeld(feld) : null}
      feldName={feldName}
      nebel
      gross={gross}
      className={[className, spanneUnsicher(spanne) ? "spr-spanne-blass" : ""].filter(Boolean).join(" ")}
      tip={tip}
      text={spanneText(spanne)}
    />
  );
}

/** Maßstab eines relativ gezeigten Bereichswerts: die Liga (Chris, 25.12.); ohne Liga-Feld die feste Skala. */
export function bereichMassstab(modell: Partial<Pick<SpielerprofilModell, "liga" | "bereichFelder">>, achse: "pow" | "spe" | "men" | "soc") {
  const feld = modell.bereichFelder?.[achse];
  if (!feld?.length) return { skala: "fest" as const, feld: undefined, feldName: "Fest 0 bis 100", tip: undefined };
  const name = modell.liga?.name && modell.liga.name !== "Liga" ? modell.liga.name : undefined;
  return { skala: "liga" as const, feld, feldName: name ?? "deiner Liga", tip: bereichFarbTip(name) };
}

/**
 * Kopfwert einer Achse POW/SPE/MEN/SOC im Nebel: die Spanne, sonst „?“. `basis` sagt, welche Zahl der Kasten bei vollem Wissen zeigt:
 * den Schnitt der Disziplinen oder den der drei Attribute. Die Spanne muss um genau diese Zahl liegen.
 * `relativ`: zeigt der Kasten bei vollem Wissen die Zahl auf der Stärke-Skala, streckt dieselbe Funktion auch die Spanne (rangtreu).
 */
export function AchsenSpanne({ modell, achse, basis = "disziplinen", relativ }: { modell: Pick<SpielerprofilModell, "spannen"> & Partial<Pick<SpielerprofilModell, "liga" | "bereichFelder">>; achse: "pow" | "spe" | "men" | "soc"; basis?: "disziplinen" | "attribute"; relativ?: (roh: number) => number }) {
  const roh = (basis === "attribute" ? modell.spannen?.attributAchsen : modell.spannen?.achsen)?.[achse];
  const spanne = roh && relativ ? { ...roh, von: Math.round(relativ(roh.von)), bis: Math.round(relativ(roh.bis)) } : roh;
  if (!spanne) return <b className="spr-t is-stumm">?</b>;
  if (relativ) return <SpanneKaestchen spanne={spanne} {...bereichMassstab(modell, achse)} />;
  return <SpanneKaestchen spanne={spanne} skala="fest" feld={undefined} feldName="Fest 0 bis 100" />;
}

/** Disziplinwert als Kaestchen (Skala Liga). Im Nebel Bereich statt Zahl. */
export function DisziplinWert({
  wert,
  disziplinId,
  modell,
  gross = false,
  className,
}: {
  wert: number | null | undefined;
  disziplinId: string;
  modell: Pick<SpielerprofilModell, "liga" | "nebel" | "nebelBreite" | "spannen">;
  gross?: boolean;
  className?: string;
}) {
  const feld = modell.liga?.disziplinen.get(disziplinId);
  const feldName = ligaName(modell);
  const spanne = modell.spannen?.disziplinen[disziplinId];
  if (spanne) return <SpanneKaestchen spanne={spanne} skala="liga" feld={feld} feldName={feldName} gross={gross} className={className} />;
  if (modell.nebel) {
    const breite = modell.nebelBreite;
    const unten = wert != null && Number.isFinite(wert) && breite > 0 ? nebelKorb(wert, breite).von : null;
    return (
      <WertKaestchen
        wert={unten}
        skala="liga"
        grenzen={feld ? stufe7GrenzenAusFeld(feld) : null}
        feldName={feldName}
        nebel
        gross={gross}
        className={className}
        text={grobBereich(wert, breite) ?? "?"}
      />
    );
  }
  return <WertKaestchen wert={wert} skala="liga" feld={feld} feldName={feldName} gross={gross} className={className} text={wert != null ? Math.round(wert).toLocaleString("de-DE") : "—"} />;
}

/** Gesamtwert (OVR) als Kaestchen (Skala Liga). Im Nebel Bereich statt Zahl. */
export function OvrWert({
  wert,
  modell,
  stellen = 0,
  gross = false,
  className,
}: {
  wert: number | null | undefined;
  modell: Pick<SpielerprofilModell, "liga" | "nebel" | "nebelBreite">;
  stellen?: number;
  gross?: boolean;
  className?: string;
}) {
  const feld = modell.liga?.ovr;
  const feldName = ligaName(modell);
  if (modell.nebel) {
    const breite = modell.nebelBreite;
    const unten = wert != null && Number.isFinite(wert) && breite > 0 ? nebelKorb(wert, breite).von : null;
    return (
      <WertKaestchen
        wert={unten}
        skala="liga"
        grenzen={feld ? stufe7GrenzenAusFeld(feld) : null}
        feldName={feldName}
        nebel
        gross={gross}
        className={className}
        text={grobBereich(wert, breite) ?? "?"}
      />
    );
  }
  return <WertKaestchen wert={wert} skala="liga" feld={feld} feldName={feldName} gross={gross} className={className} text={wert != null ? zahlText(wert, stellen) : "—"} />;
}

/** Attribut (0 bis 100) als Kaestchen mit fester Skala. `unten` ist im Nebel die Untergrenze des Bereichs, `text` der Bereich. */
export function AttributWert({
  wert,
  unten,
  text,
  className,
}: {
  wert: number | null | undefined;
  unten?: number | null;
  text?: string;
  className?: string;
}) {
  if (wert == null) {
    return <WertKaestchen wert={unten ?? null} skala="fest" nebel={unten != null} className={className} text={text ?? "?"} />;
  }
  return <WertKaestchen wert={wert} skala="fest" className={className} text={Math.round(wert).toLocaleString("de-DE")} />;
}

/** Farbwert eines verdeckten Attributs: bei Scouting-Spannen die Mitte, sonst die Untergrenze des Nebel-Bereichs. */
export function attributFarbWert(zeile: { spannenMitte?: number | null; rangeLabel?: string | null } | null | undefined): number | null {
  return zeile?.spannenMitte ?? untergrenzeAusBereich(zeile?.rangeLabel);
}

/** Attribut-Balken: Laenge ist der Wert, Fuellfarbe die Stufe auf der festen Skala. Ohne exakten Wert bleibt er leer. */
export function AttributBalken({ wert, className }: { wert: number | null | undefined; className?: string }) {
  return <WertBalken wert={wert} skala="fest" className={className} />;
}

/** Untergrenze aus einem Bereichstext wie „40–49“ (Nebel), sonst `null`. */
export function untergrenzeAusBereich(text: string | null | undefined): number | null {
  const treffer = text?.match(/^\s*(\d+)/);
  return treffer ? Number(treffer[1]) : null;
}

/**
 * Platz im Kader oder in der Liga als Kaestchen. Platz im Kader und bei dir: „weniger ist besser“ gegen die Plaetze 1 bis `von`.
 * Liga-Platz und „Alle“: derselbe Platz kann nicht anders heissen als der Wert daneben, darum traegt er die Stufe des Disziplinwerts
 * (`stufeVon`: Wert und Liga-Feld); der Hover nennt den Platz unter allen Spielern der Liga.
 */
export function RangKaestchen({
  rang,
  von,
  text,
  feldName,
  stufeVon,
  className,
}: {
  rang: number | null | undefined;
  von: number | null | undefined;
  text?: string;
  feldName: string;
  stufeVon?: { wert: number | null | undefined; feld: readonly number[] | undefined };
  className?: string;
}) {
  const anzeige = text ?? (rang != null ? `#${rang}` : "—");
  if (stufeVon) {
    const hinweis = rang != null && von ? `Platz ${rang} von ${von} in ${feldName}` : undefined;
    return (
      <WertKaestchen
        wert={stufeVon.wert}
        skala="liga"
        grenzen={stufeVon.feld ? stufe7GrenzenAusFeld(stufeVon.feld) : null}
        feldName={feldName}
        tip={hinweis}
        className={className}
        text={anzeige}
      />
    );
  }
  const feld = von != null && von > 0 ? Array.from({ length: von }, (_, i) => i + 1) : undefined;
  return <WertKaestchen wert={rang} skala="liga" feld={feld} wenigerIstBesser feldName={feldName} className={className} text={anzeige} />;
}

/** Zahl und Vergleichsgroesse fuer die vier Rangzeilen der Experten-Karten (`baueRangZeilen`): Wort → Platz, Feldgroesse, Name des Felds. */
export function rangFeld(wort: string, rang: DisziplinRang | undefined, modell: Pick<SpielerprofilModell, "liga">): { rang: number | null; von: number | null; feldName: string } {
  if (!rang) return { rang: null, von: null, feldName: wort };
  switch (wort) {
    case "im Kader":
      return { rang: rang.kaderRang, von: rang.kaderVon, feldName: "Kader" };
    case "bei dir":
      return { rang: rang.beiDirRang, von: rang.beiDirVon, feldName: "deinem Kader" };
    case "Alle":
      return { rang: rang.freiAktivRang, von: rang.aktivVon + 1, feldName: "allen Aktiven" };
    default:
      return { rang: rang.ligaRang, von: rang.ligaVon, feldName: ligaName(modell) };
  }
}
