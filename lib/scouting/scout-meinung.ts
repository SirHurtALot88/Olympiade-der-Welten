/**
 * DIE SCOUT-MEINUNG (24.12.): Rat, drei Absätze (auf dem Platz, in der Kabine, Geld und Zukunft) und eine Kurzfassung für die Tabelle.
 * Kein Textmodell zur Laufzeit: feste Satz-Bausteine, echte Werte. EINE Funktion für Reiter „Bericht“, Scout-Mappe, Hover und Spielerbericht.
 *
 * REIN: keine Zufallszahl (die Fassung folgt dem Hash der Spieler-ID), nur Werte, die der Scout sehen darf. Der Aufrufer gibt Begriff (ab 40 %
 * Wissen) und Beiwort (erst bei 100 %) gar nicht erst herein (`scout-begruendung.ts`); Werte fremder Spieler kommen als Spanne.
 */
import { pronomen, type PronomenKey } from "@/lib/text/pronomen";

type Spanne = { von: number; bis: number };

export type MeinungSpieler = {
  id: string;
  name: string;
  g: PronomenKey;
  alter: number | null;
  wissen: number;
  soeldner: boolean;
  fit: number | null;
  /** Erst ab 40 % Wissen gesetzt. */
  begriff: string | null;
  /** Erst bei 100 % Wissen gesetzt. */
  beiwort: string | null;
  staerke: Spanne | null;
  potenzial: Spanne | null;
  gehalt: Spanne;
  /** `preis`: Preis-Leistung aus derselben Note, damit der Rat nicht „zu teuer“ sagt, wo die Note „günstig“ sagt. */
  note: { stufe: number; preis?: { farbe: string } } | null;
  disz: ReadonlyArray<{ id: string; name: string; kategorie: string; wert: Spanne }>;
  /** Name des Teams, das ihn im laufenden Draft geholt hat. */
  weg: string | null;
  /** Bekannte im eigenen Kader, nur bei voll gescoutetem Spieler; die deutlichste zuerst. */
  bekannte?: ReadonlyArray<{ name: string; freund: boolean; stark: boolean }>;
};

export type MeinungTeam = {
  /** Eigener Kader mit den genauen Disziplinwerten. */
  kader: ReadonlyArray<{ name: string; begriff: string | null; werte: Readonly<Record<string, number>> }>;
  /** Startplätze je Disziplin. */
  plaetze: Readonly<Record<string, number>>;
  /** Restgehalt in C; `null` = es gibt keinen Gehaltsrahmen. */
  rest: number | null;
  /** Offene Plätze bis zum Kaderziel (er eingerechnet). */
  offen: number;
};

export type ScoutMeinung = { rat: string; absaetze: string[]; kurz: string };

export const MEINUNG_KURZ_MAX = 85;

const WORT = ["null", "einer", "zwei", "drei", "vier", "fünf", "sechs", "sieben", "acht", "neun", "zehn", "elf", "zwölf"];
const zahl = (n: number) => (n >= 0 && n <= 12 ? WORT[n]! : String(n));

/** Vorwort je Disziplin; alles Übrige heißt „im <Name>“. */
const IM: Readonly<Record<string, string>> = { "i-spy": "in I Spy", "takeshis-castle": "in Takeshi", staffel: "in der Staffel", eiskunstlauf: "im Eiskunstlauf" };
const NAME: Readonly<Record<string, string>> = { eiskunstlauf: "Eiskunstlauf" };

/** „im Schach, Tennis und in I Spy“. */
function imListe(ds: ReadonlyArray<{ id: string; name: string }>): string {
  const im = ds.filter((d) => (IM[d.id] ?? "im").startsWith("im"));
  const teile = [...im.map((d, i) => (i ? "" : "im ") + (NAME[d.id] ?? d.name)), ...ds.filter((d) => !im.includes(d)).map((d) => IM[d.id]!)];
  return teile.length < 2 ? teile[0]! : `${teile.slice(0, -1).join(", ")} und ${teile.at(-1)}`;
}

type Charakter = readonly [ton: -1 | 0 | 1, weiblich: string | null, mehrzahl: string | null, fassungen: readonly string[]];

/** Charakter: Ton (1 gut, 0 neutral, -1 schwierig für die Kabine), weibliche Form, Mehrzahl, Fassungen. {er}/{Er}/{ihn}/{ihm} = Fürwort. */
export const CHARAKTER: Readonly<Record<string, Charakter>> = {
  "Unauffällig": [0, null, null, ["Ärger macht {er} keinen, vom Wesen her fällt {er} kaum auf.", "{Er} ist ruhig und unauffällig, in der Kabine ändert sich nichts."]],
  Musterprofi: [1, "Musterprofi", "Musterprofis", ["{Er} ist ein *Musterprofi*: arbeitet hart und hält sich an die Regeln.", "Um {ihn} muss sich keiner kümmern, {er} ist ein *Musterprofi*."]],
  Perfektionist: [1, "Perfektionistin", "Perfektionisten", ["{Er} ist *Perfektionist*: verlangt viel von sich und genauso viel von allen anderen.", "Halbe Sachen macht {er} nicht. {Er} ist *Perfektionist* und erwartet das auch von den anderen."]],
  Ehrgeizling: [0, "Ehrgeizling", "Ehrgeizlinge", ["{Er} ist ein *Ehrgeizling*: will nach oben, zur Not auch ohne uns.", "Als *Ehrgeizling* gibt {er} alles, solange es für {ihn} vorangeht."]],
  "Anführer": [1, "Anführerin", "Anführer", ["{Er} ist *Anführer*: geht voran, und die anderen ziehen mit.", "Wenn es eng wird, hören alle auf {ihn}. {Er} ist ein echter *Anführer*."]],
  Mannschaftsspieler: [1, "Mannschaftsspielerin", "Mannschaftsspieler", ["{Er} ist *Mannschaftsspieler*: hilft den anderen und stellt sich selbst hinten an.", "In der Kabine tut {er} uns gut, {er} ist ein echter *Mannschaftsspieler*."]],
  "Treue Seele": [1, "Treue Seele", "treue Seelen", ["{Er} ist eine *treue Seele*: Wer {ihn} holt, hat {ihn} lange.", "Auf {ihn} ist Verlass, {er} ist eine *treue Seele* und läuft nicht gleich weg."]],
  "Söldner": [-1, "Söldnerin", "Söldner", ["{Er} ist *Söldner*: kommt wegen des Geldes, nicht wegen uns.", "Treue darfst du nicht erwarten. {Er} ist *Söldner* und geht dahin, wo es mehr gibt."]],
  Egomane: [-1, "Egomanin", "Egomanen", ["{Er} ist ein *Egomane*: Für die Kollegen hat {er} wenig übrig.", "{Er} denkt zuerst an sich. So ein *Egomane* kostet in der Kabine Nerven."]],
  Rampensau: [0, "Rampensau", "Rampensäue", ["{Er} ist eine *Rampensau*: liebt das Publikum mehr als das Training.", "Vor Publikum blüht {er} auf, im Training eher nicht. Eine echte *Rampensau*."]],
  "Nörgler": [-1, "Nörglerin", "Nörgler", ["{Er} ist ein *Nörgler*: meckert viel und zieht andere mit runter.", "Leicht wird es mit {ihm} nicht, {er} ist als *Nörgler* bekannt."]],
  Hitzkopf: [-1, "Hitzkopf", "Hitzköpfe", ["Ruhiger wird es mit {ihm} nicht: {Er} ist ein *Hitzkopf*.", "{Er} ist ein *Hitzkopf*. Rechne mit Fouls und lauten Worten."]],
  Eisblock: [1, "Eisblock", "Eisblöcke", ["{Er} ist ein *Eisblock*: Druck macht {ihm} nichts aus.", "Nichts bringt {ihn} aus der Ruhe, {er} ist ein *Eisblock*."]],
  Unbeugsamer: [1, "Unbeugsame", "Unbeugsame", ["Aufgeben kennt {er} nicht, {er} ist ein *Unbeugsamer*.", "{Er} ist ein *Unbeugsamer*: beißt sich auch durch schlechte Tage."]],
  Hasardeur: [-1, "Hasardeurin", "Hasardeure", ["{Er} ist ein *Hasardeur*: Mal geht es gut, mal geht es richtig schief.", "Mit {ihm} wird es nie langweilig, {er} ist ein *Hasardeur*."]],
  Schlitzohr: [0, "Schlitzohr", "Schlitzohren", ["{Er} ist ein *Schlitzohr*: nicht immer fair, aber oft einen Schritt voraus.", "Die Regeln legt {er} gern zu {seinen} Gunsten aus, ein echtes *Schlitzohr*."]],
  Sportsmann: [1, "Sportsfrau", "faire Sportler", ["{Er} ist ein *Sportsmann*: fair, ruhig und ohne Skandale.", "Karten und Ärger gibt es mit {ihm} kaum, {er} ist ein *Sportsmann*."]],
  Frohnatur: [1, "Frohnatur", "Frohnaturen", ["{Er} ist eine *Frohnatur* und hebt die Laune der ganzen Truppe.", "Schlechte Stimmung kennt {er} nicht, {er} ist eine *Frohnatur*."]],
  Schlendrian: [-1, "Schlendrian", "Schlendriane", ["{Er} ist ein *Schlendrian*: Im Training musst du {ihn} antreiben.", "Fleiß ist nicht {seins}. Wer so einen *Schlendrian* holt, muss dranbleiben."]],
  Zauderer: [-1, "Zauderin", "Zauderer", ["{Er} ist ein *Zauderer*: Wenn es eng wird, wackelt {er}.", "In großen Momenten zögert {er}, ein echter *Zauderer*."]],
  "Einzelgänger": [0, "Einzelgängerin", "Einzelgänger", ["{Er} ist *Einzelgänger*: macht {seine} Arbeit und bleibt lieber für sich.", "Große Worte gibt es von {ihm} nicht, {er} ist *Einzelgänger*."]],
};

/** Beiwort (erst voll gescoutet): Ton und Satzteil nach „Dazu“/„Dafür“/„Leider“, der mit dem Verb beginnt; bei Ton 0 ein ganzer Satz. */
export const BEIWORT: Readonly<Record<string, readonly [ton: -1 | 0 | 1, text: string]>> = {
  hitzig: [-1, "geht {er} schnell hoch"], sanft: [0, "Im Kampf ist {er} fast zu brav."], "fleißig": [1, "arbeitet {er} hart an sich"], "lässig": [-1, "nimmt {er} das Training locker"],
  ehrgeizig: [1, "will {er} nach oben"], "genügsam": [-1, "ist {er} schnell zufrieden"], nervenstark: [1, "wackelt {er} nicht, wenn es eng wird"], "nervös": [-1, "wird {er} unter Druck nervös"],
  fair: [1, "spielt {er} sauber"], dreckig: [-1, "spielt {er} gern unsauber"], treu: [1, "bleibt {er} einem Klub treu"], wechselwillig: [-1, "schielt {er} schnell nach anderen Klubs"],
  teamdienlich: [1, "hilft {er} den anderen"], eigensinnig: [-1, "macht {er} oft {sein} eigenes Ding"], laut: [0, "Man hört {ihn} immer als Erstes."], scheu: [0, "Viel reden wird {er} nicht."],
  "führungsstark": [1, "geht {er} voran"], "Mitläufer": [0, "Führen will {er} nicht."],
};

export const SCHWERPUNKT_WORT: Readonly<Record<string, string>> = { power: "den Kampf", speed: "das Tempo", mental: "den Kopf", social: "die Bühne" };

const mitte = (w: Spanne) => (w.von + w.bis) / 2;
const gross = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
const hash = (t: string) => [...t].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0, 7);
const liste = (x: readonly string[]) => (x.length < 2 ? x[0]! : `${x.slice(0, -1).join(", ")} und ${x.at(-1)}`);

type Disz = MeinungSpieler["disz"][number] & { m: number; k: number; bester: number; von: number; platz: number; bis: number; vor: number; verdraengt: string | null };

/** Alle Fakten, aus denen Sätze werden. Jeder Satz unten benutzt nur dieses Objekt. */
function fakten(s: MeinungSpieler, team: MeinungTeam) {
  const d: Disz[] = s.disz.map((x) => {
    const eigen = team.kader.map((k) => ({ n: k.name, v: Math.round(k.werte[x.id] ?? 0) })).sort((a, b) => b.v - a.v);
    const k = team.plaetze[x.id] ?? 0;
    const bester = eigen[0]?.v ?? 0;
    const w = x.wert;
    return {
      ...x,
      m: mitte(w),
      k,
      bester,
      verdraengt: eigen[k - 1]?.n ?? null,
      von: 1 + eigen.filter((e) => e.v > w.bis).length,
      platz: 1 + eigen.filter((e) => e.v > mitte(w)).length,
      bis: 1 + eigen.filter((e) => e.v > w.von).length,
      vor: mitte(w) - bester,
    };
  });
  const erste = d.filter((x) => x.bis === 1).sort((a, b) => b.vor - a.vor || b.m - a.m);
  const stamm = d.filter((x) => x.platz <= x.k);
  const duenn = erste.filter((x) => x.vor >= 10 && x.bester < 51);
  const opfer = new Map<string, number>();
  for (const x of stamm) if (x.verdraengt) opfer.set(x.verdraengt, (opfer.get(x.verdraengt) ?? 0) + 1);
  const [opferName, opferZahl] = [...opfer.entries()].sort((a, b) => b[1] - a[1])[0] ?? [null, 0];
  const luft = s.potenzial && s.staerke ? mitte(s.potenzial) - mitte(s.staerke) : 0;
  const gehalt = mitte(s.gehalt);
  // Ohne Rahmen kein Urteil übers Geld; liegt der Kader schon darüber, ist jedes Gehalt zu viel.
  const anteil = team.rest == null ? null : team.rest > 0 ? gehalt / team.rest : 99;
  const danach = team.rest == null ? 0 : (team.rest - gehalt) / Math.max(1, team.offen - 1);
  return {
    d,
    erste,
    stamm,
    duenn,
    opferName,
    opferZahl,
    luft,
    gehalt,
    anteil,
    danach,
    beste: [...d].sort((a, b) => b.m - a.m)[0]!,
    sicherheit: s.wissen < 20 ? 0 : s.wissen < 45 ? 1 : s.wissen < 80 ? 2 : 3,
  };
}

type Fakten = ReturnType<typeof fakten>;

/** Bereich, wenn mindestens zwei Drittel seiner ersten Plätze dort liegen (sonst `null`). */
function schwerpunkt(erste: readonly Disz[]): string | null {
  const z = new Map<string, number>();
  for (const x of erste) z.set(x.kategorie, (z.get(x.kategorie) ?? 0) + 1);
  const [b, n] = [...z.entries()].sort((a, c) => c[1] - a[1])[0] ?? [null, 0];
  return n >= erste.length * 0.66 ? b : null;
}

/** RAT: die erste passende Zeile gewinnt. */
function ratFuer(s: MeinungSpieler, f: Fakten): string {
  const p = pronomen(s.g);
  const n = s.note?.stufe ?? 0;
  const alter = s.alter ?? 27;
  const alt = alter >= 32;
  const talent = alter <= 23 && f.luft >= 15;
  const spitze = f.erste.find((x) => x.m >= 57);
  const anteil = f.anteil ?? 0;
  if (s.weg) return "Vergeben.";
  if (f.sicherheit === 0) return "Erst einmal ansehen.";
  if (anteil > 1 && (s.note?.preis?.farbe === "blau" || s.note?.preis?.farbe === "gruen")) return n <= 2 ? "Stark und günstig, aber kein Gehalt frei." : "Günstig, aber kein Gehalt frei.";
  if (anteil > 1) return n && n <= 2 ? "Stark, aber zu teuer für uns." : "Zu teuer für uns.";
  if (f.sicherheit === 1) return n <= 2 ? "Unbedingt weiter scouten." : n === 3 || talent ? "Noch nicht holen, erst fertig scouten." : "Eher nichts für uns.";
  if (n >= 5) return spitze ? "Nur als Spezialist holen." : "Lass die Finger davon.";
  const eng = f.erste.length <= 4 ? schwerpunkt(f.erste) : null;
  if (n === 4) return eng ? `Nur für ${SCHWERPUNKT_WORT[eng]} holen.` : talent ? "Nur mit viel Geduld holen." : spitze ? "Nur für einzelne Disziplinen holen." : "Nur, wenn nichts Besseres da ist.";
  if (n === 1 && !alt) return anteil >= 0.4 ? `Holen, auch wenn ${p.er} teuer ist.` : "Klar holen.";
  if (n <= 2 && anteil >= 0.6) return "Holen, wenn Geld da ist.";
  if (alt) return "Nur für sofort holen.";
  if (talent && f.erste.length <= 1) return "Auf Zeit holen.";
  if (eng) return `Für ${SCHWERPUNKT_WORT[eng]} holen.`;
  return n === 2 ? "Klar holen." : "Gut für die Breite.";
}

/** „Er wäre sofort …“ nach einem Vorsatz: Verb nach vorn. */
function rolleKlein(t: string, p: { er: string }): string {
  const m = new RegExp(`^${gross(p.er)} (wäre|käme) `).exec(t);
  if (m) return `${m[1]} ${p.er} ${t.slice(m[0].length)}`;
  const v = /^(.*?) (wäre|hilft|helfen würde|kommt) (er|sie|es)( uns)? (.*)$/.exec(t);
  if (!v) return t.charAt(0).toLowerCase() + t.slice(1);
  if (v[2] === "helfen würde") return `würde ${v[3]} uns sofort helfen: ${v[5]!.replace(/, da .*$/, "")}.`.replace("..", ".");
  const vorn = v[1]!.replace(/^Sofort$/, "sofort").replace(/^(In|Im|Am|Heute)\b/, (x) => x.toLowerCase());
  return `${v[2]} ${v[3]}${v[4] ?? ""} ${vorn} ${v[5]}`;
}

export function scoutMeinung(s: MeinungSpieler, team: MeinungTeam): ScoutMeinung {
  const p = pronomen(s.g);
  const f = fakten(s, team);
  const h = hash(s.id);
  const nimm = <T,>(auswahl: readonly T[], salz: number): T => auswahl[(h >>> salz) % auswahl.length]!;
  const fuell = (t: string) =>
    t
      .replaceAll("{er}", p.er)
      .replaceAll("{Er}", p.Er)
      .replaceAll("{ihn}", p.ihn)
      .replaceAll("{ihm}", p.ihm)
      .replaceAll("{seinen}", p.sein("en"))
      .replaceAll("{seine}", p.sein("e"))
      .replaceAll("{seins}", `${p.sein("e")} Sache`)
      .replaceAll("{sein}", p.sein());
  const rat = ratFuer(s, f);
  if (f.sicherheit === 0) return { rat, absaetze: [`Von ${s.name} habe ich erst ein paar Szenen gesehen. Für ein Urteil reicht das nicht.`], kurz: "Zu wenig gesehen für ein Urteil." };
  if (s.weg) {
    const wo = f.erste.length >= 4 ? `In ${zahl(f.erste.length)} Disziplinen` : f.erste.length ? gross(imListe(f.erste)) : null;
    const satz = wo ? `${wo} wäre ${p.er} ${p.bester} gewesen.` : `Ganz vorn wäre ${p.er} bei uns nirgends gewesen.`;
    return { rat, absaetze: [satz, `Jetzt spielt ${p.er} bei ${s.weg}.`], kurz: kuerze(satz) };
  }

  // 1. AUF DEM PLATZ: Rolle, dann der wichtigste Zusatz.
  const n = f.erste.length;
  const zeige = f.erste.slice(0, 3);
  const vorsatz = f.sicherheit === 1 ? "Nach dem, was ich gesehen habe, " : "";
  let rolle: string;
  let kurzRolle: string;
  const zweite = f.d.filter((x) => x.platz <= Math.min(3, x.k)).sort((a, b) => a.bis - b.bis || b.m - a.m);
  if (n >= 4) {
    rolle = nimm([`In ${zahl(n)} Disziplinen wäre ${p.er} auf der Stelle ${p.bester}.`, `${p.Er} wäre sofort in ${zahl(n)} Disziplinen ${p.bester}.`], 1);
    if (n >= 18) rolle = `${p.Er} wäre auf der Stelle fast überall ${p.bester}.`;
    kurzRolle = n >= 18 ? `Fast überall sofort ${p.bester}.` : `In ${zahl(n)} Disziplinen sofort ${p.bester}.`;
  } else if (n) {
    rolle = nimm([`${gross(imListe(zeige))} wäre ${p.er} sofort ${p.bester}.`, `Sofort helfen würde ${p.er} uns ${imListe(zeige)}, da wäre ${p.er} ${p.bester}.`], 1);
    kurzRolle = `${gross(imListe(zeige))} sofort ${p.bester}.`;
  } else if (zweite.length) {
    const x = zweite[0]!;
    const ort = gross(imListe([x]));
    const breit = x.bis - x.von > 2;
    const pl = x.von === x.bis ? `unsere Nummer ${x.platz}` : `auf Platz ${x.von} bis ${x.bis}`;
    if (x.von !== x.bis) {
      rolle = breit ? `Wo ${p.er} uns sicher hilft, kann ich noch nicht sagen, am ehesten ${imListe([x])}.` : `Am ehesten hilft ${p.er} uns ${imListe([x])}, dort wohl ${pl}.`;
      kurzRolle = breit ? `Am ehesten ${imListe([x])} eine Hilfe.` : `${ort} wohl ${pl}.`;
    } else {
      rolle = `${ort} wäre ${p.er} gleich ${pl}, ganz vorn aber noch nirgends.`;
      kurzRolle = `${ort} gleich ${pl}.`;
    }
  } else {
    rolle = f.stamm.length ? `${p.Er} käme bei uns in ${zahl(f.stamm.length)} Disziplinen zum Einsatz, vorn wäre ${p.er} nirgends.` : `Heute kommt ${p.er} bei uns an keinem vorbei.`;
    kurzRolle = f.stamm.length ? "Füllt Plätze, führt aber nirgends." : "Kommt heute an keinem von uns vorbei.";
  }
  const schwer = schwerpunkt(f.erste);
  const zusatz: string[] = [];
  if (f.duenn.length) {
    const wo = imListe(f.duenn.slice(0, 2));
    zusatz.push(nimm([`Am meisten hilft ${p.er} da, wo wir dünn sind: ${gross(wo)} kommt keiner von uns an ${p.ihn} heran.`, `${gross(wo)} sind wir dünn, genau da ist ${p.er} stark.`], 3));
  } else if (n >= 4) zusatz.push(schwer ? `Vor allem für ${SCHWERPUNKT_WORT[schwer]} wäre ${p.er} ein Gewinn.` : `Am stärksten ist ${p.er} ${imListe([f.beste])}.`);
  if (f.sicherheit > 1) {
    const voll = f.stamm.length;
    if (voll <= n + 1 || voll <= 4) zusatz.push(`Sonst sitzt ${p.er} auf der Bank.`);
    else if (f.opferZahl >= 5 && (h >>> 7) % 3 === 0) zusatz.push(`${f.opferName} müsste dafür öfter zusehen.`);
    else zusatz.push(voll === 20 ? `Aufstellen würde ich ${p.ihn} überall.` : voll >= 14 ? `Insgesamt spielt ${p.er} in ${zahl(voll)} von 20 Disziplinen mit.` : `Aufstellen würde ich ${p.ihn} in ${zahl(voll)} von 20 Disziplinen.`);
  }
  let eins = [vorsatz && !rolle.startsWith("Wo ") ? vorsatz + rolleKlein(rolle, p) : rolle, ...zusatz.slice(0, 2)].join(" ");
  if (s.g === "n") eins = eins.replace(/\b[Ee]s\b/, s.name); // Wesen: zuerst der Name, danach „es“

  // 2. IN DER KABINE: Charakter (ab 40 %), Vergleich mit dem Kader, Beiwort (voll gescoutet), Bekannte, Fit.
  const zwei: string[] = [];
  let kurzKabine: string | null = null;
  let ton = 0;
  const fit = s.fit ?? 0;
  if (s.wissen >= 40) {
    const [cTon, cF, cM, cT] = CHARAKTER[s.begriff ?? ""] ?? CHARAKTER["Unauffällig"]!;
    ton = cTon;
    const begriff = s.begriff ?? "Unauffällig";
    let t = fuell(nimm(s.g === "n" ? cT.filter((x) => !/(uf|Um) \{ihn\}/.test(x)) : cT, 5));
    if (s.g === "f" && cF) {
      t = t
        .replace(new RegExp(`(ist ein echter|ist ein|ein echter|so einen|ein) \\*${begriff}\\*`), (_, a: string) => {
          const form: Record<string, string> = { "ist ein echter": "ist eine echte", "ist ein": "ist eine", "ein echter": "eine echte", "so einen": "so eine", ein: "eine" };
          return `${/in$|frau$|Unbeugsame$/.test(cF) ? form[a] : a} *${cF}*`;
        })
        .replace(`*${begriff}*`, `*${cF}*`);
    }
    const gleiche = team.kader.filter((k) => k.begriff === s.begriff).map((k) => k.name);
    if (cM && gleiche.length >= 2) t += cTon < 0 ? ` Davon haben wir mit ${liste(gleiche)} schon ${zahl(gleiche.length)}.` : ` ${gross(cM)} haben wir mit ${liste(gleiche)} schon ${zahl(gleiche.length)}.`;
    else if (cM && gleiche.length === 1) t += ` Mit ${gleiche[0]} haben wir schon so jemanden.`;
    else if (cTon > 0 && (h >>> 9) % 2 === 0) t += " So jemanden haben wir noch nicht.";
    zwei.push(t);
    const form = s.g === "f" && cF ? cF : begriff;
    const wort = `${/in$|frau$|Unbeugsame$|Seele$|Frohnatur$/.test(form) ? "eine" : "ein"} ${form.replace("Treue", "treue")}`;
    kurzKabine = cTon > 0 ? `${gross(wort)}.` : cTon < 0 ? (gleiche.length >= 2 ? `${form} Nummer ${zahl(gleiche.length + 1)}.` : `Aber ${wort}.`) : null;
    const beiwort = s.wissen >= 100 && s.beiwort ? BEIWORT[s.beiwort] : undefined;
    if (beiwort) {
      const [bTon, bt] = beiwort;
      zwei.push(bTon ? `${bTon * cTon < 0 ? (bTon > 0 ? "Dafür" : "Leider") : bTon < 0 && !cTon ? "Leider" : "Dazu"} ${fuell(bt)}.` : fuell(bt));
      if (bTon > 0) ton = Math.max(ton, 0);
    }
  } else if (s.soeldner) zwei.push(`${p.Er} kommt wegen des Geldes, nicht wegen uns. Mehr weiß ich über ${p.sein("en")} Charakter noch nicht.`);
  else zwei.push(`Wie ${p.er} als Typ ist, kann ich noch nicht sagen.`);
  const bekannt = s.wissen >= 100 ? s.bekannte?.[0] : undefined;
  if (bekannt) zwei.push(bekannt.freund ? `Mit ${bekannt.name} versteht ${p.er} sich ${bekannt.stark ? "bestens" : "gut"}.` : `Mit ${bekannt.name} ${bekannt.stark ? "liegt" : "hakt"} es ${bekannt.stark ? "im Argen" : "etwas"}.`);
  if (s.soeldner && fit > -6 && s.wissen >= 40 && s.begriff !== "Söldner") zwei.push(`Kommen würde ${p.er}, wenn das Geld stimmt.`);
  if (s.soeldner && fit <= -6) zwei.push(`Zu unserem Team passt ${p.er} schlecht, kommen würde ${p.er} trotzdem.`);
  else if (!s.soeldner && fit >= 12) zwei.push(ton < 0 ? `Trotzdem passt ${p.er} bestens zu uns.` : `Zu uns passt ${p.er} bestens.`);
  else if (!s.soeldner && fit >= 6 && zwei.length < 3) zwei.push(ton < 0 ? `Trotzdem passt ${p.er} gut zu uns.` : `Zu uns passt ${p.er} gut.`);
  else if (!s.soeldner && fit <= -6) zwei.push(`Zu unserem Team passt ${p.er} schlecht.`);

  // 3. GELD UND ZUKUNFT.
  const a = f.anteil;
  const drei: string[] = [];
  const teil = a == null ? "" : a < 0.28 ? "ein Viertel" : a < 0.38 ? "ein Drittel" : a < 0.47 ? "fast die Hälfte" : a < 0.54 ? "die Hälfte" : a < 0.62 ? "gut die Hälfte" : a < 0.71 ? "zwei Drittel" : a < 0.82 ? "drei Viertel" : "fast alles";
  const nachIhm = team.offen - 1;
  const uebrig = nachIhm === 1 ? "den letzten Platz" : `die letzten ${zahl(nachIhm)} Plätze`;
  if (a != null && team.rest != null) {
    if (team.rest <= 0) drei.push("Wir liegen schon über dem empfohlenen Gehalt.");
    else if (a > 1) drei.push(`${p.Er} will ${s.gehalt.von > team.rest ? "" : "wohl "}mehr Gehalt, als wir überhaupt noch übrig haben.`);
    else if (a < 0.1) drei.push(`${p.Er} kostet fast nichts.`);
    else if (f.gehalt <= team.rest / Math.max(1, team.offen)) drei.push(nimm(["Das Gehalt passt locker ins Budget.", `Beim Gehalt tut ${p.er} uns nicht weh.`], 4));
    else {
      const rest = nachIhm < 1 ? "" : f.danach < 1.6 ? ` Für ${uebrig} reicht es dann kaum noch.` : f.danach < 2.7 ? (nachIhm === 1 ? " Danach muss der letzte Platz billig werden." : ` Danach müssen ${uebrig} billig werden.`) : "";
      drei.push(`${p.Er} kostet ${teil} von dem Gehalt, das uns noch bleibt.${rest}`);
    }
  }
  const alter = s.alter;
  if (alter != null) {
    if (alter >= 36) drei.push(`Mit ${alter} ist das nur etwas für diese Saison.`);
    else if (alter >= 32) drei.push(`Mit ${alter} wird ${p.er} kaum noch besser, ${nimm(["das lohnt sich nur, wenn wir jetzt gewinnen wollen", `für später planen können wir mit ${p.ihm} nicht`], 6)}.`);
    else if (alter <= 23 && f.luft >= 28 && (s.note?.stufe ?? 0) >= 5) drei.push(`Zukunft hätte ${p.er}, aber der Weg dahin ist mir zu weit.`);
    else if (alter <= 23 && f.luft >= 28) drei.push(`Mit ${alter} kann ${p.er} noch richtig groß werden.`);
    else if (alter <= 25 && f.luft >= 12) drei.push(`Mit ${alter} hat ${p.er} noch Luft nach oben.`);
    else if (alter <= 25 && f.luft < 12 && f.sicherheit > 1) drei.push(`Viel besser wird ${p.er} nicht mehr, obwohl ${p.er} erst ${alter} ist.`);
    else if (alter <= 29) drei.push(`Mit ${alter} ist ${p.er} im besten Alter.`);
  }
  // Schlechte Note trotz erster Plätze (oder umgekehrt): den Grund aussprechen.
  if ((s.note?.stufe ?? 0) >= 4 && f.sicherheit > 1 && (a ?? 0) <= 1) drei.push((a ?? 0) >= 0.2 ? "Für das Geld ist mir das zu wenig." : `Insgesamt ist ${p.er} für uns ${(alter ?? 30) <= 23 ? "noch " : ""}zu schwach.`);
  if (f.sicherheit === 1) drei.push(`Um sicher zu sein, muss ich ${p.ihn} noch öfter sehen.`);

  // KURZ (Tabelle): Rolle plus das Auffälligste.
  const kurzMehr = [
    a != null && a > 1 ? "Kostet mehr, als wir haben." : a != null && a >= 0.47 ? `Kostet ${teil} vom Restgehalt.` : null,
    alter != null && alter >= 32 ? `Schon ${alter}.` : null,
    kurzKabine,
    f.duenn.length && n > 1 && n < 10 ? "Hilft, wo wir dünn sind." : null,
    alter != null && alter <= 23 && f.luft >= 28 && (s.note?.stufe ?? 0) < 5 ? "Kann groß werden." : null,
  ].filter((x): x is string => Boolean(x));
  let kurz = kurzRolle;
  for (const x of kurzMehr) if (`${kurz} ${x}`.length <= 78) kurz += ` ${x}`;
  return { rat, absaetze: [eins, zwei.join(" "), drei.join(" ")].filter(Boolean), kurz: kuerze(kurz) };
}

/** Sicherheitsnetz für sehr lange Disziplinlisten: nie mehr als `MEINUNG_KURZ_MAX` Zeichen. */
function kuerze(t: string): string {
  if (t.length <= MEINUNG_KURZ_MAX) return t;
  const bis = t.lastIndexOf(" ", MEINUNG_KURZ_MAX - 2);
  return `${t.slice(0, bis).replace(/[.,;]$/, "")} …`;
}
