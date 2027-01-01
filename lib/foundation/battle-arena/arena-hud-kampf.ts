/**
 * ARENA-HUD, PROFIL „KAMPF“ (13.12., TDM-Benchmark Schritt P3, docs/design/tdm-benchmark-bau-13-12.md; Konzept Abschnitt 3 und 4, Mockup
 * public/mockups/tdm-benchmark-13-12.html Szene 1 und 3). Die Rechnung und die Festlegungen hinter dem Profil, ohne React und ohne DOM.
 *
 * Das Profil sitzt auf dem fertigen HUD „Spielerlebnis“ (ArenaHudErlebnis.tsx) und gilt nur fuer TDM hinter dem Stempel `arenaKern`
 * (lib/resolve/arena-kern.ts). Es aendert nur die ANZEIGE: Rollen-Bodensymbol an der Karte, Zeile mit Ausschaltungen und Gefallenen,
 * Spalte „Rolle“ und Spalte „Support“ im Blatt Leistung, Rollen-Legende. Die Wertung bleibt unberuehrt (Fingerabdruck).
 *
 * ROLLE: kommt als festes Feld je Figur aus P2. Bis dahin liefert die Lesesonde (`window.__arena.hudKampf()`) nur, was der Motor ohnehin weiss
 * (Heiler); fehlt die Rolle, zeigt jedes Bauteil ein NEUTRALES Symbol (Ring, Wort „Rolle offen“), nie ein geratenes. Der Zugriff laeuft ueber
 * `kampfRolleVon()`: dort, und nur dort, wird P2 angeschlossen.
 *
 * SUPPORT: das Konzept (Abschnitt 4) zaehlt Helfen als Teil des Impacts. Gezaehlt wird erst in P6; bis dahin steht die Spalte da und zeigt „–“.
 */

/** Die fuenf Kampfrollen des Konzepts (Abschnitt 3). */
export type KampfRolle = "nahkampf" | "fernkampf" | "magie" | "heiler" | "assassine";

export type KampfRolleInfo = {
  id: KampfRolle;
  /** Wort an der Karte und in der Tabelle. */
  name: string;
  /** Symbolform des Bodensymbols (siehe `KampfRolleSymbol`). */
  symbol: "schwert" | "pfeil" | "stern" | "kreuz" | "dolch";
  /** Farbe des Symbols (Konzept: Schwert rot, Pfeil gruen, Stern violett, Kreuz gold, Dolch weiss). */
  farbe: string;
  /** Platz in der Aufstellung, vorn zuerst (fuer die Sortierung). */
  reihenfolge: number;
  /** Eine Zeile Legende: wo sie steht und was sie tut. */
  legende: string;
};

export const KAMPF_ROLLEN: Readonly<Record<KampfRolle, KampfRolleInfo>> = {
  nahkampf: { id: "nahkampf", name: "Nahkampf", symbol: "schwert", farbe: "#ff6a63", reihenfolge: 0, legende: "vorn · rempelt, blockt, hält die Linie" },
  fernkampf: { id: "fernkampf", name: "Fernkampf", symbol: "pfeil", farbe: "#62d394", reihenfolge: 1, legende: "zweite Reihe · hinter Deckung, Schuss mit Spur" },
  magie: { id: "magie", name: "Magie", symbol: "stern", farbe: "#b48cff", reihenfolge: 2, legende: "zweite Reihe · Zauberkreis kündigt sich am Boden an" },
  heiler: { id: "heiler", name: "Heiler", symbol: "kreuz", farbe: "#f0c35a", reihenfolge: 3, legende: "hinter der Front · heilt und greift auch an" },
  assassine: { id: "assassine", name: "Assassine", symbol: "dolch", farbe: "#eef2f8", reihenfolge: 4, legende: "außen herum · sticht von hinten, flieht" },
};

export const KAMPF_ROLLEN_REIHE: readonly KampfRolleInfo[] = Object.values(KAMPF_ROLLEN).sort((a, b) => a.reihenfolge - b.reihenfolge);

/** Das neutrale Symbol, solange eine Figur keine Rolle hat (P2 noch nicht angeschlossen oder Figur ohne Eintrag). */
export const KAMPF_ROLLE_NEUTRAL = { name: "Rolle offen", farbe: "#66738a", legende: "Rolle noch nicht festgelegt" } as const;

/**
 * DER EINE ZUGRIFF auf die Rolle einer Figur. `roh` ist, was die Lesesonde je Figur meldet (`rolle`): eine der fuenf Kennungen oder nichts.
 * Alles andere (unbekanntes Wort, leer) gilt als „keine Rolle“ und zeigt das neutrale Symbol.
 */
export function kampfRolleVon(roh: string | null | undefined): KampfRolleInfo | null {
  if (typeof roh !== "string") return null;
  return KAMPF_ROLLEN[roh.trim().toLowerCase() as KampfRolle] ?? null;
}

/** Sortierwert fuer die Spalte „Rolle“: Nahkampf vorn zuerst, ohne Rolle ganz hinten. */
export function kampfRolleSortWert(roh: string | null | undefined): number {
  return kampfRolleVon(roh)?.reihenfolge ?? 99;
}

/**
 * Gilt das Profil? Nur TDM und nur mit aktivem Stempel (`arenaKernAktivFuer`). Bei Stempel „alt“ sieht TDM aus wie vor P3.
 * `kernAktiv` kommt vom Aufrufer (EINE Abfrage im Host), damit diese Datei keine Prozessvariable liest.
 */
export function kampfProfilGilt(disziplinId: string, kernAktiv: boolean): boolean {
  return disziplinId === "tdm" && kernAktiv;
}

/** Ein Kaempfer, wie ihn `window.__arena.hudKampf()` liefert (Lesesonde, Motor-Modul 82-02, reine Anzeige). */
/** Ein Zustand, der gerade an der Figur wirkt (Meldestelle des Motors, Modul 82-14). Reine Anzeige. */
export type HudKampfZustand = {
  /** Kennung, zugleich Bildname unter `/ui/zustand/<art>.svg`. */
  art: string;
  name: string;
  farbe: string;
  /** Ein Satz, was er bewirkt. */
  text: string;
  /** Restzeit 1..0; `null` = ohne festes Ende (der Rand bleibt voll). */
  anteil: number | null;
  restSek: number | null;
};

/** Höchstens so viele Icons stehen nebeneinander, der Rest als „+1“. Der Motor liefert sie schon nach Vorrang sortiert. */
export const KAMPF_ZUSTAND_MAX = 3;

export function kampfZustandTitel(z: Pick<HudKampfZustand, "name" | "text" | "restSek">): string {
  return `${z.name}: ${z.text}${z.restSek == null ? "" : ` (noch ${z.restSek} s)`}`;
}

export type HudKampfSpieler = {
  n: string;
  seite: number;
  /** Rolle (P2), sonst `null`. */
  rolle: string | null;
  /** Kampfstil (Persönlichkeit aus Klasse, Rasse und Eigenschaften): bollwerk, draufgaenger, duellant, schleicher, beschuetzer, opportunist; `null`/fehlt ohne Angabe. Nur Anzeige. */
  pers?: string | null;
  /** Name des Slots („Vanguard“, „Hold Line“ ...), `null` wenn unbekannt. */
  slot: string | null;
  /** Ausschaltungen auf dem gezeigten Stand. */
  ko: number;
  /** Wie oft er gefallen ist. */
  gefallen: number;
  /** Liegt gerade am Boden. */
  raus: boolean;
  /** Anteil Leben 0..1 auf dem gezeigten Stand; `null` ohne Angabe. */
  leben: number | null;
  /** Support (Teil des Impacts aus Helfen). Gezaehlt wird erst in P6: bis dahin `null`. */
  support: number | null;
  /** Puste 0..100 auf dem gezeigten Stand (K3, nur mit Stempel kampfLeicht); `null`/fehlt ohne Puste-Regel. Unter 30 ist die Figur ausser Atem. */
  puste?: number | null;
  /** Kann im Kampf heilen (Tag Cleric, Healer, Shaman oder Druid). Mischrolle: Kampfart nach Bild, Heilung nach Tag. Anzeige folgt spaeter. */
  heilt?: boolean;
  /** Format Respawn (P7): Sekunden bis zur Rueckkehr am eigenen Tor; `null`/fehlt, wenn die Figur nicht wartet. */
  wartet?: number | null;
  /** Format Respawn (P7): die Figur ist gerade zurueckgekehrt und geschuetzt (1,5 s). */
  schutz?: boolean;
  /** Zustände, die gerade wirken (Icons im Charakterfeld), nach Vorrang; `[]`/fehlt ohne Zustand. */
  zustaende?: HudKampfZustand[];
};

/** Phase des Formats Respawn: laeuft, letzte 30 Sekunden (keine Rueckkehr, Tore zu), Verlaengerung (naechste Ausschaltung entscheidet), vorbei. */
export type HudKampfPhase = "laeuft" | "schluss" | "verlaengerung" | "vorbei";

/** Format-Teil der Lesesonde (P7): nur im Format Respawn, sonst `null`. */
export type HudKampfFormat = { id: "respawn"; restSek: number; phase: HudKampfPhase; tore: "offen" | "zu"; /** Gespielte Zeit des ganzen Spiels in Sekunden (Endstand-Tafel), mit Verlaengerung. */ gespieltSek?: number };

export type HudKampfStand = { spieler: HudKampfSpieler[]; format?: HudKampfFormat | null };

/** Banner unter dem Scorebug (Mockup Szene 6): nur in den letzten 30 Sekunden und in der Verlaengerung; sonst `null`. */
export function kampfFormatBanner(format: HudKampfFormat | null | undefined): { titel: string; unter: string } | null {
  if (!format || format.id !== "respawn") return null;
  if (format.phase === "schluss") return { titel: "Letzte 30 Sekunden", unter: "keine Rückkehr mehr · die Tore sind zu" };
  if (format.phase === "verlaengerung") return { titel: "Verlängerung", unter: "die nächste Ausschaltung entscheidet" };
  return null;
}

/** Zeile auf der Karte einer wartenden Figur: „Rückkehr in 3 s“. */
export function kampfWartetText(sekunden: number): string {
  return `Rückkehr in ${Math.max(0, Math.ceil(sekunden))} s`;
}

/** Zeile unter dem Namen der Karte: „2 Aussch. · 0× gefallen“. Vor dem ersten Takt: der Slot und die Eignung. */
export function kampfKartenZeile(s: Pick<HudKampfSpieler, "ko" | "gefallen">): string {
  return `${s.ko} Aussch. · ${s.gefallen}× gefallen`;
}

/** Support als Text: Zahl mit Komma und einer Stelle, ohne Zaehlung der Strich. */
export function kampfSupportText(support: number | null | undefined): string {
  if (support == null || !Number.isFinite(support)) return "–";
  return (Math.round(support * 10) / 10).toFixed(1).replace(".", ",");
}

/** Puste-Schwellen wie im Motor (`KZW_PUSTE`): unter 30 ausser Atem, ab 50 wieder bei Atem. Nur zur Anzeige. */
export const KAMPF_PUSTE_SCHWELLE = { leer: 30, zurueck: 50 } as const;

/** Farbe des Lebensbalkens: ueber der Haelfte gruen, ueber einem Viertel gelb, darunter rot. */
export function kampfLebenStufe(leben: number): "gut" | "halb" | "knapp" {
  return leben > 0.5 ? "gut" : leben > 0.25 ? "halb" : "knapp";
}

/** Zustand des Puste-Balkens: `leer` (ausser Atem, Wucht und Tempo je -25 %), `knapp` (unter 50), `voll`; `null` ohne Wert. */
export function kampfPusteStufe(puste: number | null | undefined): "leer" | "knapp" | "voll" | null {
  if (puste == null || !Number.isFinite(puste)) return null;
  if (puste < KAMPF_PUSTE_SCHWELLE.leer) return "leer";
  return puste < KAMPF_PUSTE_SCHWELLE.zurueck ? "knapp" : "voll";
}

/** Lage der Figur in einem Wort für die Hover-Karte: wartet am Tor, geschützt, am Boden oder im Kampf. */
export function kampfLageText(k: Pick<HudKampfSpieler, "wartet" | "schutz" | "raus">): string {
  if (k.wartet != null) return kampfWartetText(k.wartet);
  if (k.schutz) return "Geschützt (1,5 s nach der Rückkehr)";
  if (k.raus) return "Am Boden";
  return "Im Kampf";
}

/** Puste als Satz für die Hover-Karte; `null` ohne Puste-Regel. Wirkung wie im Motor: unter 30 sind Schläge und Lauftempo je 25 % schwächer. */
export function kampfPusteText(puste: number | null | undefined): string | null {
  const stufe = kampfPusteStufe(puste);
  if (stufe == null || puste == null) return null;
  const zahl = `${Math.round(puste)} von 100`;
  if (stufe === "leer") return `${zahl} · außer Atem: Schläge und Lauftempo je 25 % schwächer`;
  if (stufe === "knapp") return `${zahl} · knapp: unter 30 ist er außer Atem`;
  return `${zahl} · bei Atem`;
}

/** Kampfstil für die Hover-Karte: ein Wort plus eine Zeile, was er antreibt (Zielwahl und Rückzug; Zahlen wie im Motor: PERSZIEL, `KZW_PUSTE.rueckAb`). Dieselben Wörter wie die Plaketten an der Figur. */
export const KAMPF_STILE: Readonly<Record<string, { name: string; zeile: string }>> = {
  draufgaenger: { name: "Draufgänger", zeile: "Stürzt sich auf die Spitze, zieht sich fast nie zurück." },
  duellant: { name: "Duellant", zeile: "Fordert die größte Bedrohung heraus, weicht spät zurück." },
  bollwerk: { name: "Bollwerk", zeile: "Hält die Linie, geht auf den Nächsten, gibt spät Boden auf." },
  beschuetzer: { name: "Beschützer", zeile: "Räumt weg, wer seinen Leuten nahe kommt, holt früh Hilfe." },
  opportunist: { name: "Opportunist", zeile: "Fällt über den Angeschlagensten her, flieht früh." },
  schleicher: { name: "Schleicher", zeile: "Schleicht zur hinteren Reihe, taucht früh ab." },
};

/** Der eine Zugriff auf den Kampfstil; unbekannt oder leer gibt `null` (die Karte zeigt dann nichts, nie einen geratenen Stil). */
export function kampfStilVon(roh: string | null | undefined): { id: string; name: string; zeile: string } | null {
  if (typeof roh !== "string") return null;
  const id = roh.trim().toLowerCase();
  const s = KAMPF_STILE[id];
  return s ? { id, ...s } : null;
}

export type KampfHoverZeile = { label: string; wert: string; ton?: "plus" | "minus" | "stumm" };

/** Eingabe der Hover-Karte einer Spielerkarte im Kampf. Die Texte für Eignung und Erwartung kommen fertig (Scouting-Nebel schon angewendet), hier wird nichts gerechnet. */
export type KampfHoverEingabe = {
  k: HudKampfSpieler;
  /** Eignung der Disziplin als Text (exakt oder Spanne), `null` ohne Angabe. */
  eignung: string | null;
  /** Erwarteter Impact als Text (exakt oder Spanne) und woraus er entsteht. */
  erwartung: string;
  erwartungHinweis: string | null;
  /** Impact jetzt als Text. */
  impact: string;
  /** Ob der Wert schon als PP gebucht ist. */
  gebucht: boolean;
};

/** Zeilen der Hover-Karte: Slot, Eignung, Impact gegen Erwartung, Ausschaltungen, Support, Lage. Die Puste steht extra (Balken). */
export function kampfHoverZeilen(e: KampfHoverEingabe): KampfHoverZeile[] {
  const { k } = e;
  const zeilen: KampfHoverZeile[] = [
    { label: "Slot", wert: k.slot ?? "–" },
    { label: "Eignung", wert: e.eignung ?? "?" },
    { label: e.gebucht ? "PP" : "Impact jetzt", wert: e.impact },
    { label: "Erwartet", wert: e.erwartungHinweis ? `${e.erwartung} · ${e.erwartungHinweis}` : e.erwartung, ton: "stumm" },
    { label: "Ausschaltungen", wert: String(k.ko), ton: k.ko > 0 ? "plus" : undefined },
    { label: "Gefallen", wert: `${k.gefallen}×`, ton: k.gefallen > 0 ? "minus" : undefined },
    { label: "Support", wert: kampfSupportText(k.support), ton: k.support == null ? "stumm" : undefined },
    { label: "Lage", wert: kampfLageText(k) },
  ];
  for (const z of k.zustaende ?? []) zeilen.push({ label: z.name, wert: z.text, ton: "stumm" });
  return zeilen;
}
