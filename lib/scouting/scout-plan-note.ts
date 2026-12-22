/**
 * SCOUT-NOTE 1+ BIS 6 IM SCOUT-PLAN (Chris, 22.12.: „fehlt hier nicht noch die Scout Note von 1+ bis 6? wo aber natürlich auch preis leistung
 * etc berücksichtigt werden?“). Stärke und Potenzial, Preis-Leistung (Gehalt und Marktwert), Bedarf und Fit im Team, Alter.
 *
 * NEBEL: gerechnet wird nur aus dem, was die Seite ohnehin zeigt (die Spannen, der Fit, der eigene Kader). Aus der Note lässt sich deshalb
 * nichts zurückrechnen. Bei breiten Spannen ist auch die Note eine Spanne („2–4“): einmal mit allem am unteren, einmal am oberen Ende.
 * Die Notenstufen sind dieselben wie im Scout-Urteil (`scoreToScoutGrade`). Rein: kein Spielstand, keine Suche.
 */
import { scoreToScoutGrade } from "@/lib/scouting/scout-verdict-service";

type Von = { von: number; bis: number };

export type ScoutNoteFeld = { staerke: readonly number[]; potenzial: readonly number[]; gehalt: readonly number[]; marktwert: readonly number[] };

export type ScoutNoteEingabe = {
  wissen: number;
  alter: number | null;
  staerke: Von | null;
  potenzial: Von | null;
  gehalt: Von;
  marktwert: Von;
  disziplinen: Readonly<Record<string, Von>>;
  fit: number | null;
  soeldner: boolean;
  /** Klasse, die die Team-Philosophie bevorzugt. */
  bevorzugt: boolean;
  /** Rasse, die das Team meidet. */
  gemieden: boolean;
  /** Mitte der besten Disziplin-Spanne. */
  beste?: number | null;
};

export type ScoutNoteRahmen = {
  /** Aufsteigend sortiert, aus dem ersten Eindruck aller fremden Spieler. */
  feld: ScoutNoteFeld;
  /** Je Disziplin der Wert des vierten eigenen Spielers; leer, solange der Kader kleiner ist. */
  eigene: Readonly<Record<string, number>>;
  gehaltDeckel: number;
  /** Ab diesem Wert in der besten Disziplin gilt jemand als Spezialist. */
  spezialist: number;
};

export type ScoutUrteilTon = "gut" | "talent" | "neutral" | "warn" | "nein";

export type ScoutNote = {
  /** „2+“ bei engem Wissen, sonst „2–4“. */
  text: string;
  /** Ganze Note für die Farbe: bei einer Notenspanne deren Mitte (Chris: Spanne in der Farbe ihrer Mitte). */
  stufe: number;
  /** 0 bis 100, zum Sortieren: bei einer Notenspanne die Mitte ihrer Enden, damit die Reihenfolge zur Anzeige passt. */
  punkte: number;
  hebt: string[];
  drueckt: string[];
  /** Die Rolle („Stammspieler“, „Talent“ …) samt Grund; aus derselben Rechnung wie die Note. */
  wort: string;
  ton: ScoutUrteilTon;
  satz: string;
};

const klemme = (x: number) => Math.min(1, Math.max(0, x));

/** Anteil der Spieler im Feld, die darunter liegen. */
function rangIm(sortiert: readonly number[], x: number): number {
  let unten = 0;
  let oben = sortiert.length;
  while (unten < oben) {
    const m = (unten + oben) >> 1;
    if (sortiert[m]! < x) unten = m + 1;
    else oben = m;
  }
  return sortiert.length ? unten / sortiert.length : 0.5;
}

/** `ecke`: 0 = alles am ungünstigen Ende, 0,5 = Mitte, 1 = am günstigen Ende. */
function teile(r: ScoutNoteRahmen, s: ScoutNoteEingabe, ecke: number) {
  const gut = (v: Von) => v.von + (v.bis - v.von) * ecke;
  const billig = (v: Von) => v.bis - (v.bis - v.von) * ecke;
  const staerke = s.staerke ? rangIm(r.feld.staerke, gut(s.staerke)) : 0.5;
  const decke = s.potenzial ? rangIm(r.feld.potenzial, gut(s.potenzial)) : staerke;
  const jugend = s.alter == null ? 0 : klemme((29 - s.alter) / 6);
  const zukunft = staerke + jugend * (decke - staerke);
  const preisRang = (rangIm(r.feld.gehalt, billig(s.gehalt)) + rangIm(r.feld.marktwert, billig(s.marktwert))) / 2;
  // Teuer kostet auch dann, wenn die Leistung dazu passt: ein Star frisst das Budget für andere Plätze.
  const preis = klemme(0.5 + (staerke - preisRang) - Math.max(0, preisRang - 0.5));
  const vergleich = Object.entries(s.disziplinen).filter(([id]) => r.eigene[id] != null);
  const besser = vergleich.filter(([id, v]) => gut(v) > r.eigene[id]!).length;
  const bedarf = vergleich.length ? klemme((besser / vergleich.length) * 2) : null;
  const kabine = klemme(0.5 + (s.fit ?? 0) / 24);
  const team = klemme((bedarf == null ? kabine : (kabine + bedarf) / 2) + (s.bevorzugt ? 0.2 : 0));
  return { staerke, decke, jugend, zukunft, preis, preisRang, besser, bedarf, team };
}

export function scoutNotePunkte(r: ScoutNoteRahmen, s: ScoutNoteEingabe, ecke = 0.5): number {
  const t = teile(r, s, ecke);
  let roh = 0.35 * t.staerke + 0.15 * t.zukunft + 0.3 * t.preis + 0.2 * t.team;
  if (s.alter != null && s.alter >= 32) roh -= Math.min(0.15, (s.alter - 31) * 0.02);
  // Gestreckt, damit die Noten streuen: ein guter, aber teurer Star ist keine 1.
  let punkte = Math.min(100, Math.max(0, 50 + (roh - 0.5) * 160));
  // Wie im Wort-Urteil (aus der Mitte): zu teuer ist höchstens eine 4, eine gemiedene Rasse höchstens eine 5.
  if ((s.gehalt.von + s.gehalt.bis) / 2 > r.gehaltDeckel + 1) punkte = Math.min(punkte, 30);
  if (!s.soeldner && s.gemieden) punkte = Math.min(punkte, 16);
  return Math.round(punkte * 10) / 10;
}

/** `null`, solange der Scout zu wenig gesehen hat (dieselbe Grenze wie „Zu wenig gesehen“). */
export function scoutNote(r: ScoutNoteRahmen, s: ScoutNoteEingabe): ScoutNote | null {
  if (s.wissen < 20) return null;
  const mitte = scoutNotePunkte(r, s, 0.5);
  const schlecht = scoreToScoutGrade(scoutNotePunkte(r, s, 0));
  const gut = scoreToScoutGrade(scoutNotePunkte(r, s, 1));
  const eng = scoutNotePunkte(r, s, 1) - scoutNotePunkte(r, s, 0) <= 12;
  const stufe = scoreToScoutGrade(eng ? mitte : scoutNotePunkte(r, s, 1));
  const text = eng ? stufe.label : gut.whole === schlecht.whole ? String(gut.whole) : `${gut.whole}–${schlecht.whole}`;

  // Farbe: bei einer Notenspanne die Mitte ihrer ganzen Noten.
  const farbe = eng || gut.whole === schlecht.whole ? stufe.whole : Math.round((gut.whole + schlecht.whole) / 2);
  const punkte = eng ? mitte : Math.round((scoutNotePunkte(r, s, 0) + scoutNotePunkte(r, s, 1)) * 5) / 10;

  const t = teile(r, s, 0.5);
  const zuTeuer = (s.gehalt.von + s.gehalt.bis) / 2 > r.gehaltDeckel + 1;
  // Die Reihenfolge zählt: das Erste steht im Satz neben dem Wort.
  const hebt: string[] = [];
  const drueckt: string[] = [];
  if (zuTeuer) drueckt.push("für uns zu teuer");
  if (!s.soeldner && s.gemieden) drueckt.push("von einer Rasse, die wir meiden");
  if (!zuTeuer && t.preis >= 0.65) hebt.push(t.preis >= 0.8 ? "sehr günstig für die Leistung" : "günstig für die Leistung");
  if (t.staerke >= 0.85) hebt.push("sehr stark");
  else if (t.staerke <= 0.35) drueckt.push("schwach im Vergleich");
  // „teuer für die Leistung“ nur, wenn der Preis über der Leistung liegt; ein Star, der hält, was er kostet, ist bloß „teuer“.
  if (!zuTeuer && t.preis <= 0.4) drueckt.push(t.preisRang - t.staerke >= 0.1 ? "teuer für die Leistung" : "teuer");
  if (t.jugend > 0.5 && t.decke >= 0.75) hebt.push("mit viel Zukunft");
  if (s.alter != null && s.alter >= 32) drueckt.push(`schon ${s.alter} Jahre alt`);
  if (t.bedarf != null && t.bedarf >= 0.5) hebt.push(`Verstärkung in ${t.besser} Disziplinen`);
  else if (t.bedarf != null && t.bedarf <= 0.15) drueckt.push("für uns kaum eine Verstärkung");
  if ((s.fit ?? 0) >= 6) hebt.push("gut für die Kabine");
  else if ((s.fit ?? 0) <= -6) drueckt.push("schlecht für die Kabine");
  if (s.bevorzugt) hebt.push("unsere Art von Spieler");

  // WORT UND NOTE AUS EINER RECHNUNG (Koordinator, 22.12.): das Wort nennt die Rolle, der Satz den Grund, die Farbe folgt der Note.
  const talent = s.alter != null && s.alter <= 23 && t.decke - t.staerke >= 0.12;
  const wort = talent ? "Talent" : t.staerke >= 0.85 ? "Stammspieler" : s.beste != null && s.beste >= r.spezialist ? "Spezialist" : t.staerke < 0.35 ? "Kaderfüller" : "Ergänzung";
  const ton: ScoutUrteilTon = farbe >= 5 ? "nein" : farbe === 4 ? "warn" : farbe === 3 ? "neutral" : talent ? "talent" : "gut";
  const grund = [hebt.slice(0, 2).join(" und "), drueckt[0]].filter(Boolean).join(", aber ") || "solide, nichts sticht heraus";
  const satz = `${grund.charAt(0).toUpperCase()}${grund.slice(1)}.${s.wissen < 45 ? " Noch unsicher." : ""}`;
  if (s.wissen < 45) drueckt.push("noch wenig gesehen");
  return { text, stufe: farbe, punkte, hebt, drueckt, wort, ton, satz };
}

/** Der Hinweis beim Überfahren. */
export function scoutNoteHinweis(n: ScoutNote): string {
  return [n.hebt.length ? `▲ ${n.hebt.join(", ")}` : "", n.drueckt.length ? `▼ ${n.drueckt.join(", ")}` : ""].filter(Boolean).join("\n") || "Guter Durchschnitt, nichts sticht heraus.";
}
