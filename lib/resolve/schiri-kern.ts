/**
 * SCHIRI-KERN (15.12., Baustein B3, Bauplan `docs/design/bauplan-disziplinen-15-12.md`): Schiedsrichter als Charaktere, die
 * Fouls aus echten Interaktionen sehen (oder uebersehen) und mit Verwarnung, Zeitstrafe oder Platzverweis ahnden.
 *
 * CHRIS (09.12. und 15.12.): Schiedsrichter ueberall, Charaktere (streng, blind, bestechlich), Strafen Verwarnung, Zeitstrafe,
 * hoechstens Platzverweis, KEIN Punktabzug in der Disziplin. „Wie agieren die Schiedsrichter, was passiert, etc. Das muss alles
 * rein.“ Persoenlichkeit und Beziehung (Rivale) erhoehen die Foul-Neigung leicht. Interaktionen gibt es nur bei echter Naehe
 * (Chris 13.12.: beide Figuren in Rechnung UND Bild direkt beieinander; Zeitfahren hoechstens 1,4 m, sonst 2,0 m).
 *
 * WERTUNGSNEUTRAL: Dieses Modul ist REIN (keine Spielstand-, Dateisystem- oder Prozessvariablen-Zugriffe, kein `rr()` des
 * Motors) und wird in dieser Scheibe von keinem Arena-Modul gelesen. Ob ein Spieltag Schiedsrichter hat, sagt allein
 * `schiriAktivFuer(gameState, matchdayId)` (`lib/resolve/schiri-regel.ts`, Stempel `seasonState.schiriRegel`).
 *
 * SCHNITTSTELLE (Ereignis rein, Entscheidung plus Anzeige-Ereignis raus):
 *
 *   const schiri = waehleSchiri({ saat, disziplinId, spieltagId });             // wer pfeift (Einsatzliste)
 *   let zustand = neuerSchiriZustand();                                          // je Spiel, nicht im Spielstand
 *   const r = bewerteInteraktion(schiri, zustand, ereignis);                     // ein Kontakt, ein Urteil
 *   zustand = r.zustand;
 *   // r.entscheidung: "keine-interaktion" | "sauber" | "nicht-gesehen" | "verwarnung" | "zeitstrafe" | "platzverweis"
 *   // r.anzeige:      Einblender samt Kamera-Auftrag (Akteur und Ziel zusammen im Bild), oder null
 *   // r.protokoll:    Eintrag fuer `zustand.protokoll` (Akteur, Ziel, Abstand, Urteil), auch bei abgelehnter Interaktion
 *
 * Das Ereignis beschreibt, was die Mechanik schon gerechnet hat (Tackle, Rempler, Check ...). Der Kern erzeugt NIE Naehe und NIE
 * Kontakt: Ein Ereignis ausserhalb der Naehe oder ohne Rechnung bzw. Bild wird abgelehnt und nur protokolliert.
 */

// ---------------------------------------------------------------------------------------------------------------------
// Typen
// ---------------------------------------------------------------------------------------------------------------------

export type SchiriTyp = "streng" | "blind" | "bestechlich" | "ausgewogen";

/** Sechs Persoenlichkeiten aus `leitePers()` (Arena-Motor 50-01); unbekannt = duellant. */
export type SchiriPersoenlichkeit = "draufgaenger" | "opportunist" | "duellant" | "schleicher" | "beschuetzer" | "bollwerk";

export type SchiriEntscheidung = "keine-interaktion" | "sauber" | "nicht-gesehen" | "verwarnung" | "zeitstrafe" | "platzverweis";

export type SchiriCharakter = {
  id: string;
  name: string;
  typ: SchiriTyp;
  /** 0..1: wie gut er sieht (Wahrnehmung bei kurzem Abstand ohne Verdeckung). */
  sehschaerfe: number;
  /** Verschiebung der Strafschwellen: negativ = pfeift frueher, positiv = laesst laufen. */
  schwellenVerschiebung: number;
  /** 0..1: wie stark eine Bestechung bei ihm wirkt (0 = unbestechlich). */
  bestechlichkeit: number;
  /** Kurzer Einsatzlisten-Text, der vorher sichtbar ist. */
  steckbrief: string;
  /** Figur im Figuren-Index (`public/sprites/figuren/<slug>/`); fehlt sie, steht der neutrale Standard-Schiri `__schiri`. */
  figur?: string;
};

export type SchiriSpieler = {
  id: string;
  name?: string;
  persoenlichkeit?: SchiriPersoenlichkeit;
  /** 0..100: Disziplin (Fairness, Regler `di` der Kontakt-Schicht); Standard 50. */
  disziplin?: number;
};

export type SchiriEreignis = {
  /** Art der Interaktion, frei (z. B. "tackle", "rempler", "check", "stoss", "sabotage"). */
  art: string;
  disziplinId: string;
  /** Spielzeit in Sekunden, nur fuer Protokoll und Wuerfel. */
  zeitS: number;
  aktor: SchiriSpieler;
  ziel: SchiriSpieler;
  /** Abstand Aktor-Ziel in Metern zum Zeitpunkt der Aktion. */
  abstandM: number;
  /** Beide Figuren stehen in der RECHNUNG beieinander (nicht nur im Bild). */
  inRechnung: boolean;
  /** Beide Figuren stehen im BILD beieinander (Akteur und Ziel sichtbar). */
  imBild: boolean;
  /** 0..1: Haerte der Aktion, wie sie die Mechanik gerechnet hat; Standard 0,4. */
  haerte?: number;
  /** Beziehung Aktor zu Ziel, -100 (Rivale) .. +100 (Freund); Standard 0. */
  beziehung?: number;
  /** Abstand des Schiris zum Geschehen in Metern; Standard 8. */
  schiriAbstandM?: number;
  /** 0..1: wie frei die Sicht des Schiris ist (1 = frei, 0 = voll verdeckt); Standard 1. */
  sicht?: number;
  /** 0..1: Bestechung zugunsten des Aktors (nur wirksam bei bestechlichen Schiris); Standard 0. */
  bestechung?: number;
  /** Dauer einer Zeitstrafe in Sekunden; Standard `SCHIRI_ZEITSTRAFE_S_VORGABE`. */
  zeitstrafeS?: number;
};

export type SchiriProtokollEintrag = {
  zeitS: number;
  art: string;
  disziplinId: string;
  aktorId: string;
  zielId: string;
  abstandM: number;
  schiriId: string;
  entscheidung: SchiriEntscheidung;
  /** Gerechnete Schwere 0..1 (nur bei angenommener Interaktion, sonst 0). */
  schwere: number;
  /** Wahrnehmungschance des Schiris 0..1 (nur bei angenommener Interaktion, sonst 0). */
  wahrnehmung: number;
  /** Warum eine Interaktion abgelehnt wurde ("keine-naehe", "nicht-in-rechnung", "nicht-im-bild"), sonst null. */
  grund: string | null;
};

export type SchiriSpielerStand = { verwarnungen: number; zeitstrafen: number; platzverweis: boolean };

export type SchiriZustand = {
  stand: Readonly<Record<string, SchiriSpielerStand>>;
  protokoll: readonly SchiriProtokollEintrag[];
};

export type SchiriAnzeige = {
  art: "schiri-pfiff" | "schiri-uebersehen";
  symbol: "gelb" | "zeit" | "rot" | null;
  /** Deutscher Einblender-Text. */
  text: string;
  schiriId: string;
  akteurId: string;
  zielId: string;
  /** Chris 13.12.: Akteur UND Ziel zusammen im Bild, Wirkung animiert, Kamera haelt kurz drauf. */
  kameraZeigt: readonly [string, string];
  kameraHaltS: number;
  zeitstrafeS: number | null;
};

export type SchiriErgebnis = {
  entscheidung: SchiriEntscheidung;
  /** Wahr, wenn die Aktion regelwidrig WAR (auch wenn der Schiri sie nicht sah): Grundlage fuer Revanche und Kommentar. */
  foul: boolean;
  /** Immer 0: in der Disziplin gibt es nie Punktabzug (Chris 09.12.). */
  punktabzug: 0;
  /** Ausfallzeit des Spielers in Sekunden bei Zeitstrafe, sonst 0. */
  zeitstrafeS: number;
  /** Spieler darf nicht weiterspielen (Platzverweis); Bilanz bleibt, kein Abzug. */
  vomPlatz: boolean;
  anzeige: SchiriAnzeige | null;
  protokoll: SchiriProtokollEintrag;
  zustand: SchiriZustand;
};

// ---------------------------------------------------------------------------------------------------------------------
// Konstanten (Startwerte, keine Messergebnisse)
// ---------------------------------------------------------------------------------------------------------------------

/** Chris 13.12.: Kontakte nur bei echter Naehe; Zeitfahren hoechstens 1,4 m, sonst 2,0 m. */
export const SCHIRI_NAEHE_ZEITFAHREN_M = 1.4;
export const SCHIRI_NAEHE_STANDARD_M = 2.0;

export const SCHIRI_ZEITSTRAFE_S_VORGABE = 30;
export const SCHIRI_KAMERA_HALT_S = 1.8;

/** Schwellen der Schwere (0..1): ab hier wird mindestens verwarnt, bestraft, vom Platz gestellt. */
export const SCHIRI_SCHWELLE = { foul: 0.3, zeit: 0.55, rot: 0.92 } as const;

/** Aufschlag auf die Schwere je Persoenlichkeit (Foul-Neigung, leicht). */
export const SCHIRI_NEIGUNG_PERS: Readonly<Record<SchiriPersoenlichkeit, number>> = {
  draufgaenger: 0.1,
  opportunist: 0.04,
  duellant: 0.02,
  schleicher: 0,
  beschuetzer: -0.04,
  bollwerk: -0.06,
};

/** Hoechstaufschlag durch Rivalitaet bzw. hoechster Abschlag durch Freundschaft (bei Beziehung -100 bzw. +100). */
export const SCHIRI_NEIGUNG_RIVALE = 0.08;
export const SCHIRI_NEIGUNG_FREUND = 0.03;
/** Hoechstaufschlag durch Disziplin (Regler 0 = +, 100 = -). */
export const SCHIRI_NEIGUNG_DISZIPLIN = 0.06;

/** Die vorbereitete Auswahl (wie bei den GMs): wer pfeift, steht vorher in der Einsatzliste. Namen duerfen Chris angepasst werden. */
export const SCHIRI_POOL: readonly SchiriCharakter[] = [
  { id: "schiri-grimmald", name: "Grimmald der Strenge", typ: "streng", sehschaerfe: 0.9, schwellenVerschiebung: -0.1, bestechlichkeit: 0, steckbrief: "Pfeift beim ersten Zucken. Unbestechlich, unbeliebt." },
  { id: "schiri-rostig", name: "Hauptmann Rostig", typ: "streng", sehschaerfe: 0.8, schwellenVerschiebung: -0.07, bestechlichkeit: 0.05, steckbrief: "Alter Offizier, kennt jedes Foul und jede Ausrede." },
  { id: "schiri-berta", name: "Blinde Berta", typ: "blind", sehschaerfe: 0.38, schwellenVerschiebung: 0.03, bestechlichkeit: 0.1, steckbrief: "Sieht schlecht, hoert gut, irrt sich oft." },
  { id: "schiri-lemmer", name: "Gevatter Lemmer", typ: "blind", sehschaerfe: 0.45, schwellenVerschiebung: 0.05, bestechlichkeit: 0.15, steckbrief: "Schaut lieber in die Ferne als aufs Spielfeld." },
  { id: "schiri-ottokar", name: "Schmierfink Ottokar", typ: "bestechlich", sehschaerfe: 0.7, schwellenVerschiebung: 0, bestechlichkeit: 0.85, steckbrief: "Hat immer eine offene Hand. Wer zahlt, wird uebersehen." },
  { id: "schiri-rubel", name: "Madame Rubel", typ: "bestechlich", sehschaerfe: 0.75, schwellenVerschiebung: 0, bestechlichkeit: 0.6, steckbrief: "Charmant, aufmerksam, kaeuflich - aber nicht jeden Tag." },
  { id: "schiri-halm", name: "Pfeifen-Halm", typ: "ausgewogen", sehschaerfe: 0.7, schwellenVerschiebung: 0, bestechlichkeit: 0, steckbrief: "Macht seinen Job, ohne dass man ihn bemerkt." },
  // Zwei Charakter-Schiris mit eigener Figur (15.12.; `docs/design/schiedsrichter-figuren-12-12.md`): Okto Binde ist blind und stolz darauf, Brando Bizeps posiert nach jedem Pfiff
  // und kennt die Regeln nur ungefaehr (laesst eher laufen). Hinten angehaengt, damit alle Tests mit `find` (erster Treffer je Typ) unveraendert bleiben; die Auswahl `waehleSchiri` verteilt sich ueber neun statt sieben.
  { id: "schiri-okto", name: "Okto Binde", typ: "blind", sehschaerfe: 0.3, schwellenVerschiebung: 0.05, bestechlichkeit: 0.1, steckbrief: "Blind und stolz darauf: pfeift nach Gehoer und Bauchgefuehl.", figur: "__schiri-okto-binde" },
  { id: "schiri-brando", name: "Brando Bizeps", typ: "ausgewogen", sehschaerfe: 0.65, schwellenVerschiebung: 0.04, bestechlichkeit: 0, steckbrief: "Oberkoerperfrei, posiert nach jedem Pfiff. Die Regeln kennt er nur ungefaehr.", figur: "__schiri-brando-bizeps" },
] as const;

/**
 * Die Schiris, die im TDM wirklich auf der Buehne stehen (15.12.): nur die mit Standfigur samt Gehen und Pfiff (PR #2350). Der Arena-Motor
 * (`arena-engine/82-05-tdm-schiri.js`) fuehrt dieselben Zahlen; `tests/tdm-schiri-p10.test.ts` haelt beide gleich. Okto Binde ist blind
 * und stolz darauf (Chris 12.12.), Brando Bizeps der Showman: sieht gut, pfeift gern, posiert nach dem Pfiff.
 */
export const SCHIRI_POOL_TDM: readonly SchiriCharakter[] = [
  { id: "schiri-okto", name: "Okto Binde", typ: "blind", sehschaerfe: 0.4, schwellenVerschiebung: 0.03, bestechlichkeit: 0.1, steckbrief: "Blind und stolz darauf: pfeift nach Gehoer und Bauchgefuehl.", figur: "__schiri-okto-binde" },
  { id: "schiri-brando", name: "Brando Bizeps", typ: "ausgewogen", sehschaerfe: 0.75, schwellenVerschiebung: -0.02, bestechlichkeit: 0, steckbrief: "Muskelberg mit Pfeife: sieht viel, pfeift gern und posiert danach.", figur: "__schiri-brando-bizeps" },
] as const;

// ---------------------------------------------------------------------------------------------------------------------
// Zufall (eigener Strom, nie der rr() des Motors; kein Math.random)
// ---------------------------------------------------------------------------------------------------------------------

function hashe(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Deterministische Zahl 0..1 aus Saat und Schluessel (gleiches Ereignis, gleicher Wurf). */
export function schiriWurf(saat: number | string, schluessel: string): number {
  let t = (hashe(`${saat}|${schluessel}`) + 0x6d2b79f5) >>> 0;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

const klemme = (v: number, lo: number, hi: number) => (Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : lo);

// ---------------------------------------------------------------------------------------------------------------------
// Einsatzliste
// ---------------------------------------------------------------------------------------------------------------------

/** Wer pfeift? Deterministisch aus Saat, Disziplin und Spieltag; `pool` darf ersetzt werden (z. B. gefilterte Auswahl). */
export function waehleSchiri(opt: { saat: number | string; disziplinId: string; spieltagId?: string | null; pool?: readonly SchiriCharakter[] }): SchiriCharakter {
  const pool = opt.pool && opt.pool.length > 0 ? opt.pool : SCHIRI_POOL;
  const w = schiriWurf(opt.saat, `schiri|${opt.disziplinId}|${opt.spieltagId ?? ""}`);
  return pool[Math.min(pool.length - 1, Math.floor(w * pool.length))]!;
}

// ---------------------------------------------------------------------------------------------------------------------
// Foul-Neigung, Naehe, Wahrnehmung
// ---------------------------------------------------------------------------------------------------------------------

/** Groesster erlaubter Abstand fuer eine Interaktion in dieser Disziplin (Chris 13.12.). */
export function schiriNaheGrenzeM(disziplinId: string): number {
  return /zeitfahren|time-trial/i.test(disziplinId) ? SCHIRI_NAEHE_ZEITFAHREN_M : SCHIRI_NAEHE_STANDARD_M;
}

/**
 * Foul-Neigung als Aufschlag auf die Schwere einer Aktion (-0,13 .. +0,24): Persoenlichkeit, Disziplin des Spielers und
 * Beziehung zum Ziel. Rivalen erhoehen leicht, Freunde senken noch leichter. Verhalten, nicht Staerke: der Kern bewertet nur.
 */
export function foulNeigung(aktor: SchiriSpieler, beziehung = 0): number {
  const pers = SCHIRI_NEIGUNG_PERS[aktor.persoenlichkeit ?? "duellant"] ?? SCHIRI_NEIGUNG_PERS.duellant;
  const di = klemme(aktor.disziplin ?? 50, 0, 100);
  const aufDisziplin = ((50 - di) / 50) * SCHIRI_NEIGUNG_DISZIPLIN;
  const b = klemme(beziehung, -100, 100);
  const aufBeziehung = b < 0 ? (-b / 100) * SCHIRI_NEIGUNG_RIVALE : -(b / 100) * SCHIRI_NEIGUNG_FREUND;
  return pers + aufDisziplin + aufBeziehung;
}

/** Chance 0..1, dass der Schiri die Aktion sieht: Sehschaerfe, Abstand zum Geschehen und freie Sicht; Bestechung senkt sie. */
export function schiriWahrnehmung(schiri: SchiriCharakter, e: Pick<SchiriEreignis, "schiriAbstandM" | "sicht" | "bestechung">): number {
  const abstand = klemme(e.schiriAbstandM ?? 8, 0, 200);
  // bis 5 m volle Sicht, bis 40 m linear auf 0,2 fallend, darueber 0,2
  const aufAbstand = abstand <= 5 ? 1 : abstand >= 40 ? 0.2 : 1 - ((abstand - 5) / 35) * 0.8;
  const sicht = klemme(e.sicht ?? 1, 0, 1);
  let p = schiri.sehschaerfe * aufAbstand * sicht;
  const bestechung = klemme(e.bestechung ?? 0, 0, 1) * klemme(schiri.bestechlichkeit, 0, 1);
  p *= 1 - bestechung;
  return klemme(p, 0, 1);
}

/** Rohe Schwere 0..1: Haerte der Aktion plus Foul-Neigung. */
export function schiriSchwere(e: Pick<SchiriEreignis, "haerte" | "aktor" | "beziehung">): number {
  return klemme((e.haerte ?? 0.4) + foulNeigung(e.aktor, e.beziehung ?? 0), 0, 1);
}

// ---------------------------------------------------------------------------------------------------------------------
// Entscheidung
// ---------------------------------------------------------------------------------------------------------------------

export function neuerSchiriZustand(): SchiriZustand {
  return { stand: {}, protokoll: [] };
}

const LEER: SchiriSpielerStand = { verwarnungen: 0, zeitstrafen: 0, platzverweis: false };

function standVon(z: SchiriZustand, id: string): SchiriSpielerStand {
  return z.stand[id] ?? LEER;
}

/** Strafe nach Schwere und Vorgeschichte: Verwarnung, Zeitstrafe, Platzverweis (Eskalation statt Punktabzug). */
function strafeFuer(schwere: number, schwelle: { foul: number; zeit: number; rot: number }, stand: SchiriSpielerStand): "sauber" | "verwarnung" | "zeitstrafe" | "platzverweis" {
  if (schwere < schwelle.foul) return "sauber";
  let stufe: "verwarnung" | "zeitstrafe" | "platzverweis" = schwere >= schwelle.rot ? "platzverweis" : schwere >= schwelle.zeit ? "zeitstrafe" : "verwarnung";
  // Wiederholung eskaliert um eine Stufe, hoechstens bis zum Platzverweis.
  if (stufe === "verwarnung" && stand.verwarnungen > 0) stufe = "zeitstrafe";
  else if (stufe === "zeitstrafe" && stand.zeitstrafen > 0) stufe = "platzverweis";
  return stufe;
}

const TEXTE: Readonly<Record<SchiriTyp, Readonly<Record<"verwarnung" | "zeitstrafe" | "platzverweis", string>>>> = {
  streng: {
    verwarnung: "{s} zeigt sofort Gelb: {a} gegen {z}.",
    zeitstrafe: "{s} kennt kein Pardon: Zeitstrafe fuer {a}.",
    platzverweis: "{s} schickt {a} vom Platz. Ohne Diskussion.",
  },
  blind: {
    verwarnung: "{s} hat es doch noch gesehen: Gelb fuer {a}.",
    zeitstrafe: "{s} pfeift spaet, aber deutlich: Zeitstrafe fuer {a}.",
    platzverweis: "Sogar {s} konnte das nicht uebersehen: {a} muss runter.",
  },
  bestechlich: {
    verwarnung: "{s} zueckt Gelb gegen {a}. Heute war wohl niemand grosszuegig.",
    zeitstrafe: "{s} verhaengt eine Zeitstrafe gegen {a}. Das war zu offensichtlich.",
    platzverweis: "{s} kann {a} nicht mehr retten: Platzverweis.",
  },
  ausgewogen: {
    verwarnung: "{s} verwarnt {a} nach dem Foul an {z}.",
    zeitstrafe: "{s} schickt {a} in die Zeitstrafe.",
    platzverweis: "{s} stellt {a} vom Platz.",
  },
};

/**
 * Texte fuer echten Dreck im TDM (15.12.): die Art der Tat bestimmt den Satz, nicht der Charakter des Schiris
 * (Port: `TDM_SCH_DRECK_TEXT` in arena-engine/82-05-tdm-schiri.js). Andere Arten nehmen `TEXTE`.
 */
const ART_TEXTE: Readonly<Record<string, Readonly<Record<"verwarnung" | "zeitstrafe" | "platzverweis", string>>>> = {
  camp: {
    verwarnung: "{s} verwarnt {a}: Spawn-Camping vor dem Tor von {z}.",
    zeitstrafe: "{s} schickt {a} in die Zeitstrafe: Spawn-Camping gegen {z}.",
    platzverweis: "{s} stellt {a} vom Platz: schon wieder Spawn-Camping.",
  },
  heiler: {
    verwarnung: "{s} verwarnt {a}: Heiler {z} von hinten angegriffen.",
    zeitstrafe: "{s} schickt {a} in die Zeitstrafe: Heiler {z} von hinten.",
    platzverweis: "{s} stellt {a} vom Platz: schon wieder ein Heiler von hinten.",
  },
  falle: {
    verwarnung: "{s} verwarnt {a}: {z} in die Falle gestossen.",
    zeitstrafe: "{s} schickt {a} in die Zeitstrafe: {z} in die Falle gestossen.",
    platzverweis: "{s} stellt {a} vom Platz: schon wieder jemanden in die Falle gestossen.",
  },
};

const SYMBOL = { verwarnung: "gelb", zeitstrafe: "zeit", platzverweis: "rot" } as const;

function fuelle(text: string, schiri: SchiriCharakter, e: SchiriEreignis): string {
  return text.replace("{s}", schiri.name).replace("{a}", e.aktor.name ?? e.aktor.id).replace("{z}", e.ziel.name ?? e.ziel.id);
}

function neuerStand(alt: SchiriSpielerStand, strafe: "verwarnung" | "zeitstrafe" | "platzverweis"): SchiriSpielerStand {
  return {
    verwarnungen: alt.verwarnungen + (strafe === "verwarnung" ? 1 : 0),
    zeitstrafen: alt.zeitstrafen + (strafe === "zeitstrafe" ? 1 : 0),
    platzverweis: alt.platzverweis || strafe === "platzverweis",
  };
}

/**
 * Ein Kontakt, ein Urteil. Rein: gibt den neuen Zustand zurueck, veraendert nichts. `saat` muss je Spiel stabil sein
 * (z. B. die Spiel-Saat); der Wurf haengt nur an Saat, Disziplin, Zeit und beteiligten Figuren.
 */
export function bewerteInteraktion(schiri: SchiriCharakter, zustand: SchiriZustand, e: SchiriEreignis, saat: number | string = 0): SchiriErgebnis {
  const eintrag = (entscheidung: SchiriEntscheidung, schwere: number, wahrnehmung: number, grund: string | null): SchiriProtokollEintrag => ({
    zeitS: e.zeitS,
    art: e.art,
    disziplinId: e.disziplinId,
    aktorId: e.aktor.id,
    zielId: e.ziel.id,
    abstandM: e.abstandM,
    schiriId: schiri.id,
    entscheidung,
    schwere,
    wahrnehmung,
    grund,
  });
  const fertig = (protokoll: SchiriProtokollEintrag, extra: Partial<SchiriErgebnis> & { stand?: SchiriSpielerStand }): SchiriErgebnis => {
    const neuStand = extra.stand ? { ...zustand.stand, [e.aktor.id]: extra.stand } : zustand.stand;
    return {
      entscheidung: protokoll.entscheidung,
      foul: false,
      punktabzug: 0,
      zeitstrafeS: 0,
      vomPlatz: false,
      anzeige: null,
      ...extra,
      protokoll,
      zustand: { stand: neuStand, protokoll: [...zustand.protokoll, protokoll] },
    };
  };

  // 1. Nur echte Interaktion: Naehe in Rechnung UND Bild (Chris 13.12.). Sonst nur protokollieren.
  const grenze = schiriNaheGrenzeM(e.disziplinId);
  let grund: string | null = null;
  if (!(e.abstandM >= 0) || e.abstandM > grenze) grund = "keine-naehe";
  else if (!e.inRechnung) grund = "nicht-in-rechnung";
  else if (!e.imBild) grund = "nicht-im-bild";
  if (grund) return fertig(eintrag("keine-interaktion", 0, 0, grund), {});

  // 2. Schwere und Foul-Frage: unter der Schwelle ist es sauberer Sport.
  const schwere = schiriSchwere(e);
  const schwelle = {
    foul: SCHIRI_SCHWELLE.foul + schiri.schwellenVerschiebung,
    zeit: SCHIRI_SCHWELLE.zeit + schiri.schwellenVerschiebung,
    rot: SCHIRI_SCHWELLE.rot + schiri.schwellenVerschiebung,
  };
  const wahrnehmung = schiriWahrnehmung(schiri, e);
  if (schwere < schwelle.foul) return fertig(eintrag("sauber", schwere, wahrnehmung, null), {});

  // 3. Hat er es gesehen? Ein regelwidriger, aber uebersehener Kontakt bleibt ein Foul (fuer Revanche und Kommentar).
  const wurf = schiriWurf(saat, `sicht|${e.disziplinId}|${e.zeitS}|${e.aktor.id}|${e.ziel.id}|${e.art}`);
  if (wurf >= wahrnehmung) {
    const anzeige: SchiriAnzeige = {
      art: "schiri-uebersehen",
      symbol: null,
      text: `${schiri.name} hat nichts gesehen: ${e.aktor.name ?? e.aktor.id} kommt davon.`,
      schiriId: schiri.id,
      akteurId: e.aktor.id,
      zielId: e.ziel.id,
      kameraZeigt: [e.aktor.id, e.ziel.id],
      kameraHaltS: SCHIRI_KAMERA_HALT_S,
      zeitstrafeS: null,
    };
    return fertig(eintrag("nicht-gesehen", schwere, wahrnehmung, null), { foul: true, anzeige });
  }

  // 4. Gesehen: Strafe nach Schwere und Vorgeschichte.
  const alt = standVon(zustand, e.aktor.id);
  const strafe = strafeFuer(schwere, schwelle, alt);
  if (strafe === "sauber") return fertig(eintrag("sauber", schwere, wahrnehmung, null), {});
  const zeitstrafeS = strafe === "zeitstrafe" ? Math.max(0, e.zeitstrafeS ?? SCHIRI_ZEITSTRAFE_S_VORGABE) : 0;
  const anzeige: SchiriAnzeige = {
    art: "schiri-pfiff",
    symbol: SYMBOL[strafe],
    text: fuelle((ART_TEXTE[e.art] ?? TEXTE[schiri.typ])[strafe], schiri, e),
    schiriId: schiri.id,
    akteurId: e.aktor.id,
    zielId: e.ziel.id,
    kameraZeigt: [e.aktor.id, e.ziel.id],
    kameraHaltS: SCHIRI_KAMERA_HALT_S,
    zeitstrafeS: strafe === "zeitstrafe" ? zeitstrafeS : null,
  };
  return fertig(eintrag(strafe, schwere, wahrnehmung, null), {
    foul: true,
    zeitstrafeS,
    vomPlatz: strafe === "platzverweis",
    anzeige,
    stand: neuerStand(alt, strafe),
  });
}

/** Darf der Spieler noch mitspielen (kein Platzverweis)? */
export function schiriSpielerDarfSpielen(zustand: SchiriZustand, spielerId: string): boolean {
  return !standVon(zustand, spielerId).platzverweis;
}
