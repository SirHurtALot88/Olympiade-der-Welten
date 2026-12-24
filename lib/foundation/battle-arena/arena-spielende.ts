/**
 * SPIELENDE DER ARENA (13.12., Mockup public/mockups/arena-spielende-modern-07-12.html, Erklaerung docs/design/arena-spielende-modern-07-12.md):
 * die reinen Hilfsfunktionen hinter den Glas-Tafeln ueber der stehenden Arena. Kein React, keine Wertung, nichts am Motor:
 * alles hier liest nur, was das HUD ohnehin schon hat (Seitenstand, Plaetze, Impact, Protokollzeilen) und macht Text daraus.
 *
 *  - Urteil: Sieg / Niederlage / Unentschieden bzw. „Platz n von 4“ aus Sicht des GESTEUERTEN Teams (nie ein festes Team).
 *  - Spieler des Spiels: hoechster Impact.
 *  - Knopf „Weiter“: solo (direkt weiter) oder Mehrspieler („Bereit“, Marken je Mitspieler).
 *  - Spielverlauf: Protokollzeilen des Motors als Eintraege mit Filter Hoehepunkte / Alles / Dein Team.
 */

import { formatPunkte } from "@/lib/standings/punkte-format";

export type SpielendeUrteil = {
  art: "sieg" | "niederlage" | "remis" | "platz" | "endstand";
  /** „Sieg“, „Niederlage“, „Unentschieden“, „Platz 2 von 4“ oder „Endstand“ (das gesteuerte Team ist nicht beteiligt). */
  wort: string;
  /** CSS-Hilfsklasse der Farbe: leer = gut, `un` = neutral, `nd` = schlecht. */
  klasse: "" | "un" | "nd";
  /** Gebuchte Liga-Punkte des gesteuerten Teams in dieser Disziplin; `null`, wenn (noch) nichts gebucht ist. */
  punkte: number | null;
  /** „+2 Punkte“, „+1 Punkt“, „0 Punkte“; `null` ohne Punkte. */
  punkteText: string | null;
};

export function punkteWort(p: number): string {
  return `${p > 0 ? "+" : ""}${formatPunkte(p)} ${p === 1 ? "Punkt" : "Punkte"}`;
}

/**
 * Urteil aus Sicht des gesteuerten Teams. Duell: `zahlen` = Seitenstand [heim, gast] im Mass der Buchung. Vierergruppe: `gruppe` mit
 * den Plaetzen je Team (Rang 1 ist der beste). Ist das gesteuerte Team nicht beteiligt (`ownTeamId` leer oder fremd), steht „Endstand“.
 */
export function spielendeUrteil(input: {
  ownTeamId: string | null | undefined;
  heimTeamId: string;
  gastTeamId: string;
  zahlen: [number, number] | null;
  gruppe: Array<{ teamId: string; platz: number | null }> | null;
  punkteEigen: number | null;
}): SpielendeUrteil {
  const punkte = input.punkteEigen != null && Number.isFinite(input.punkteEigen) ? input.punkteEigen : null;
  const punkteText = punkte != null ? punkteWort(punkte) : null;
  const own = input.ownTeamId ?? null;
  const neutral: SpielendeUrteil = { art: "endstand", wort: "Endstand", klasse: "un", punkte, punkteText };
  if (!own) return neutral;
  if (input.gruppe && input.gruppe.length) {
    const z = input.gruppe.find((t) => t.teamId === own);
    if (!z || z.platz == null) return neutral;
    return { art: "platz", wort: `Platz ${z.platz} von ${input.gruppe.length}`, klasse: z.platz === 1 ? "" : z.platz === 2 ? "un" : "nd", punkte, punkteText };
  }
  const seite = own === input.heimTeamId ? 0 : own === input.gastTeamId ? 1 : null;
  if (seite == null || !input.zahlen) return neutral;
  const [h, g] = input.zahlen;
  const eigen = seite === 0 ? h : g;
  const fremd = seite === 0 ? g : h;
  if (eigen === fremd) return { art: "remis", wort: "Unentschieden", klasse: "un", punkte, punkteText };
  return eigen > fremd
    ? { art: "sieg", wort: "Sieg", klasse: "", punkte, punkteText }
    : { art: "niederlage", wort: "Niederlage", klasse: "nd", punkte, punkteText };
}

/** Spieler des Spiels: hoechster Impact (bei Gleichstand der groessere Abstand zur Erwartung, dann der Name). `null` ohne Spieler. */
export function spielerDesSpiels<T extends { n: string; impact: number; delta: number }>(spieler: readonly T[]): T | null {
  if (!spieler.length) return null;
  return [...spieler].sort((a, b) => b.impact - a.impact || b.delta - a.delta || a.n.localeCompare(b.n, "de"))[0]!;
}

// ---------------------------------------------------------------- Teamplayer ----------------------------------------------------------------

/** Hilfen eines Spielers im Spiel (Zaehler des Motors); Typ s. arena-hud-erlebnis.ts. */
export type TeamHilfeWerte = { gegeben: number; bekommen: number; gezogen: number; geschoben: number; opferSek: number; gespartSek: number };

/**
 * Teamplayer des Spiels: wer die meisten Hilfen gegeben hat (hochgezogen oder angeschoben). Bei Gleichstand der, der mehr Zeit
 * dafuer geopfert hat, dann mehr hochgezogen, dann der Name. `null`, wenn niemand geholfen hat. Reine Anzeige, keine Wertung.
 */
export function teamplayerDesSpiels<T extends { n: string; team?: TeamHilfeWerte | null }>(spieler: readonly T[]): T | null {
  const helfer = spieler.filter((x) => (x.team?.gegeben ?? 0) > 0);
  if (!helfer.length) return null;
  return [...helfer].sort(
    (a, b) =>
      b.team!.gegeben - a.team!.gegeben || b.team!.opferSek - a.team!.opferSek || b.team!.gezogen - a.team!.gezogen || a.n.localeCompare(b.n, "de"),
  )[0]!;
}

function sekText(x: number): string {
  return `${(Math.round(x * 10) / 10).toFixed(1).replace(".", ",")} s`;
}

/** „3 Hilfen · 2× hochgezogen, 1× angeschoben · 1,0 s geopfert“; nur, was zutrifft. */
export function teamHilfeText(t: TeamHilfeWerte): string {
  const teile: string[] = [`${t.gegeben} ${t.gegeben === 1 ? "Hilfe" : "Hilfen"}`];
  const art = [t.gezogen ? `${t.gezogen}× hochgezogen` : "", t.geschoben ? `${t.geschoben}× angeschoben` : ""].filter(Boolean);
  if (art.length) teile.push(art.join(", "));
  if (t.opferSek >= 0.05) teile.push(`${sekText(t.opferSek)} geopfert`);
  return teile.join(" · ");
}

/** „A“, „A und B“, „A, B und C“. */
export function namenListe(namen: readonly string[]): string {
  if (namen.length <= 1) return namen.join("");
  return `${namen.slice(0, -1).join(", ")} und ${namen[namen.length - 1]}`;
}

export type WeiterMitspieler = { id: string; name: string; bereit: boolean; selbst: boolean };
export type WeiterEingabe = {
  label: string;
  gesperrt: boolean;
  mitspieler?: WeiterMitspieler[] | null;
  onBereit?: (() => void) | null;
  /** Nur beim Host und erst nach einer Wartezeit: ohne den Mitspieler weiter, der nicht reagiert. */
  onOhneWarten?: (() => void) | null;
  /** Die gezeigte Disziplin wird noch gebucht: der Knopf wartet, statt schon „Spieltagswertung“ anzubieten. */
  wartet?: boolean;
  /** Die Buchung ist gescheitert: der Hauptknopf bucht selbst noch einmal (`onWeiter`). */
  nochmal?: boolean;
} | null;

/**
 * Nach gescheiterter Buchung heisst der Hauptknopf „Nochmal buchen“ (24.12.): „Weiter“ fuehrte dort ins Leere, die Wertung geht ohne
 * Buchung nicht auf. `null` = der normale Knopf. Nur bei „failed“: bei „unknown“ ist offen, ob gebucht wurde. Nur der Host bucht.
 */
export function nochmalBuchenEingabe(input: {
  commitState: string | null | undefined;
  nurZuschauer: boolean;
  onNochmal: () => void;
}): (NonNullable<WeiterEingabe> & { onWeiter: () => void }) | null {
  if (input.commitState !== "failed") return null;
  return {
    label: "Nochmal buchen",
    nochmal: true,
    gesperrt: input.nurZuschauer,
    onWeiter: () => {
      if (!input.nurZuschauer) input.onNochmal();
    },
  };
}

/** Der Weiter-Knopf oben („Disziplin 2 spielen“) sagt der schon offenen Arena, dass sie zur zweiten Disziplin wechseln soll. */
export const ARENA_ZWEITE_DISZIPLIN_EREIGNIS = "oly:arena-zweite-disziplin";

export type WeiterAnsicht = {
  /** Was der Knopf tut: `weiter` (onWeiter der Seite), `bereit` (Umschalter des Mehrspielers), `wertung` (Zur Seite, Spieltagswertung). */
  aktion: "weiter" | "bereit" | "wertung" | "nochmal";
  text: string;
  unter: string | null;
  gesperrt: boolean;
  /** Mehrspieler: Marken je Mitspieler (Name, Haken wenn bereit) in der Reihenfolge des Raums; leer solo. */
  marken: WeiterMitspieler[];
  /** „Wartet auf Ramona“ bzw. „Alle bereit“; `null` solo. */
  satz: string | null;
  bereitSelbst: boolean;
  /** Beschriftung des zweiten Knopfs „Ohne … weiter“; `null`, solange nicht angeboten. */
  ohneText: string | null;
};

/**
 * Text und Wirkung des einen Hauptknopfs. `weiter` = der Weg zu Disziplin 2 (`spieltag.weiter`), `null` bei der letzten Disziplin
 * des Spieltags (dann „Weiter: Spieltagswertung“). Mit mehr als einem Menschen im Raum heisst der Knopf „Bereit“; geschaltet wird
 * erst, wenn alle bereit sind (das macht der Host, nicht diese Anzeige).
 */
export function weiterAnsicht(weiter: WeiterEingabe): WeiterAnsicht {
  const leer: Pick<WeiterAnsicht, "marken" | "satz" | "bereitSelbst" | "ohneText"> = { marken: [], satz: null, bereitSelbst: false, ohneText: null };
  if (!weiter) {
    return { aktion: "wertung", text: "Weiter: Spieltagswertung", unter: "Punkte und Tabelle des Spieltags", gesperrt: false, ...leer };
  }
  if (weiter.nochmal) {
    return { aktion: "nochmal", text: "Nochmal buchen", unter: "Die Punkte sind noch nicht gebucht", gesperrt: weiter.gesperrt, ...leer };
  }
  if (weiter.wartet) {
    return { aktion: "weiter", text: "Wird gewertet …", unter: `Danach: ${weiter.label}`, gesperrt: true, ...leer };
  }
  const mit = weiter.mitspieler && weiter.mitspieler.length > 1 ? weiter.mitspieler : null;
  if (!mit) {
    return { aktion: "weiter", text: `Weiter: ${weiter.label}`, unter: null, gesperrt: weiter.gesperrt, ...leer };
  }
  const selbst = mit.find((m) => m.selbst) ?? null;
  const bereitSelbst = !!selbst?.bereit;
  const andereOffen = mit.filter((m) => !m.selbst && !m.bereit).map((m) => m.name);
  const satz = andereOffen.length ? `Wartet auf ${namenListe(andereOffen)}` : bereitSelbst ? "Alle bereit" : "Wartet auf dich";
  const text = bereitSelbst ? `Bereit ✓ · ${andereOffen.length ? `wartet auf ${namenListe(andereOffen)}` : "alle bereit"}` : "Bereit";
  return {
    aktion: "bereit",
    text,
    unter: bereitSelbst ? "Erneuter Klick nimmt zurück" : `Danach: ${weiter.label}`,
    gesperrt: weiter.gesperrt || !weiter.onBereit,
    marken: mit,
    satz,
    bereitSelbst,
    ohneText: weiter.onOhneWarten && andereOffen.length ? `Ohne ${namenListe(andereOffen)} weiter` : null,
  };
}

// ---------------------------------------------------------------- Spielverlauf ----------------------------------------------------------------

export type VerlaufEintrag = {
  /** Zeitstempel des Motors („3:12“). */
  zeit: string;
  sekunden: number;
  /** Seite des Motors (0 = Heim, 1 = Gast); `null`, wenn die Zeile keiner Seite gehoert (Vierergruppe, Neutral). */
  seite: 0 | 1 | null;
  text: string;
  /** Die Zeile ist ein Hoehepunkt (Banner des Motors, `big`). */
  hoch: boolean;
};

/** Eine Protokollzeile des Motors (`#protokoll > div > span.tk + span.h|a[.big]`) als Eintrag; `null` bei leerem Text. */
export function parseProtokollZeile(zeit: string, klasse: string, text: string, vierergruppe = false): VerlaufEintrag | null {
  const t = text.replace(/\s+/g, " ").trim();
  if (!t) return null;
  const m = /^(\d+):(\d{1,2})$/.exec(zeit.trim());
  const sekunden = m ? Number(m[1]) * 60 + Number(m[2]) : 0;
  const klassen = klasse.split(/\s+/);
  const seite: 0 | 1 | null = vierergruppe ? null : klassen.includes("h") ? 0 : klassen.includes("a") ? 1 : null;
  return { zeit: zeit.trim() || "0:00", sekunden, seite, text: t, hoch: klassen.includes("big") };
}

export type VerlaufFilter = "hoch" | "alles" | "ich";

export function filtereVerlauf(eintraege: readonly VerlaufEintrag[], filter: VerlaufFilter, eigeneSeite: 0 | 1 | null): VerlaufEintrag[] {
  if (filter === "alles") return [...eintraege];
  if (filter === "ich") return eintraege.filter((e) => e.hoch && eigeneSeite != null && e.seite === eigeneSeite);
  return eintraege.filter((e) => e.hoch);
}

/** Zeit der Szene des Spiels: der Protokolleintrag, dessen Text den Satz der Szene enthaelt (letzter Treffer); `null`, wenn keiner passt. */
export function zeitDerSzene(eintraege: readonly VerlaufEintrag[], szeneText: string): string | null {
  const roh = szeneText.replace(/\s+/g, " ").trim();
  if (!roh) return null;
  const kandidaten = [roh, roh.includes(" — ") ? roh.slice(roh.lastIndexOf(" — ") + 3) : ""].filter(Boolean);
  for (const k of kandidaten) {
    for (let i = eintraege.length - 1; i >= 0; i--) if (eintraege[i]!.text.includes(k)) return eintraege[i]!.zeit;
  }
  return null;
}
