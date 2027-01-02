/**
 * ZURUF-BILANZ (02.01., docs/regeln/eingriffe-zurufe.md): reine Formatlogik der Tafel "Deine Zurufe". Die Zahlen kommen vom Motor
 * (`window.__arena.zurufBilanz(seite)`: derselbe Lauf einmal mit und einmal ohne genau diesen Ruf), hier wird nichts gerechnet oder geschaetzt.
 * Vorzeichen des Motors: zeitS negativ = schneller; plaetze positiv = gewonnen; pusteProzent positiv = gespart (in % des Tanks).
 */
/** `hindert`: hat gehoert, kann aber gerade nicht (zu weit weg, zu leer); der Grund steht in `warum`. */
export type ZurufHoerer = { n: string; hoert: boolean; warum?: string; hindert?: boolean };

/** "1" macht mit, "0" hoert nicht, "h" wuerde, kann aber nicht. Trainerbank und Endbildschirm lesen dieselbe Funktion. */
export function hoererArt(h: ZurufHoerer): { art: "1" | "0" | "h"; zeichen: string; grund: string | null } {
  if (!h.hoert) return { art: "0", zeichen: "✕", grund: h.warum ?? null };
  return h.hindert ? { art: "h", zeichen: "–", grund: h.warum ?? null } : { art: "1", zeichen: "✓", grund: null };
}

export type ZurufBilanzRuf = {
  abschnitt?: string;
  t?: string;
  art?: string;
  befehl?: string;
  wort?: string;
  n?: string | null;
  wer?: "manager" | "cotrainer";
  hoerer?: ZurufHoerer[];
  wirkt?: boolean;
  betroffen?: { n?: string; zeitS?: number | null; plaetze?: number; pusteProzent?: number; schattenS?: number } | null;
  team?: { zeitS?: number; ergebnisVorher?: string | null; ergebnisNachher?: string | null } | null;
};

export type ZurufBilanzStand =
  | { stand: "rechnet"; fertig: number; von: number }
  | { stand: "da"; rufe: ZurufBilanzRuf[]; team?: unknown };

export type Ton = "gut" | "schlecht" | "grau";
export type Marke = { art: "puste" | "zeit" | "plaetze" | "schatten" | "nichts"; text: string; ton: Ton };

const zahl = (x: number, stellen: number) => Math.abs(x).toLocaleString("de-DE", { minimumFractionDigits: stellen, maximumFractionDigits: stellen });
const ist = (x: number | null | undefined): x is number => typeof x === "number" && Number.isFinite(x);

/** "6,2 s schneller" / "4,1 s langsamer"; `null`, wenn sich (gerundet) nichts geaendert hat. */
export function zeitMarke(s: number | null | undefined): Marke | null {
  if (!ist(s) || Math.abs(s) < 0.05) return null;
  return { art: "zeit", text: `${zahl(s, 1)} s ${s < 0 ? "schneller" : "langsamer"}`, ton: s < 0 ? "gut" : "schlecht" };
}

export function plaetzeMarke(p: number | null | undefined): Marke | null {
  if (!ist(p) || Math.round(p) === 0) return null;
  const n = Math.round(p);
  return { art: "plaetze", text: `${Math.abs(n)} ${Math.abs(n) === 1 ? "Platz" : "Plätze"} ${n > 0 ? "gewonnen" : "verloren"}`, ton: n > 0 ? "gut" : "schlecht" };
}

export function pusteMarke(prozent: number | null | undefined): Marke | null {
  if (!ist(prozent) || Math.round(prozent) === 0) return null;
  const n = Math.round(prozent);
  return n > 0 ? { art: "puste", text: `+${n} % Puste gespart`, ton: "gut" } : { art: "puste", text: `${-n} % mehr Puste verbraucht`, ton: "schlecht" };
}

export function schattenMarke(s: number | null | undefined): Marke | null {
  if (!ist(s) || Math.round(s) === 0) return null;
  const n = Math.round(s);
  return { art: "schatten", text: `${Math.abs(n)} s ${n > 0 ? "länger" : "kürzer"} im Windschatten`, ton: n > 0 ? "gut" : "schlecht" };
}

/** Hat keiner der Angesprochenen gehoert? Haltungen haben keine Hoerer und gelten nie als ueberhoert. */
export function nichtGehoert(ruf: ZurufBilanzRuf): boolean {
  const h = ruf.hoerer ?? [];
  return h.length > 0 && h.every((x) => !x.hoert);
}

/** Die Wirkung eines Rufs als Marken; immer mindestens eine ("nicht gehört" bzw. "keine Wirkung"). */
export function wirkungsMarken(ruf: ZurufBilanzRuf): Marke[] {
  if (nichtGehoert(ruf)) return [{ art: "nichts", text: "nicht gehört", ton: "grau" }];
  const b = ruf.betroffen;
  const marken = [pusteMarke(b?.pusteProzent), zeitMarke(b?.zeitS), plaetzeMarke(b?.plaetze), schattenMarke(b?.schattenS)].filter((m): m is Marke => m != null);
  // Ohne betroffenen Fahrer (Haltung) zaehlt die Teamzeit als Wirkung; die steht in der Teamzeile.
  if (marken.length) return marken;
  return teamMarken(ruf).length ? [] : [{ art: "nichts", text: "keine Wirkung", ton: "grau" }];
}

/** Gruen bzw. rot nur, wenn der Ruf den Ausgang gedreht hat (der Motor schreibt "Sieg um 3,4 s", "Niederlage um …", "Remis"). */
function ergebnisTon(ohne: string, mit: string): Ton {
  const rang = (s: string) => (s.startsWith("Sieg") ? 2 : s.startsWith("Niederlage") ? 0 : 1);
  return rang(mit) > rang(ohne) ? "gut" : rang(mit) < rang(ohne) ? "schlecht" : "grau";
}

/** Teamzeile: nur wenn sich Team-Zeit oder Ergebnis geaendert hat. "ergebnisVorher" = ohne den Ruf, "ergebnisNachher" = mit ihm. */
export function teamMarken(ruf: ZurufBilanzRuf): Array<{ text: string; ton: Ton }> {
  const t = ruf.team;
  if (!t) return [];
  const teile: Array<{ text: string; ton: Ton }> = [];
  const zeit = zeitMarke(t.zeitS);
  if (zeit) teile.push({ text: `Team ${zeit.text}`, ton: zeit.ton });
  if (t.ergebnisVorher && t.ergebnisNachher && t.ergebnisVorher !== t.ergebnisNachher)
    teile.push({ text: `Ergebnis ${t.ergebnisNachher} (ohne Zuruf ${t.ergebnisVorher})`, ton: ergebnisTon(t.ergebnisVorher, t.ergebnisNachher) });
  return teile;
}

/** Die Rufe, die in die Tafel gehoeren (die Uebergabe an den Co-Trainer ist kein Zuruf). */
export function tafelRufe(stand: ZurufBilanzStand | null): ZurufBilanzRuf[] {
  return stand?.stand === "da" ? (stand.rufe ?? []).filter((r) => r.art !== "uebernahme") : [];
}
