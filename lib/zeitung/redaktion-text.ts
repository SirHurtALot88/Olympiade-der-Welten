/**
 * DIE REDAKTION, reiner Teil (02.01., Teil 2 des neuen Arenaboten): aus den Fakten je Meldung wird die Anfrage an Claude, die Antwort
 * wird gegen dieselben Fakten geprueft und in die Meldung gesetzt. Claude schreibt nur Ueberschrift und Text; Listen, Tabellen, Bilder
 * und Zitate bleiben, wie das Spiel sie baut. Was nicht zu den Fakten passt, wird verworfen (dann steht die Vorlage da).
 */
import { ALLTAG } from "@/lib/namen/erkennen";
import { klartext } from "@/lib/zeitung/sprache";
import type { Ausgabe, Meldung, Stueck, Text } from "@/lib/zeitung/typen";
import { verlinkeText } from "@/lib/zeitung/verlinken";

export type RedaktionsText = { titel: string; absaetze: string[] };
type ManagerZiel = Exclude<Stueck, string>;
export type Namen = { spieler: Array<{ id: string; name: string }>; klubs: Array<{ id: string; name: string }>; manager?: ManagerZiel[] };

export const TITEL_MAX = { aufmacher: 70, sonst: 60 };
export const TEXT_MAX = { aufmacher: 520, sonst: 260 };

export const REDAKTION_SYSTEM = `Du bist die Redaktion des „Arenaboten“, der Sportzeitung einer Fantasy-Liga (Olympiade der Welten). Du bekommst die Meldungen einer Ausgabe mit ihren Fakten und schreibst zu jeder eine neue Überschrift und den Text.

Ton: Deutsch, Sportzeitung mit Witz und Haltung, kurze Sätze, starke Verben, Überschriften wie „Xavier muss retten helfen“. Stelle Verknüpfungen her, die in den Fakten stehen: woher und wohin jemand wechselt, wer ersetzt wird, welche Meldungen derselben Ausgabe zusammengehören. Schreib über Menschen und Konflikte: wer, gegen wen, was steht auf dem Spiel.

Jede Überschrift und der erste Satz tragen das Warum, nicht eine Stimmung. Steht in den Fakten kein Grund, nenne in der Überschrift das Konkreteste, was passiert ist. Der Mensch oder der Konflikt steht vorn; höchstens jede vierte Überschrift beginnt mit einer Zahl.

Tabellenplatz, Punkte und letztes Ergebnis nennst du nur, wenn sie der Grund der Meldung sind, nie als Anhängsel am Schluss.
Höchstens zwei Zahlen je Meldung (Überschrift und Text zusammen), außer bei Tabellen und Preisvergleichen. Die Gesamtzahl eines Platzes zählt dabei nicht mit.
Ein Platz in einer Disziplin steht immer mit seiner Größenordnung da („Platz 11 von 239“), so wie in den Fakten. „Einmal“ schreibst du als Wort („erst einmal“), nie „1 Mal“.
Mach aus Kleinstunterschieden kein Drama. Beim Wechsel zählt, warum: welche Lücke der Neue schließt und was er besser kann als der Abgang. Steht kein Grund in den Fakten, bleib schlicht.
Bei einem Gerücht nennst du den Anlass, wenn er in den Fakten steht (Fakt „Anlass“).
Keine Füllsätze, die nichts sagen („durfte mitfeiern und mitpunkten“, „Gewissheit bringt das Remis keine“, Scherze aus der Kabine ohne Bezug). Lieber kürzer, ein Satz reicht.
Bei einer Verletzung nennst du die Folge: wer einspringt und in welcher Disziplin der Ausfall fehlt, soweit die Fakten das sagen. Keine genaue Ausfalldauer, höchstens eine Spanne, die so in den Fakten steht.
Die Klasse eines Spielers (Mage, Warlord, Templar und so weiter) nennst du nur, wenn sie etwas erklärt.
Verbinde nie zwei Fakten als Ursache und Folge („deshalb“, „nach Pleiten“, „darum“), wenn die Fakten diesen Zusammenhang nicht ausdrücklich nennen.

Feste Regeln:
- Benutze NUR, was in den Fakten der Meldung steht. Erfinde nichts: keine Szenen, keine Zitate, keine Vorgeschichte, keine Gefühle, keine Gründe, keine Prognosen als Tatsache.
- Jede Zahl als Ziffer und genau so geschrieben wie in den Fakten („1,5“, „Platz 18“). Keine Zahlwörter wie „drei“ oder „sechzehn“, keine selbst errechneten Zahlen.
- Namen von Spielern, Klubs und Managern immer vollständig und unverändert (ein Manager heißt nie nur beim Vornamen oder „der Manager“, wenn sein Name in den Fakten steht). Nenne keine Namen, die nicht in den Fakten dieser Meldung stehen.
- Die „Bisherige Fassung“ zeigt, worum es geht. Schreibe sie neu, nicht ab.
- Halte die Längen ein: titel höchstens „titelMax“ Zeichen, alle Absätze zusammen höchstens „textMax“ Zeichen, höchstens „absaetzeMax“ Absätze. Bei absaetzeMax 0 bleibt „absaetze“ leer.
- Kein Markdown, keine Anführungszeichen um die Überschrift, keine Emojis, keine Gedankenstriche.`;

export const REDAKTION_FORMAT = {
  type: "json_schema",
  schema: {
    type: "object",
    properties: {
      meldungen: {
        type: "array",
        items: {
          type: "object",
          properties: { id: { type: "string" }, titel: { type: "string" }, absaetze: { type: "array", items: { type: "string" } } },
          required: ["id", "titel", "absaetze"],
          additionalProperties: false,
        },
      },
    },
    required: ["meldungen"],
    additionalProperties: false,
  },
};

/**
 * Das Ueberraschungsfeld der Titelseite (`lib/zeitung/ueberraschung.ts`) geht als eine weitere Meldung mit: gleicher Aufruf,
 * gleiche Pruefung, gleiche Ablage. Beim Spruch und bei der Zahl bleibt die grosse Zeile (Zitat bzw. Zahl), nur der Text ist neu.
 */
type Feld = NonNullable<NonNullable<Ausgabe["blatt"]>["ueberraschung"]>;

export function feldMeldung(u: Feld): Meldung {
  const stuecke = [u.gross, ...u.text, u.unterschrift ?? []].flat().filter((s): s is Exclude<Stueck, string> => typeof s !== "string");
  const ids = (art: "spieler" | "klub") => [...new Set([...stuecke.filter((s) => s.art === art).map((s) => s.id), ...(u.bild?.art === art ? [u.bild.id] : [])])];
  const fassung = [u.gross, ...u.text].map(klartext).join(" ");
  const unten = u.unterschrift ? [{ feld: "Unterschrift (steht schon darunter, nicht wiederholen)", wert: klartext(u.unterschrift) }] : [];
  return { z: `FELD:${u.art}`, platz: "F" as Meldung["platz"], rubrik: u.rubrik, klubs: ids("klub"), spieler: ids("spieler"), titel: u.gross, text: u.text,
    fakten: [{ feld: "Rubrik", wert: u.rubrik }, ...unten, { feld: "Bisherige Fassung", wert: fassung }] };
}

/** Alles, was die Redaktion in einer Ausgabe schreibt. Das Feld haengt hinten, damit die Schluessel der Meldungen gleich bleiben. */
export const zuSchreiben = (ausgabe: Ausgabe): Meldung[] => [...ausgabe.meldungen, ...(ausgabe.blatt?.ueberraschung ? [feldMeldung(ausgabe.blatt.ueberraschung)] : [])];

/** Die geschriebenen Meldungen wieder an ihren Platz setzen (Gegenstueck zu `zuSchreiben`). */
export function mitGeschriebenen(ausgabe: Ausgabe, neu: Meldung[]): Ausgabe {
  const u = ausgabe.blatt?.ueberraschung;
  const meldungen = neu.slice(0, ausgabe.meldungen.length);
  const feld = neu[ausgabe.meldungen.length];
  if (!u || !feld || feld.titel === u.gross) return { ...ausgabe, meldungen };
  const fest = u.art === "spruch" || u.art === "zahl";
  return { ...ausgabe, meldungen, blatt: { ...ausgabe.blatt!, ueberraschung: { ...u, gross: fest ? u.gross : feld.titel, text: feld.text } } };
}

/** Woran eine Meldung wiedererkannt wird, auch wenn sie inzwischen auf einem anderen Platz steht. */
export function schluesselJe(meldungen: Meldung[]): string[] {
  const gesehen = new Map<string, number>();
  return meldungen.map((m) => {
    const basis = `${m.z}|${[...m.spieler].sort().join(",")}|${[...m.klubs].sort().join(",")}`;
    const n = gesehen.get(basis) ?? 0;
    gesehen.set(basis, n + 1);
    return n ? `${basis}#${n}` : basis;
  });
}

/** Alte Ausgaben ohne Fakten bleiben, wie sie sind. */
export const istBeschreibbar = (m: Meldung) => Boolean(m.fakten?.length) && klartext(m.titel).length > 0;

const grenzen = (m: Meldung) => {
  const art = m.platz === "A" ? "aufmacher" : "sonst";
  return { titelMax: TITEL_MAX[art], textMax: TEXT_MAX[art], absaetzeMax: m.text.length ? (m.platz === "A" ? 3 : 1) : 0 };
};

/** Nur bei diesen Rubriken sind Tabellenplatz, Punkte und Ergebnis der Grund der Meldung; sonst gehen sie gar nicht erst mit. */
const STAND_ZAEHLT = /Tabelle|Endstand|Meister|Halbzeit|Serie|Keller|Absturz|Spiel des|Kantersieg|Pechvogel|Revanche|Vorschau|erwartet/i;

export function baueAuftrag(ausgabe: { saison: number; spieltag: number }, eintraege: Array<{ id: string; m: Meldung }>): string {
  const meldungen = eintraege.map(({ id, m }) => ({ id, rubrik: m.rubrik, ...grenzen(m),
    // Steht die Person schon im Kasten „Wer ist das?“ (`lore`), soll der Text sie nicht noch einmal erzaehlen.
    fakten: (m.fakten ?? [])
      .filter((f) => f.feld !== "Ausfall" && !(m.lore && f.feld === "Zur Person") && (STAND_ZAEHLT.test(m.rubrik) || !f.feld.startsWith("Klub ")))
      .map((f) => `${f.feld}: ${f.wert}`) }));
  return `Arenabote, Saison ${ausgabe.saison}, Spieltag ${ausgabe.spieltag}. Schreibe jede der ${meldungen.length} Meldungen neu, gib ihre id unverändert zurück.\n\n${JSON.stringify({ meldungen })}`;
}

export function leseAntwort(text: string): Map<string, RedaktionsText> {
  const aus = new Map<string, RedaktionsText>();
  try {
    const j = JSON.parse(text) as { meldungen?: Array<{ id?: unknown; titel?: unknown; absaetze?: unknown }> };
    for (const e of j.meldungen ?? []) {
      if (typeof e.id !== "string" || typeof e.titel !== "string" || !Array.isArray(e.absaetze)) continue;
      aus.set(e.id, { titel: e.titel.trim(), absaetze: e.absaetze.filter((a): a is string => typeof a === "string").map((a) => a.trim()).filter(Boolean) });
    }
  } catch {
    // unlesbar = nichts davon wird gedruckt
  }
  return aus;
}

const ZAHL = /\d+(?:[.,]\d+)*/g;
const ZAHLWORT: Record<string, string> = { zwei: "2", drei: "3", vier: "4", fünf: "5", sechs: "6", sieben: "7", acht: "8", neun: "9", zehn: "10", elf: "11", zwölf: "12", dreizehn: "13", vierzehn: "14", fünfzehn: "15", sechzehn: "16", siebzehn: "17", achtzehn: "18", neunzehn: "19", zwanzig: "20", dreißig: "30", hundert: "100" };

/** Spielernamen, die auch gewoehnliche Woerter sind („Alarm schlagen“): kein Beleg dafuer, dass der Spieler gemeint ist. */
const WOERTER = new Set([...ALLTAG, "Alarm"]);

const maskiert = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const alsWort = (name: string) => new RegExp(`(?<![\\p{L}\\p{N}])${maskiert(name)}(?![\\p{L}\\p{N}])`, "u");

/**
 * Passt der Text zu den Fakten? `null` = ja, sonst der Grund. Geprueft: jede Zahl (auch als Wort) steht in den Fakten dieser Meldung,
 * jeder Spieler- und Klubname der Welt, der vorkommt, steht in ihren Fakten, und die Laenge passt auf die Seite.
 */
export function pruefeText(m: Meldung, t: RedaktionsText, namen: Namen): string | null {
  const fakten = (m.fakten ?? []).map((f) => `${f.feld}: ${f.wert}`).join("\n");
  const ganz = [t.titel, ...t.absaetze].join("\n");
  const g = grenzen(m);
  if (!t.titel) return "ohne Überschrift";
  if (g.absaetzeMax > 0 && t.absaetze.length === 0) return "ohne Text";
  if (t.titel.length > g.titelMax * 1.15) return "Überschrift zu lang";
  if (t.absaetze.length > g.absaetzeMax || t.absaetze.join("").length > g.textMax * 1.15) return "Text zu lang";
  if (/[*_#<>{}\[\]]/.test(ganz)) return "Auszeichnung im Text";
  const erlaubt = new Set(fakten.match(ZAHL) ?? []);
  for (const z of ganz.match(ZAHL) ?? []) if (!erlaubt.has(z)) return `Zahl ${z} steht nicht in den Fakten`;
  for (const wort of ganz.toLowerCase().match(/\p{L}+/gu) ?? []) {
    const z = Object.hasOwn(ZAHLWORT, wort) ? ZAHLWORT[wort]! : null;
    if (z && !erlaubt.has(z) && !fakten.toLowerCase().includes(wort)) return `Zahlwort „${wort}“ steht nicht in den Fakten`;
  }
  // Erst die erlaubten Namen herausnehmen, damit ein kurzer Name nicht in einem langen gefunden wird.
  const alle = [...new Set([...namen.spieler, ...namen.klubs].map((n) => n.name))].filter((n) => n.length >= 3).sort((a, b) => b.length - a.length);
  let rest = ganz;
  for (const name of alle) if (fakten.includes(name)) rest = rest.replace(new RegExp(alsWort(name), "gu"), " ");
  for (const name of alle) if (!fakten.includes(name) && !WOERTER.has(name) && alsWort(name).test(rest)) return `Name „${name}“ steht nicht in den Fakten`;
  return null;
}

/** Den geprueften Text in die Meldung setzen: Namen wieder anklickbar, Klubkuerzel hinter jedem Spieler einmal. */
export function setzeText(m: Meldung, t: RedaktionsText, namen: Namen, kuerzel: (spielerId: string) => string | undefined): Meldung {
  const fakten = (m.fakten ?? []).map((f) => `${f.feld}: ${f.wert}`).join("\n");
  // Alles, worauf der neue Text verweist, ist anklickbar (Chris, 02.01.): auch wer nur in den Fakten steht, und die Manager.
  const inFakten = (name: string) => fakten.includes(name) && !WOERTER.has(name);
  const ziele = [
    ...(namen.manager ?? []).filter((x) => fakten.includes(x.name) || klartext(m.titel).includes(x.name)),
    ...namen.spieler.filter((s) => m.spieler.includes(s.id) || inFakten(s.name)).map((s) => ({ art: "spieler" as const, id: s.id, name: s.name })),
    ...namen.klubs.filter((k) => m.klubs.includes(k.id) || fakten.includes(k.name)).map((k) => ({ art: "klub" as const, id: k.id, name: k.name })),
  ];
  const dran = new Set<string>();
  const baue = (roh: string): Text =>
    verlinkeText([roh], ziele).map((s) => {
      if (typeof s === "string" || s.art !== "spieler" || dran.has(s.id)) return s;
      const k = kuerzel(s.id);
      if (!k) return s;
      dran.add(s.id);
      return { ...s, kuerzel: k };
    });
  // Kuerzel zuerst im Text, sonst in der Ueberschrift (wie bei den Vorlagen).
  const text = t.absaetze.map(baue);
  return { ...m, text, titel: baue(t.titel) };
}
