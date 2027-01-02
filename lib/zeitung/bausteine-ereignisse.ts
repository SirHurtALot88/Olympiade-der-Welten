/**
 * DIE EREIGNISSE (26.12., Gesamtkonzept Etappe 1, Paket P9). Nur in Spielen mit Saisonkalender (`Saison.auswahlNeu`).
 *
 * Chris: die Zeitung soll über wichtige Dinge und Sensationen berichten. Diese Bausteine melden nur, wenn wirklich etwas
 * passiert ist:
 *   K01 Sensation, K02 Absturz (`lib/season/sensation.ts`), K03 Fortsetzung (greift eine frühere Ausgabe auf),
 *   K04 öffentliche Antwort auf einen Brief, K05 Revanche, K06 gegen den alten Klub, K07 Freunde auf zwei Seiten,
 *   K08 Serie eines Spielers, K09 Ansage vor dem Spieltag (`lib/ansage/ansage.ts`), H0 Herausforderungen, K10 Managerwechsel mitten in der Saison (Manager-Karussell),
 *   K11 eigenes Derby, K12 eigene Verletzte, K13 eigene Zugaenge (Klubs der Menschen).
 *
 * Privat bleibt privat: aus dem Ereignisbuch nur die Antworten, die der Brief selbst als öffentlich beschreibt; Freunde nur
 * aus der bekannten Vorgeschichte; bei Sensation und Absturz nie der Rang nach Werten, nur eine grobe Stufe (Nebel).
 */
import { spanneDativ } from "@/lib/verletzung/verletzungs-spanne";
import type { TransferHistoryEntry } from "@/lib/data/olyDataTypes";
import type { GameState } from "@/lib/data/olyDataTypes";
import { einordneSpieler } from "@/lib/zeitung/einordnung";
import { festeWechsel, klubAnzeige } from "@/lib/zeitung/wechsel";
import { SENSATION_POINTE, sensationEinordnung, sensationLage, sensationPapier, sensationPp, sensationTitel, type SensationWerte } from "@/lib/zeitung/sport-saetze";
import { saisonNummer, spieltagNummer } from "@/lib/foundation/transfer-window-zuordnung";
import { ansageEintraege, ansageErgebnis } from "@/lib/ansage/ansage";
import { herausforderungen } from "@/lib/herausforderung/herausforderung";
import { startBeziehungPaare } from "@/lib/beziehungen/spieler-beziehungen";
import { WIEDERSEHEN_TEIL, wiedersehenLage } from "@/lib/klub/wiedersehen";
import { menschenTeilAktiv } from "@/lib/resolve/menschen-regel";
import type { ManagerEntlassungsGrund } from "@/lib/data/olyDataTypes";
import type { EreignisEintrag } from "@/lib/ereignisse/typen";
import { presseSaetze } from "@/lib/zeitung/presse-saetze";
import { getTeamGeneralManagerProfile } from "@/lib/foundation/team-general-managers";
import { klubBuchVon } from "@/lib/klub/klub-buch";
import { derbyBezeichnung, derbyGewesen, derbyLebendig } from "@/lib/rivalries/derby";
import type { HerausforderungAnlass } from "@/lib/data/olyDataTypes";
import { derbyGrundText, pokalWort } from "@/lib/rivalries/derby-texte";
import { abweichungenAm, papierStufe, type Abweichung } from "@/lib/season/sensation";
import { frisch, klub, sortiert, type Kandidat, type Lage } from "@/lib/zeitung/baustein";
import { zitatVon } from "@/lib/zeitung/bausteine-sport";
import type { Auftritt, Klub, Spieler } from "@/lib/zeitung/lage";
import { reihe, satz, streu, zahl, zahlwort, Zahlwort, komma } from "@/lib/zeitung/sprache";
import type { Text } from "@/lib/zeitung/typen";

/** Aus der anderen Liga kommt nur das ganz Große in die Zeitung. */
const ANDERE_LIGA_SPRUNG = 0.65;

type Umfeld = {
  lage: Lage;
  /** Klubs, über die diese Lage berichtet. */
  eigene: (klubId: string) => boolean;
  /** Sensationen und Abstürze dieses Spieltags, das größte Ereignis zuerst. */
  heute: Abweichung[];
};

const grossDz = (s: string) => s.replace(/^i/, "I");
const ligaZusatz = (lage: Lage, klubId: string) => (lage.saison.klubs.has(klubId) || !lage.saison.liga ? "" : ` · Liga ${lage.saison.liga === 1 ? 2 : 1}`);
const auftritteVon = (lage: Lage, spielerId: string): Auftritt[] => lage.tag.alleAuftritte.filter((a) => a.spielerId === spielerId);
const feldGroesse = (lage: Lage, disziplinId: string) => lage.tag.alleAuftritte.filter((a) => a.disziplinId === disziplinId).length;
/** Vorne im Feld: gebuchter Platz im vorderen Zehntel. */
const vorne = (lage: Lage, a: Auftritt) => a.platz >= 1 && a.platz <= feldGroesse(lage, a.disziplinId) * 0.1;
const bester = (liste: Auftritt[]) => [...liste].filter((a) => a.platz >= 1).sort((a, b) => a.platz - b.platz)[0] ?? null;

const PAPIER: Record<ReturnType<typeof papierStufe>, string> = {
  spitze: "zu den Allerbesten im Feld",
  vorn: "zum vorderen Viertel des Feldes",
  mitte: "zum Mittelfeld",
  hinten: "zur hinteren Hälfte des Feldes",
  ende: "zum letzten Viertel des Feldes",
  letzte: "zu den Allerletzten im Feld",
};

function k01Sensation({ lage, heute, eigene }: Umfeld): Kandidat[] {
  const faelle = heute.filter((a) => a.art === "sensation" && eigene(a.teamId) && (lage.saison.klubs.has(a.teamId) || a.sprung >= ANDERE_LIGA_SPRUNG));
  // Höchstens eine Sensation aus der anderen Liga, und nie als Aufmacher: die Zeitung erzählt zuerst von der eigenen.
  const andere = faelle.filter((a) => !lage.saison.klubs.has(a.teamId)).slice(1);
  return faelle.filter((a) => !andere.includes(a)).slice(0, 2).flatMap((a, i): Kandidat[] => {
    const P = lage.saison.spieler(a.playerId);
    if (!P) return [];
    const K = klub(lage, a.teamId);
    const dz = lage.saison.disziplinName(a.disciplineId);
    const eigener = auftritteVon(lage, a.playerId).find((x) => x.disziplinId === a.disciplineId);
    const pps = lage.tag.alleAuftritte.filter((x) => x.disziplinId === a.disciplineId).map((x) => x.pp);
    const hoechstePp = Math.max(0, ...pps);
    const alleinVorn = pps.filter((x) => x >= hoechstePp - 0.005).length === 1;
    return [
      {
        z: i ? "K01b" : "K01",
        rubrik: `Sensation${ligaZusatz(lage, a.teamId)}`,
        plaetze: lage.saison.klubs.has(a.teamId) ? ["A", "C", "E"] : ["C", "E"],
        punkte: 70 + Math.round(a.sprung * 30) - (lage.saison.klubs.has(a.teamId) ? 0 : 20),
        ereignis: true,
        klubs: [K.id],
        spieler: [P.id],
        baue: (platz) => {
          const stufe = PAPIER[papierStufe(a.rangNachWert, a.feld)];
          const ergebnis = satz`Platz ${a.platz} von ${a.feld}`;
          const wer = einordneSpieler(lage.saison, a.playerId, lage.nr);
          const s: SensationWerte = { n: P.n, ErOderName: P.ErOderName, erOderName: P.erOderName, er: P.er, K, im: dz.im, Im: grossDz(dz.im), ergebnis, stufe, einsaetze: wer?.einsaetze ?? 0, spieltage: wer?.klubSpieltage ?? 0, rolle: wer?.rolle ?? null,
            neu: festeWechsel(lage.saison).some((w) => w.vollzogen && w.spielerId === a.playerId && w.zuId === a.teamId),
            verletzt: lage.saison.tage.some((t) => t.nr < lage.nr && t.verletzte.some((v) => v.spielerId === a.playerId)) };
          const wechsel = festeWechsel(lage.saison).find((w) => w.vollzogen && w.spielerId === a.playerId && w.zuId === a.teamId);
          const pause = lage.saison.tage.filter((t) => t.nr < lage.nr).flatMap((t) => t.verletzte.filter((v) => v.spielerId === a.playerId).map((v) => v.spieltage));
          const vorgeschichte = wechsel
            ? `neu gewechselt${wechsel.vonId ? ` von ${klubAnzeige(lage.saison, wechsel.vonId).name}` : ""}`
            : pause.length
              ? `war in dieser Saison ${pause.reduce((x, y) => x + y, 0)} Spieltage verletzt`
              : s.einsaetze <= 1
                ? `die ${Math.max(0, s.spieltage - 1)} Spieltage davor ohne Einsatz im Kader`
                : `bisher ${s.einsaetze - 1} Einsätze in dieser Saison`;
          const fakten = [{ feld: "Vorgeschichte", wert: vorgeschichte }];
          const titel = frisch(lage, "K01t", sensationTitel(s));
          const papier = frisch(lage, P.er ? "K01s" : "K01s:ohne", sensationPapier(s));
          // Ohne bekanntes Geschlecht trägt schon der Papier-Satz den Namen: keine Einordnung davor, sonst steht er zweimal da.
          const einordnung = wer && P.er ? frisch(lage, `K01e:${sensationLage(s)}`, sensationEinordnung(s)) : null;
          const pp = !eigener || eigener.pp <= 0 ? null : frisch(lage, alleinVorn && eigener.pp >= hoechstePp - 0.005 ? "K01w:allein" : "K01w", sensationPp(zahl(eigener.pp), alleinVorn && eigener.pp >= hoechstePp - 0.005));
          const text = satz`${einordnung ? satz`${einordnung.wert} ` : []}${papier.wert}${pp ? satz` ${pp.wert}` : []}`;
          const textIds = [titel.id, papier.id, ...(einordnung ? [einordnung.id] : []), ...(pp ? [pp.id] : [])];
          if (platz !== "A") return { titel: titel.wert, text: [text], bild: P.bild, textIds, fakten };
          const pointe = frisch(lage, "K01p", SENSATION_POINTE);
          return { titel: titel.wert, unter: satz`${pointe.wert}`, text: [text], bild: P.bild, zitat: zitatVon(lage, P, 0, K.id), textIds: [...textIds, pointe.id], fakten };
        },
      },
    ];
  });
}

function k02Absturz({ lage, heute, eigene }: Umfeld): Kandidat[] {
  const a = heute.find((x) => x.art === "absturz" && eigene(x.teamId) && lage.saison.klubs.has(x.teamId));
  const P = a ? lage.saison.spieler(a.playerId) : null;
  if (!a || !P) return [];
  const K = klub(lage, a.teamId);
  const dz = lage.saison.disziplinName(a.disciplineId);
  return [
    {
      z: "K02",
      rubrik: "Absturz",
      plaetze: ["C", "E"],
      punkte: 56 + Math.round(Math.abs(a.sprung) * 20),
      ereignis: true,
      klubs: [K.id],
      spieler: [P.id],
      baue: () => ({
        titel: lage.w("K02t", [satz`${P.n} erlebt einen Abend zum Vergessen.`, satz`Absturz ${dz.im}: ${P.n}.`, satz`${P.n} kommt ${dz.im} nie in Tritt.`, satz`Nichts ging bei ${P.n}.`]),
        text: [
          satz`${lage.w("K02s", [
            satz`Auf dem Papier gehörte ${P.erOderName} ${PAPIER[papierStufe(a.rangNachWert, a.feld)]}.`,
            satz`Die Werte hatten ${P.n} ganz anders eingeschätzt.`,
          ])} Gereicht hat es ${dz.im} nur für Platz ${a.platz} von ${a.feld}. ${lage.w("K02p", [
            "Nach den Gründen wird noch gesucht.",
            "Die Kabine lässt das Thema vorerst ruhen.",
            "Am Papier lag es jedenfalls nicht.",
            "Beim Gegner hat sich niemand beschwert.",
          ])}`,
        ],
        bild: P.bild,
      }),
    },
  ];
}

type Frueher = { nr: number; art: "K01" | "K02"; spielerId: string };

/** Sensationen und Abstürze früherer Ausgaben dieser Saison, je Spieler nur das jüngste. */
function fruehereEreignisse(lage: Lage): Frueher[] {
  const je = new Map<string, Frueher>();
  for (const ausgabe of lage.vorher8.ausgaben) {
    for (const m of ausgabe.meldungen) {
      const art = m.z.startsWith("K01") ? "K01" : m.z.startsWith("K02") ? "K02" : null;
      if (art && m.spieler[0]) je.set(m.spieler[0], { nr: ausgabe.nr, art, spielerId: m.spieler[0] });
    }
  }
  return [...je.values()].sort((a, b) => b.nr - a.nr);
}

const fortgesetztSeit = (lage: Lage, spielerId: string, seit: number) =>
  lage.vorher8.ausgaben.some((x) => x.nr > seit && x.meldungen.some((m) => m.z.startsWith("K03") && m.spieler[0] === spielerId));

const vorWieVielen = (abstand: number) => (abstand === 1 ? "Am letzten Spieltag" : `Vor ${zahlwort(abstand)} Spieltagen`);

/** K03: eine Meldung greift eine frühere auf. Höchstens eine je Ausgabe, die stärkste Wendung zuerst. */
function k03Fortsetzung({ lage, eigene }: Umfeld): Kandidat[] {
  const gs = lage.saison.gameState;
  const aus: Kandidat[] = [];
  const neu = (f: Frueher, P: Spieler, K: Klub | null, punkte: number, titel: Text, text: Text) =>
    aus.push({
      z: "K03",
      rubrik: "Fortsetzung",
      plaetze: ["A", "C", "E"],
      punkte,
      ereignis: true,
      klubs: K ? [K.id] : [],
      spieler: [P.id],
      baue: () => ({ titel, text: [text], bild: P.bild }),
    });

  for (const f of fruehereEreignisse(lage)) {
    const P = lage.saison.spieler(f.spielerId);
    const abstand = lage.nr - f.nr;
    const damalsTag = lage.saison.tage.find((t) => t.nr === f.nr);
    // Jede Geschichte wird einmal weitererzaehlt, und nur solange sie frisch ist.
    if (!P || abstand < 1 || abstand > 4 || !damalsTag || fortgesetztSeit(lage, f.spielerId, f.nr)) continue;
    // Nach einem Absturz zaehlt nur der naechste Einsatz.
    if (f.art === "K02" && lage.saison.tage.some((t) => t.nr > f.nr && t.nr < lage.nr && t.alleAuftritte.some((a) => a.spielerId === f.spielerId))) continue;
    const damals = abweichungenAm(gs, damalsTag.matchdayId).find((a) => a.playerId === f.spielerId && (a.art === "sensation") === (f.art === "K01"));
    if (!damals) continue;
    const dzDamals = lage.saison.disziplinName(damals.disciplineId);
    const jetzt = bester(auftritteVon(lage, f.spielerId));
    const K = jetzt ? klub(lage, jetzt.klubId) : null;
    if (jetzt && K && eigene(jetzt.klubId) && vorne(lage, jetzt)) {
      const dz = lage.saison.disziplinName(jetzt.disziplinId);
      const n = feldGroesse(lage, jetzt.disziplinId);
      if (f.art === "K01")
        neu(
          f,
          P,
          K,
          88,
          lage.w("K03w", [satz`${P.n} macht es schon wieder.`, satz`Kein Zufall: ${P.n} wieder vorn.`, satz`${P.n} legt nach.`]),
          satz`${vorWieVielen(abstand)} überraschte ${P.erOderName} ${dzDamals.im}. Diesmal Platz ${jetzt.platz} von ${n} ${dz.im}. An einen Zufall glaubt ${K.bei} niemand mehr.`,
        );
      else
        neu(
          f,
          P,
          K,
          68,
          lage.w("K03g", [satz`${P.n} meldet sich zurück.`, satz`Die Antwort von ${P.n}.`]),
          satz`${vorWieVielen(abstand)} reichte es ${dzDamals.im} nur für Platz ${damals.platz}. Jetzt steht ${P.erOderName} ${dz.im} auf Platz ${jetzt.platz} von ${n}.`,
        );
      continue;
    }
    if (f.art !== "K01") continue;

    const wechsel = lage.saison.wechsel.find((w) => w.spielerId === f.spielerId && w.tag > f.nr && w.tag <= lage.nr && w.zuId && w.vonId);
    const zu = wechsel?.zuId ? (lage.saison.klubs.get(wechsel.zuId) ?? lage.saison.andere.get(wechsel.zuId)) : null;
    const von = wechsel?.vonId ? (lage.saison.klubs.get(wechsel.vonId) ?? lage.saison.andere.get(wechsel.vonId)) : null;
    if (zu && von && eigene(zu.id)) {
      neu(
        f,
        P,
        zu,
        74,
        lage.w("K03x", [satz`Erst die Sensation, jetzt der Wechsel: ${P.n}.`, satz`${P.n} zieht weiter.`]),
        satz`${vorWieVielen(abstand)} verblüffte ${P.erOderName} ${dzDamals.im}. Nun geht ${P.erOderName} von ${von.dat} zu ${zu.dat}.`,
      );
      continue;
    }

    if (!eigene(damals.teamId)) continue;
    const heim = klub(lage, damals.teamId);
    // Nur Pläne von KI-Klubs: die Merkliste eines Menschen wird nie gelesen (wie bei den Gerüchten, Z31).
    const interessenten = [
      ...new Set(
        (gs.seasonState.transferWishlist ?? [])
          .filter((w) => w.seasonId === gs.season.id && w.playerId === f.spielerId && w.teamId && w.teamId !== damals.teamId)
          .map((w) => w.teamId!),
      ),
    ]
      .map((id) => lage.saison.klubs.get(id) ?? lage.saison.andere.get(id))
      .filter((k): k is Klub => k != null && !k.mensch);
    // Die Merkliste kennt keinen Spieltag: nur die juengste, puenktlich gedruckte Ausgabe darf „inzwischen“ sagen.
    const aktuell = lage.nr === lage.saison.tage[lage.saison.tage.length - 1]?.nr && lage.art !== "halbzeit";
    if (aktuell && abstand >= 2 && interessenten.length >= 2) {
      const start = streu(`${lage.saison.saveId}:K03:${f.spielerId}`) % interessenten.length;
      const zwei = [interessenten[start]!, interessenten[(start + 1) % interessenten.length]!];
      neu(
        f,
        P,
        heim,
        70,
        lage.w("K03j", [satz`${Zahlwort(interessenten.length)} Klubs haben ${P.n} im Blick.`, satz`Um ${P.n} wird es eng.`]),
        satz`${vorWieVielen(abstand)} verblüffte ${P.erOderName} ${dzDamals.im}. Inzwischen haben ${zahlwort(interessenten.length)} Klubs den Namen auf dem Zettel, ${interessenten.length > 2 ? "darunter" : "nämlich"} ${reihe(zwei.map((k) => k.n))}.`,
      );
      continue;
    }
    if (jetzt && jetzt.platz >= feldGroesse(lage, jetzt.disziplinId) * 0.5 && eigene(jetzt.klubId)) {
      const dz = lage.saison.disziplinName(jetzt.disziplinId);
      neu(
        f,
        P,
        heim,
        44,
        lage.w("K03r", [satz`Zurück auf dem Boden: ${P.n}.`, satz`Diesmal kein Wunder von ${P.n}.`]),
        satz`${vorWieVielen(abstand)} noch die große Überraschung ${dzDamals.im}, diesmal ${dz.im} Platz ${jetzt.platz} von ${feldGroesse(lage, jetzt.disziplinId)}.`,
      );
    }
  }
  return aus.sort((a, b) => b.punkte - a.punkte || a.spieler[0]!.localeCompare(b.spieler[0]!)).slice(0, 1);
}

type Stichelei = { K: Klub; G: Klub; eigen: number; fremd: number };

/** Die Meldung zur Kampfansage: der auffälligste Fall vorn, die übrigen in einem Satz dahinter. */
function stichelMeldung(lage: Lage, f: Stichelei, weitere: Stichelei[], punkte: number): Omit<Kandidat, "z" | "plaetze" | "rubrik" | "ereignis"> {
  const { K, G, eigen, fremd } = f;
  const titel =
    eigen > fremd
      ? lage.w("K04s", [satz`${K.Nom} ${K.v("stichelt", "sticheln")} und ${K.v("liefert", "liefern")}.`, satz`Große Worte ${K.bei}, und sie haben gehalten.`])
      : eigen < fremd
        ? lage.w("K04n", [satz`Große Worte ${K.bei}, wenig dahinter.`, satz`${K.Nom} ${K.v("hatte", "hatten")} den Mund zu voll genommen.`])
        : lage.w("K04u", [satz`Viel Lärm ${K.bei}, kein Sieger.`, satz`Nach dem Gerede ein Remis ${K.bei}.`]);
  const schluss =
    eigen > fremd
      ? satz`Die Kurve wiederholt den Satz seitdem bei jeder Gelegenheit.`
      : eigen < fremd
        ? satz`Die Ansage hängt jetzt vermutlich in der Kabine ${G.bei}.`
        : satz`Recht behalten hat damit niemand.`;
  const auch = weitere.length > 3
    ? satz` Auch ${reihe(weitere.map((x) => x.K.nom))} hatten zurückgestichelt.`
    : weitere.length
      ? satz` Auch ${reihe(weitere.map((x) => satz`${x.K.nom} (${zahl(x.eigen)}:${zahl(x.fremd)} gegen ${x.G.akk})`))} ${weitere.length === 1 ? weitere[0]!.K.v("hatte", "hatten") : "hatten"} zurückgestichelt.`
      : satz``;
  return {
    punkte,
    klubs: [K.id, G.id],
    spieler: [],
    baue: () => ({ titel, text: [satz`Vor dem Duell ${K.v("hatte", "hatten")} ${K.nom} in allen Blättern gegen ${G.akk} gestichelt. Am Ende stand es ${zahl(eigen)}:${zahl(fremd)}. ${schluss}${auch}`], bild: K.bild }),
  };
}

/**
 * K04: was ein Klub öffentlich geantwortet hat. Nur diese Antworten, weil ihr Brief selbst sagt, dass alle sie hören:
 * L19 „sticheln“ (Kampfansage), T22 „sticheln“ und „protest“ (Schiri), T10 „stuetzen“ (Kapitän), T32 „ring“ (Schaukampf), T33 „feiern“.
 */
function k04Oeffentlich({ lage, eigene }: Umfeld): Kandidat[] {
  const gs = lage.saison.gameState;
  const saisonId = gs.season.id;
  const eintraege = (gs.seasonState.ereignisBuch?.eintraege ?? []).filter(
    (e): e is EreignisEintrag & { antwort: NonNullable<EreignisEintrag["antwort"]> } => e.seasonId === saisonId && !e.nachtrag && e.antwort?.spieltag === lage.nr && eigene(e.teamId),
  );
  const faelle: Array<Omit<Kandidat, "z" | "plaetze" | "rubrik" | "ereignis" | "pflicht">> = [];
  // Wer auf eine Kampfansage zurückgestichelt hat: der Brief verspricht „morgen in allen Blättern“, also kommt jeder vor.
  const stichler: Array<{ K: Klub; G: Klub; eigen: number; fremd: number }> = [];
  for (const e of eintraege) {
    const K = klub(lage, e.teamId);
    const option = e.antwort.optionId;
    const P = e.spielerId ? lage.saison.spieler(e.spielerId) : null;
    if (e.katalogNr === "L19" && option === "sticheln") {
      const wette = e.antwort.wirkung.find((w) => w.art === "duellwette");
      if (wette?.art !== "duellwette" || wette.spieltag !== lage.nr) continue;
      stichler.push({ K, G: klub(lage, wette.gegnerId), eigen: lage.tag.punkte.get(e.teamId) ?? 0, fremd: lage.tag.punkte.get(wette.gegnerId) ?? 0 });
    } else if (e.katalogNr === "T22" && (option === "sticheln" || option === "protest") && P) {
      faelle.push({
        punkte: 44,
        klubs: [K.id],
        spieler: [P.id],
        baue: () =>
          option === "sticheln"
            ? {
                titel: lage.w("K04r", [satz`Zoff mit dem Schiri ${K.bei}.`, satz`${K.Nom} ${K.v("legt", "legen")} sich mit dem Schiri an.`]),
                text: [satz`Nach der Roten Karte gegen ${P.n} ${K.v("hat", "haben")} ${K.nom} öffentlich gegen den Schiri gestichelt. Der hat bisher nicht geantwortet.`],
                bild: P.bild,
              }
            : {
                titel: satz`${K.Nom} ${K.v("legt", "legen")} Protest ein.`,
                text: [satz`Die Rote Karte gegen ${P.n} will man ${K.bei} nicht hinnehmen. Am Ergebnis ändert das Schreiben an die Liga nichts.`],
                bild: P.bild,
              },
      });
    } else if ((e.katalogNr === "T32" && option === "ring") || (e.katalogNr === "T33" && option === "feiern")) {
      const Q = e.partnerId ? lage.saison.spieler(e.partnerId) : null;
      if (!P || !Q) continue;
      const ring = e.katalogNr === "T32";
      faelle.push({
        punkte: ring ? 46 : 36,
        klubs: [K.id],
        spieler: [P.id, Q.id],
        baue: () =>
          ring
            ? { titel: satz`${P.n} gegen ${Q.n}, drei Runden.`, text: [satz`${K.Nom} ${K.v("lässt", "lassen")} den Krach zwischen ${P.n} und ${Q.n} im Ring austragen. Gewertet wird nichts, gesehen haben es trotzdem viele.`], bild: P.bild }
            : { titel: satz`${P.n} und ${Q.n}: Das hält.`, text: [satz`${K.Nom} ${K.v("feiert", "feiern")} das eigene Gespann ${P.n} und ${Q.n}, mit Foto und allem.`], bild: P.bild },
      });
    } else if (e.katalogNr === "T10" && option === "stuetzen" && P) {
      const jetzt = bester(auftritteVon(lage, P.id));
      const dank = jetzt && vorne(lage, jetzt) ? satz` ${P.ErOderName} dankte es ${lage.saison.disziplinName(jetzt.disziplinId).im} mit Platz ${jetzt.platz}.` : satz``;
      faelle.push({
        punkte: dank.length ? 54 : 40,
        klubs: [K.id],
        spieler: [P.id],
        baue: () => ({
          titel: lage.w("K04k", [satz`Rückendeckung für ${P.n}.`, satz`${K.Nom} ${K.v("steht", "stehen")} zum Kapitän.`]),
          text: [satz`Nach den Niederlagen hat sich die Klubführung ${K.bei} öffentlich hinter ${P.n} gestellt.${dank}`],
          bild: P.bild,
        }),
      });
    }
  }
  // Streit im eigenen Team (lib/morale/frust.ts): nur der echte Stoss kommt ins Blatt, das Anschreien bleibt in der Kabine.
  const heute = gs.season.matchdayIds?.[lage.nr - 1];
  for (const e of gs.seasonState.frustBuch ?? []) {
    if (e.seasonId !== saisonId || e.matchdayId !== heute || e.art !== "eigenrempler" || !eigene(e.teamId)) continue;
    const K = klub(lage, e.teamId);
    const A = lage.saison.spieler(e.akteurId);
    const B = lage.saison.spieler(e.zielId);
    if (!A || !B) continue;
    faelle.push({
      punkte: 56,
      klubs: [K.id],
      spieler: [A.id, B.id],
      baue: () => ({
        titel: satz`${A.n} rempelt den eigenen Mitspieler um.`,
        text: [satz`Mitten im Wettkampf hat ${A.n} beim eigenen Klub die Nerven verloren und ${B.n} umgestoßen. ${K.Nom} ${K.v("wird", "werden")} darüber reden müssen.`],
        bild: A.bild,
      }),
    });
  }
  // Am lautesten ist, wer danebenlag, dann wer geliefert hat.
  const laut = (x: (typeof stichler)[number]) => (x.eigen < x.fremd ? 66 : x.eigen > x.fremd ? 62 : 50);
  stichler.sort((a, b) => laut(b) - laut(a) || a.K.id.localeCompare(b.K.id));
  const [erster, ...weitere] = stichler;
  // Die Kampfansage ist versprochen und deshalb Pflicht; die uebrigen Antworten messen sich mit allem anderen.
  const pflicht = erster ? [{ ...stichelMeldung(lage, erster, weitere, laut(erster)), pflicht: true }] : [];
  const uebrige = faelle.sort((a, b) => b.punkte - a.punkte || a.klubs[0]!.localeCompare(b.klubs[0]!)).slice(0, 2 - pflicht.length);
  return [...pflicht, ...uebrige].map((f, i) => ({ ...f, z: i ? "K04b" : "K04", rubrik: "Nachgehakt", plaetze: ["C", "E", "G"], ereignis: true }));
}

/** K05: wer heute gewinnt, hatte in dieser Saison gegen denselben Klub verloren. */
function k05Revanche({ lage }: Umfeld): Kandidat[] {
  for (const p of lage.tag.paarungen) {
    const e = sortiert(p);
    if (e.gleich) continue;
    const vorher = [...lage.saison.tage]
      .reverse()
      .filter((t) => t.nr < lage.nr)
      .flatMap((t) => t.paarungen.filter((x) => (x.a === p.a && x.b === p.b) || (x.a === p.b && x.b === p.a)).map((x) => ({ nr: t.nr, e: sortiert(x) })))[0];
    if (!vorher || vorher.e.gleich || vorher.e.w !== e.l) continue;
    const W = klub(lage, e.w);
    const L = klub(lage, e.l);
    return [
      {
        z: "K05",
        rubrik: "Revanche",
        plaetze: ["A", "C"],
        punkte: 62,
        ereignis: true,
        klubs: [W.id, L.id],
        spieler: [],
        baue: () => ({
          titel: lage.w("K05t", [satz`Revanche geglückt: ${W.nom} ${W.v("schlägt", "schlagen")} ${L.akk}.`, satz`${W.Nom} ${W.v("hat", "haben")} nichts vergessen.`]),
          text: [satz`Am ${vorher.nr}. Spieltag ging das Duell noch an ${L.akk}. Diesmal heißt es ${zahl(e.pw)}:${zahl(e.pl)} für ${W.akk}.`],
          bild: W.bild,
        }),
      },
    ];
  }
  return [];
}

/** Wie ein Reporter es sagen würde: gebeugtes Verb und Rest, aus dem Platz im Feld. Gedruckt wird keine Platzziffer. */
function tagesleistung(lage: Lage, a: Auftritt, er: string | null): { v: string; rest: Text } {
  const im = lage.saison.disziplinName(a.disziplinId).im;
  const anteil = a.platz / Math.max(1, feldGroesse(lage, a.disziplinId));
  if (a.platz === 1) return er ? { v: "war", rest: satz`${im} ${er === "er" ? "der" : "die"} Beste des Tages` } : { v: "lieferte", rest: satz`${im} die beste Leistung des Tages` };
  if (anteil <= 0.1) return { v: "gehörte", rest: satz`${im} zu den Besten` };
  if (anteil <= 0.35) return { v: "zeigte", rest: satz`${im} eine starke Leistung` };
  if (anteil <= 0.65) return { v: "kam", rest: satz`${im} nicht über das Mittelfeld hinaus` };
  return { v: "erwischte", rest: satz`${im} einen schwachen Tag` };
}

/**
 * K06 mit Teil `wiedersehen` (`lib/klub/wiedersehen.ts`): höchstens eine Geschichte je Ausgabe, der größte Streit gewinnt; ohne
 * Streit die Geste dessen, der im Guten ging. Vom Grund steht nichts da (Moral und Zusagen bleiben privat).
 */
function k06Wiedersehen({ lage, eigene }: Umfeld): Kandidat[] {
  const gs = lage.saison.gameState;
  if (!menschenTeilAktiv(gs, WIEDERSEHEN_TEIL, lage.tag.matchdayId)) return [];
  const faelle = lage.tag.paarungen
    .flatMap((paarung) =>
      lage.tag.alleAuftritte
        .filter((a) => a.platz >= 1 && (a.klubId === paarung.a || a.klubId === paarung.b) && eigene(a.klubId) && lage.saison.klubs.has(a.klubId))
        .flatMap((a) => {
          const daheim = a.klubId === paarung.a;
          const gegnerId = daheim ? paarung.b : paarung.a;
          const alt = wiedersehenLage(gs, a.spielerId, gegnerId, lage.nr);
          return alt ? [{ a, gegnerId, ...alt, eigenPunkte: daheim ? paarung.punkteA : paarung.punkteB, gegenPunkte: daheim ? paarung.punkteB : paarung.punkteA }] : [];
        }),
    )
    .sort((x, y) => Number(y.art === "streit") - Number(x.art === "streit") || y.staerke - x.staerke || x.a.platz - y.a.platz || x.a.spielerId.localeCompare(y.a.spielerId));
  for (const f of faelle) {
    const P = lage.saison.spieler(f.a.spielerId);
    if (!P) continue;
    const K = klub(lage, f.a.klubId);
    const G = klub(lage, f.gegnerId);
    const streit = f.art === "streit";
    const l = tagesleistung(lage, f.a, P.er);
    const gut = f.a.platz / Math.max(1, feldGroesse(lage, f.a.disziplinId)) <= 0.35;
    const stand = satz`${zahl(Math.max(f.eigenPunkte, f.gegenPunkte))}:${zahl(Math.min(f.eigenPunkte, f.gegenPunkte))}`;
    const duell =
      f.eigenPunkte > f.gegenPunkte
        ? gut
          ? satz`Das Duell ging mit ${stand} an ${K.akk}.`
          : satz`Das Duell ging trotzdem mit ${stand} an ${K.akk}.`
        : f.eigenPunkte < f.gegenPunkte
          ? gut
            ? satz`Das Duell ging trotzdem mit ${stand} an ${G.akk}.`
            : satz`Auch das Duell ging mit ${stand} an ${G.akk}.`
          : satz`Am Ende trennte man sich ${stand}.`;
    return [
      {
        z: "K06",
        rubrik: streit ? "Alte Rechnung" : "Alte Bekannte",
        plaetze: ["C", "E", "G"],
        punkte: streit ? 66 : 46,
        ereignis: true,
        klubs: [K.id, G.id],
        spieler: [P.id],
        baue: () => ({
          titel: streit
            ? lage.w("K06s", [
                satz`Dicke Luft beim Wiedersehen.`,
                satz`${P.n} hatte noch eine Rechnung offen.`,
                satz`Kein Händedruck für die alten Kollegen.`,
                satz`Wiedersehen mit Funkenflug.`,
                satz`${P.n} wollte es allen zeigen.`,
              ])
            : lage.w("K06g", [satz`Handschlag unter alten Kollegen.`, satz`Ein Wiedersehen mit Respekt.`, satz`${P.n} trifft alte Freunde.`]),
          // Ein Absatz aus drei Sätzen.
          text: [(streit
            ? [
                lage.w("K06sa", [
                  satz`${P.n} hatte ${G.akk} im Unfrieden verlassen.`,
                  satz`Als ${P.n} ${G.akk} verließ, blieb kein gutes Wort zurück.`,
                  satz`Zwischen ${P.n} und ${G.dat} ist seit dem Abschied nichts vergessen.`,
                ]),
                lage.w("K06sb", [
                  satz` Beim Wiedersehen ${l.v} ${P.erOderName} ${l.rest}. `,
                  satz` Für ${K.akk} ${l.v} ${P.erOderName} nun ${l.rest}. `,
                ]),
                duell,
              ].flat()
            : [
                lage.w("K06ga", [
                  satz`${P.n} hatte ${G.akk} damals im Guten verlassen.`,
                  satz`An die Zeit ${G.bei} denkt ${P.n} gern zurück.`,
                ]),
                lage.w("K06gb", [
                  satz` Vor dem Spiel gab es Handschläge und ein paar warme Worte, danach ${l.v} ${P.erOderName} ${l.rest}. `,
                  satz` Man klopfte sich kurz auf die Schulter, dann ${l.v} ${P.erOderName} ${l.rest}. `,
                ]),
                duell,
              ]).flat()],
          bild: P.bild,
        }),
      },
    ];
  }
  return [];
}

/** K06: vorne gelandet, und der Gegner des Klubs ist der alte Arbeitgeber. */
function k06AlterKlub(umfeld: Umfeld): Kandidat[] {
  const wiedersehen = k06Wiedersehen(umfeld);
  if (wiedersehen.length) return wiedersehen;
  const { lage, eigene } = umfeld;
  const gs = lage.saison.gameState;
  const spieltagNr = (matchdayId: string) => gs.season.matchdayIds.indexOf(matchdayId) + 1;
  const frueherBei = (spielerId: string, klubId: string) =>
    (gs.transferHistory ?? []).some((t) => {
      if (t.playerId !== spielerId || t.fromTeamId !== klubId || t.source === "ai_roster_fill") return false;
      const saison = Number(t.seasonId.replace(/\D+/g, "")) || 1;
      return saison < lage.saison.nummer || (saison === lage.saison.nummer && spieltagNr(t.matchdayId ?? "") >= 1 && spieltagNr(t.matchdayId ?? "") <= lage.nr);
    });
  const treffer = lage.tag.alleAuftritte
    .filter((a) => eigene(a.klubId) && lage.saison.klubs.has(a.klubId) && vorne(lage, a))
    .sort((a, b) => a.platz - b.platz || a.spielerId.localeCompare(b.spielerId));
  for (const a of treffer) {
    const paarung = lage.tag.paarungen.find((p) => p.a === a.klubId || p.b === a.klubId);
    const gegnerId = paarung ? (paarung.a === a.klubId ? paarung.b : paarung.a) : null;
    const P = lage.saison.spieler(a.spielerId);
    if (!gegnerId || !P || !frueherBei(a.spielerId, gegnerId)) continue;
    const K = klub(lage, a.klubId);
    const G = klub(lage, gegnerId);
    const dz = lage.saison.disziplinName(a.disziplinId);
    return [
      {
        z: "K06",
        rubrik: "Alte Bekannte",
        plaetze: ["C", "E", "G"],
        punkte: 58,
        ereignis: true,
        klubs: [K.id, G.id],
        spieler: [P.id],
        baue: () => ({
          titel: lage.w("K06t", [satz`Ausgerechnet gegen den alten Klub.`, satz`${P.n} grüßt die alten Kollegen.`]),
          text: [satz`${P.n} landet ${dz.im} auf Platz ${a.platz} von ${feldGroesse(lage, a.disziplinId)}, und das im Duell mit ${G.dat}. Dort stand ${P.erOderName} früher selbst unter Vertrag.`],
          bild: P.bild,
        }),
      },
    ];
  }
  return [];
}

/**
 * Gehört die Buchung in die Ausgabe `nr`? Wer am Saisonende heimkehrt (Vorvertrag, Sommerfenster), ist noch mit alter Saison und letztem
 * Spieltag gebucht: das steht in der ersten Ausgabe der neuen Saison.
 */
export function heimkehrIstNeu(gs: GameState, t: TransferHistoryEntry, nr: number): boolean {
  if (t.seasonId === gs.season.id) return gs.season.matchdayIds.indexOf(t.matchdayId ?? "") + 1 === nr;
  const vorsaison = (saisonNummer(gs.season.id) ?? 0) - 1;
  return nr === 1 && saisonNummer(t.seasonId) === vorsaison && (spieltagNummer(t.matchdayId) ?? 0) >= gs.season.matchdayIds.length;
}

/** K14: Heimkehr zum Herzensklub (Teil `herz`, Marke an der Buchung). Nur Öffentliches: Klub und frühere Jahre. */
function k14Heimkehr({ lage, eigene }: Umfeld): Kandidat[] {
  const gs = lage.saison.gameState;
  return (gs.transferHistory ?? []).flatMap((t): Kandidat[] => {
    if (!t.heimkehr || !t.toTeamId || !eigene(t.toTeamId) || !lage.saison.klubs.has(t.toTeamId)) return [];
    if (!heimkehrIstNeu(gs, t, lage.nr)) return [];
    const P = lage.saison.spieler(t.playerId);
    if (!P) return [];
    const K = klub(lage, t.toTeamId);
    const jahre = klubBuchVon(gs)?.paare[t.playerId]?.[t.toTeamId]?.s ?? 0;
    return [
      {
        z: "K14",
        rubrik: "Heimkehr",
        plaetze: ["A", "C", "E"],
        punkte: 140,
        ereignis: true,
        pflicht: true,
        klubs: [K.id],
        spieler: [P.id],
        baue: () => ({
          titel: lage.w("K14t", [satz`${P.n} ist wieder da.`, satz`Heimkehr: ${P.n} unterschreibt bei ${K.dat}.`]),
          text: [jahre > 1 ? satz`${P.n} kehrt zu ${K.dat} zurück. Dort hat ${P.erOderName} schon ${zahlwort(jahre)} Jahre gespielt.` : satz`${P.n} kehrt zu ${K.dat} zurück.`],
          bild: P.bild,
        }),
      },
    ];
  });
}

/** K07: Freunde aus der Vorgeschichte, deren Klubs heute gegeneinander standen. */
function k07Freunde({ lage, eigene }: Umfeld): Kandidat[] {
  for (const paar of startBeziehungPaare()) {
    const a = auftritteVon(lage, paar.a)[0];
    const b = auftritteVon(lage, paar.b)[0];
    const A = a ? lage.saison.spieler(paar.a) : null;
    const B = b ? lage.saison.spieler(paar.b) : null;
    if (!a || !b || !A || !B || a.klubId === b.klubId || !eigene(a.klubId)) continue;
    if (!lage.tag.paarungen.some((p) => (p.a === a.klubId && p.b === b.klubId) || (p.a === b.klubId && p.b === a.klubId))) continue;
    const K = klub(lage, a.klubId);
    const G = klub(lage, b.klubId);
    return [
      {
        z: "K07",
        rubrik: "Zwei Trikots",
        plaetze: ["C", "E", "G"],
        punkte: 52,
        ereignis: true,
        klubs: [K.id, G.id],
        spieler: [A.id, B.id],
        baue: () => ({
          titel: satz`${A.n} gegen ${B.n}.`,
          text: [satz`Die beiden kennen sich aus der Vorgeschichte, an diesem Spieltag standen sie auf verschiedenen Seiten: ${A.n} für ${K.akk}, ${B.n} für ${G.akk}.`],
          bild: A.bild,
        }),
      },
    ];
  }
  return [];
}

/** K08: mindestens drei Einsatz-Spieltage in Folge unter den ersten drei. */
function k08Spielerserie({ lage, eigene }: Umfeld): Kandidat[] {
  const podest = (tagNr: number, spielerId: string) => {
    const t = lage.saison.tage.find((x) => x.nr === tagNr);
    return t?.alleAuftritte.filter((a) => a.spielerId === spielerId) ?? [];
  };
  const faelle = lage.tag.alleAuftritte
    .filter((a) => eigene(a.klubId) && lage.saison.klubs.has(a.klubId) && a.platz >= 1 && a.platz <= 3)
    .flatMap((a) => {
      let folge = 1;
      for (let nr = lage.nr - 1; nr >= 1; nr -= 1) {
        const einsaetze = podest(nr, a.spielerId);
        if (!einsaetze.length) continue;
        if (!einsaetze.some((x) => x.platz >= 1 && x.platz <= 3)) break;
        folge += 1;
      }
      return folge >= 3 ? [{ a, folge }] : [];
    })
    .sort((x, y) => y.folge - x.folge || x.a.platz - y.a.platz || x.a.spielerId.localeCompare(y.a.spielerId));
  const f = faelle[0];
  const P = f ? lage.saison.spieler(f.a.spielerId) : null;
  if (!f || !P) return [];
  const K = klub(lage, f.a.klubId);
  return [
    {
      z: "K08",
      rubrik: "Serie",
      plaetze: ["C", "E", "G"],
      punkte: 56 + f.folge * 4,
      ereignis: true,
      klubs: [K.id],
      spieler: [P.id],
      baue: () => ({
        titel: lage.w("K08t", [satz`${Zahlwort(f.folge)} Mal in Folge auf dem Podest: ${P.n}.`, satz`${P.n} wird unheimlich.`]),
        text: [satz`An den letzten ${zahlwort(f.folge)} Spieltagen mit Einsatz war ${P.n} jedes Mal in mindestens einer Disziplin unter den ersten drei. ${K.Bei} hofft man, dass es keiner merkt.`],
        bild: P.bild,
      }),
    },
  ];
}

const K10_GRUND: Record<ManagerEntlassungsGrund, string> = {
  board_objective_missed: "Das Saisonziel war zu weit weg.",
  losing_streak: "Zuletzt ging wenig zusammen.",
  cash_crisis: "Der Vorstand hatte genug vom Wirtschaften.",
  low_board_confidence: "Das Vertrauen war aufgebraucht.",
  high_board_pressure: "Der Druck wurde zu groß.",
};

/** K10: Managerwechsel an diesem Spieltag (`seasonState.managerWechsel`, Manager-Karussell). */
function k10Managerwechsel({ lage, eigene }: Umfeld): Kandidat[] {
  const alle = lage.saison.gameState.seasonState.managerWechsel ?? [];
  const heute = alle.filter(
    (w) => w.seasonId === lage.saison.gameState.season.id && w.matchdayId === lage.tag.matchdayId && eigene(w.teamId),
  );
  return heute.flatMap((w): Kandidat[] => {
    const neu = getTeamGeneralManagerProfile(w.neuerGmId);
    const alt = getTeamGeneralManagerProfile(w.alterGmId);
    if (!neu || !alt) return [];
    const K = klub(lage, w.teamId);
    // Die letzte Station des Neuen: wo wurde er zuletzt entlassen?
    const station = [...alle].reverse().find((v) => v !== w && v.alterGmId === w.neuerGmId);
    const vorher = station ? klub(lage, station.teamId) : null;
    return [
      {
        z: "K10",
        rubrik: `Trainerbank${ligaZusatz(lage, w.teamId)}`,
        plaetze: ["B", "C", "E", "G"],
        punkte: 72,
        ereignis: true,
        klubs: [K.id],
        spieler: [],
        baue: () => ({
          titel: lage.w("K10t", [satz`${K.Nom}: ${neu.name} übernimmt für ${alt.name}.`, satz`Neuer Manager ${K.bei}: ${neu.name}.`]),
          text: [
            satz`${alt.name} muss gehen. ${w.grund ? K10_GRUND[w.grund] : ""}`,
            satz`Mit ${neu.name} ändert sich der Kurs auf dem Markt: „${neu.marketDoctrine}“`,
            ...(vorher ? [satz`Zuletzt war ${neu.name} ${vorher.bei} im Amt.`] : []),
          ],
          bild: K.bild,
        }),
      },
    ];
  });
}

/** Warum es zum Duell kam, als erster Satz der Meldung. `{a}` = Forderer, `{b}` = Geforderter. */
const DUELL_ANLASS: Record<HerausforderungAnlass, string> = {
  fehde: "{a} und {b} können sich nicht leiden.",
  revanche: "{a} hatte mit {b} noch eine Rechnung offen.",
  alterklub: "{a} trat gegen den alten Klub an und suchte sich {b} aus.",
  zeitung: "Was {b} zuletzt in der Zeitung gesagt hatte, ließ {a} nicht auf sich sitzen.",
  derby: "Zum Derby hatte sich {a} ausgerechnet {b} ausgesucht.",
  lauf: "{a} war zuletzt glänzend in Form und forderte {b} heraus.",
  nachbarn: "In der Bestenliste standen {a} und {b} dicht beieinander.",
  krise: "Nach schwachen Wochen wollte sich {a} ausgerechnet an {b} wieder aufrichten.",
};

/**
 * H0: die Herausforderungen der Spieler (`lib/herausforderung`). Die eines Menschen kommt sicher, von den übrigen die größte
 * Sensation. Verfallene und gebremste Duelle sind keine Meldung. PP sind öffentlich, Werte und Moral bleiben draußen.
 */
function k18Herausforderung({ lage, eigene }: Umfeld): Kandidat[] {
  const faelle = herausforderungen(lage.saison.gameState)
    .filter((e) => e.matchdayId === lage.tag.matchdayId && e.ergebnis && e.ergebnis.ausgang !== "verfallen" && e.ergebnis.ausgang !== "gebremst")
    .filter((e) => eigene(e.forderer.teamId) || eigene(e.gefordert.teamId))
    .map((e) => {
      const mensch = klub(lage, e.forderer.teamId).mensch || klub(lage, e.gefordert.teamId).mensch;
      const gross = e.art === "david" ? (e.ergebnis!.ausgang === "forderer" ? 3 : e.ergebnis!.ausgang === "dagegen" ? 1 : 0) : 0;
      return { e, mensch, gewicht: (mensch ? 10 : 0) + gross };
    })
    .sort((a, b) => b.gewicht - a.gewicht || a.e.forderer.playerId.localeCompare(b.e.forderer.playerId));
  const menschen = faelle.filter((f) => f.mensch).slice(0, 2);
  const andere = faelle.filter((f) => !f.mensch).slice(0, menschen.length ? 1 : 2);
  return [...menschen, ...andere].flatMap(({ e, mensch }, i): Kandidat[] => {
    const a = lage.saison.spieler(e.forderer.playerId);
    const b = lage.saison.spieler(e.gefordert.playerId);
    if (!a || !b) return [];
    const { ausgang, ppForderer, ppGefordert } = e.ergebnis!;
    const david = e.art === "david";
    const dz = lage.saison.disziplinName(e.disciplineId).name;
    const sensation = david && ausgang === "forderer";
    const titel =
      sensation ? satz`${a.n} stürzt ${b.n}.`
      : ausgang === "dagegen" ? satz`${a.n} beißt sich durch.`
      : david ? satz`${a.n} wollte zu hoch hinaus.`
      : ausgang === "remis" ? satz`${a.n} und ${b.n} trennen sich ohne Sieger.`
      : ausgang === "forderer" ? satz`${a.n} hält Wort gegen ${b.n}.`
      : satz`${b.n} lässt ${a.n} abblitzen.`;
    const schluss =
      ausgang === "dagegen" ? satz`Verloren, aber ${b.n} hat geschwitzt.`
      : sensation ? satz`Damit hatte außer ${a.n} kaum jemand gerechnet.`
      : satz``;
    const vorweg = lage.w(`H0v${i}`, [satz`${DUELL_ANLASS[e.anlass].replace("{a}", a.name).replace("{b}", b.name)}`]);
    return [
      {
        z: i ? "H0b" : "H0",
        rubrik: "Duell",
        plaetze: ["C", "E", "G"],
        punkte: sensation ? 72 : mensch ? 60 : david ? 48 : 38,
        ereignis: true,
        pflicht: mensch && i === 0,
        klubs: [e.forderer.teamId, e.gefordert.teamId],
        spieler: [a.id, b.id],
        baue: () => ({
          titel,
          text: [satz`${vorweg} ${dz}: Am Ende stand es ${zahl(ppForderer)} zu ${zahl(ppGefordert)} PP. ${schluss}`],
          bild: sensation || ausgang === "forderer" || ausgang === "dagegen" ? a.bild : b.bild,
          fakten: [
            { feld: "Herausforderer", wert: a.name },
            { feld: "Herausgefordert", wert: b.name },
            { feld: "Anlass", wert: DUELL_ANLASS[e.anlass].replace("{a}", a.name).replace("{b}", b.name) },
            { feld: "Art", wert: david ? "David gegen Goliath" : "auf Augenhöhe" },
            { feld: "PP in der Disziplin", wert: `${a.name} ${zahl(ppForderer)}, ${b.name} ${zahl(ppGefordert)}` },
          ],
        }),
      },
    ];
  });
}

/**
 * K09: die Ansagen vor dem Spieltag (`lib/ansage/ansage.ts`). Eine verfehlte Ansage kommt in die Zeitung, die eines Menschen
 * sicher (vorher versprochen: „geht es schief, steht es morgen in der Zeitung“). Eine gehaltene nur, wenn sie mutig war.
 */
function k09Ansage({ lage, eigene }: Umfeld): Kandidat[] {
  const gs = lage.saison.gameState;
  const faelle = ansageEintraege(gs)
    .filter((e) => e.matchdayId === lage.tag.matchdayId && e.art !== "nichts" && eigene(e.teamId))
    .map((e) => ({ e, K: klub(lage, e.teamId), ergebnis: ansageErgebnis(gs, e) }));
  const gewicht = (f: (typeof faelle)[number]) => (f.K.mensch ? 2 : 0) + (f.e.mut === "mutig" ? 1 : 0);
  const sortiertNachGewicht = (liste: typeof faelle) => [...liste].sort((a, b) => gewicht(b) - gewicht(a) || a.K.id.localeCompare(b.K.id));
  // Höchstens zwei verfehlte, davon höchstens eine von der KI: sonst füllt sich die Ausgabe mit demselben Satz.
  const verfehlt = sortiertNachGewicht(faelle.filter((f) => f.ergebnis === "schief"));
  const schief = [...verfehlt.filter((f) => f.K.mensch), ...verfehlt.filter((f) => !f.K.mensch).slice(0, 1)].slice(0, 2);
  const gehalten = sortiertNachGewicht(faelle.filter((f) => f.ergebnis === "geklappt" && f.e.mut === "mutig")).slice(0, 1);
  return [...schief, ...gehalten].flatMap(({ e, K, ergebnis }, i): Kandidat[] => {
    const P = e.art === "spieler" && e.playerId ? lage.saison.spieler(e.playerId) : null;
    if (e.art === "spieler" && !P) return [];
    const dz = e.disciplineId ? lage.saison.disziplinName(e.disciplineId) : null;
    const daneben = ergebnis === "schief";
    return [
      {
        z: i ? "K09b" : "K09",
        rubrik: "Angesagt",
        plaetze: ["C", "E", "G"],
        punkte: daneben ? (K.mensch ? 66 : 42) : 55,
        ereignis: true,
        pflicht: daneben && K.mensch && i === 0,
        klubs: [K.id],
        spieler: P ? [P.id] : [],
        baue: () => {
          if (P) {
            return {
              titel: lage.w(`K09s${i}`, [satz`Falscher Held: ${P.n}.`, satz`${P.n} sollte es richten.`]),
              text: [satz`${K.Nom} ${K.v("hatte", "hatten")} ${P.n} vorher als Besten des Tages angekündigt. Am Ende war jemand anders vorn.`],
              bild: P.bild,
            };
          }
          const name = dz!.name;
          if (!daneben) {
            return {
              titel: lage.w(`K09g${i}`, [satz`Den Mund voll genommen und geliefert.`, satz`${K.Nom} ${K.v("hat", "haben")} es angesagt.`]),
              text: [satz`„Heute holen wir ${name}“, hieß es vorher ${K.bei}, und das als Außenseiter. Genau so kam es.`],
              bild: K.bild,
            };
          }
          const nachsatz =
            e.mut === "sicher"
              ? satz` Dabei galt man dort als Favorit.`
              : e.mut === "mutig"
                ? lage.w(`K09n${i}`, [satz` Als Außenseiter war das auch gewagt.`, satz` Die Werte hatten von Anfang an für andere gesprochen.`])
                : satz``;
          return {
            titel: lage.w(`K09d${i}`, [satz`Große Klappe, nichts dahinter.`, satz`${K.Nom} ${K.v("nimmt", "nehmen")} den Mund zu voll.`, satz`Angesagt und leer ausgegangen.`]),
            text: [
              lage.w(`K09x${i}`, [
                satz`„Heute holen wir ${name}“, hieß es vorher ${K.bei}. Daraus wurde nichts.${nachsatz}`,
                satz`${K.Nom} ${K.v("hatte", "hatten")} ${name} angesagt. Geholt hat es jemand anders.${nachsatz}`,
                satz`Vor dem Spieltag klang es ${K.bei} noch ganz sicher: ${name} gehört uns. Am Abend war davon nichts übrig.${nachsatz}`,
              ]),
            ],
            bild: K.bild,
          };
        },
      },
    ];
  });
}

/*
 * K11 bis K13 (W9): was die Klubs der Menschen selbst betrifft, Derby, Verletzte, neue Gesichter. Nur oeffentliche Zahlen.
 */
const menschKlubs = (lage: Lage) => [...lage.saison.klubs.values()].filter((k) => k.mensch).sort((a, b) => a.id.localeCompare(b.id));

/** K11: ein eigenes Derby an diesem Spieltag (Pflicht: eine Zeitung laesst kein Derby aus). */
function k11Derby({ lage }: Umfeld): Kandidat[] {
  const gs = lage.saison.gameState;
  const gemeldet = new Set<string>();
  return menschKlubs(lage).flatMap((K): Kandidat[] => {
    // Gewertete Derbys, nicht die Staerke von heute (lebendige Derbys koennen seitdem gewachsen sein).
    const paarung = (gs.seasonState.schedule ?? []).find((f) => f.matchdayId === lage.tag.matchdayId && (f.homeTeamId === K.id || f.awayTeamId === K.id));
    const gegnerId = paarung ? (paarung.homeTeamId === K.id ? paarung.awayTeamId : paarung.homeTeamId) : null;
    const rivale = gegnerId && derbyGewesen(gs, K.id, gegnerId, lage.tag.matchdayId) ? gegnerId : null;
    const G = rivale ? (lage.saison.klubs.get(rivale) ?? lage.saison.andere.get(rivale)) : null;
    const eigen = lage.tag.punkte.get(K.id);
    const fremd = rivale ? lage.tag.punkte.get(rivale) : undefined;
    if (!G || eigen == null || fremd == null || gemeldet.has(K.id) || gemeldet.has(G.id) || gemeldet.size) return [];
    gemeldet.add(K.id);
    gemeldet.add(G.id);
    // Lebendige Derbys: „Derby“ heisst nur das Duell unter Nachbarn.
    const wort = derbyBezeichnung(gs, K.id, G.id);
    const fern = wort !== "Derby";
    return [
      {
        z: "K11",
        rubrik: wort,
        plaetze: ["A", "C", "E"],
        punkte: 68,
        pflicht: true,
        ereignis: true,
        klubs: [K.id, G.id],
        spieler: [],
        baue: () => ({
          titel: fern
            ? eigen > fremd
              ? lage.w("K11rs", [satz`${K.Nom} ${K.v("schlägt", "schlagen")} den ${wort === "Erzrivale" ? "Erzrivalen" : "Rivalen"}.`, satz`Genugtuung für ${K.akk} gegen ${G.akk}.`])
              : eigen < fremd
                ? lage.w("K11rn", [satz`${G.Nom} ${G.v("triumphiert", "triumphieren")} über ${K.akk}.`, satz`Bittere Pleite für ${K.akk} gegen ${G.akk}.`])
                : lage.w("K11ru", [satz`Keine Entscheidung zwischen ${K.dat} und ${G.dat}.`, satz`Alte Rechnung bleibt offen.`])
            : eigen > fremd
              ? lage.w("K11s", [satz`Derbysieg für ${K.akk}.`, satz`${K.Nom} ${K.v("gewinnt", "gewinnen")} das Derby.`])
              : eigen < fremd
                ? lage.w("K11n", [satz`${G.Nom} ${G.v("holt", "holen")} das Derby.`, satz`Derbypleite für ${K.akk}.`])
                : lage.w("K11u", [satz`Derby ohne Sieger.`, satz`Remis im Derby.`]),
          text: [fern ? satz`Im Duell der Rivalen zwischen ${K.dat} und ${G.dat} steht es am Ende ${zahl(eigen)}:${zahl(fremd)}.` : satz`Im Derby zwischen ${K.dat} und ${G.dat} steht es am Ende ${zahl(eigen)}:${zahl(fremd)}.`],
          bild: (eigen >= fremd ? K : G).bild,
        }),
      },
    ];
  });
}

/** K16: ein Wanderpokal wurde an diesem Spieltag gestiftet oder neu ausgespielt (lebendige Derbys). */
function k16Pokal({ lage }: Umfeld): Kandidat[] {
  const gs = lage.saison.gameState;
  const lageDerby = derbyLebendig(gs) ? gs.seasonState.derbyLage : null;
  if (!lageDerby) return [];
  return Object.entries(lageDerby.paare)
    .sort(([a], [b]) => a.localeCompare(b))
    .flatMap(([paar, eintrag]): Kandidat[] => {
      const pokal = eintrag.pokal;
      if (!pokal || pokal.seasonId !== gs.seasonState.seasonId || pokal.matchdayId !== lage.tag.matchdayId) return [];
      const [a, b] = paar.split("|") as [string, string];
      const A = klub(lage, a);
      const B = klub(lage, b);
      if (!A || !B) return [];
      const H = pokal.halterTeamId === a ? A : pokal.halterTeamId === b ? B : null;
      const G = H === A ? B : A;
      const P = pokalWort(pokal.name);
      const grund = eintrag.grund;
      const grundText = derbyGrundText(gs, a, b);
      const stand = pokal.punkte ? `${zahl(pokal.punkte[0])}:${zahl(pokal.punkte[1])}` : "";
      const k = `K16${paar}`;
      let titel: Text;
      let text: Text[];
      if (pokal.ereignis === "neu") {
        const spieler = grund?.art === "weggeschnappt" ? (lage.saison.spieler(grund.playerId!)?.n ?? null) : null;
        const ergebnis = grund?.punkte ? `${zahl(grund.punkte[0])}:${zahl(grund.punkte[1])}` : "";
        titel =
          grund?.art === "weggeschnappt" && spieler
            ? lage.w(`${k}tw`, [satz`Der Streit um ${spieler} ist nicht vorbei.`, satz`${spieler} entzweit ${A.akk} und ${B.akk}.`, satz`Zoff um ${spieler}: jetzt geht es um mehr.`])
            : grund?.art === "wortbruch"
              ? lage.w(`${k}tb`, [satz`Gebrochenes Wort vergiftet die Stimmung.`, satz`Wortbruch mit Folgen zwischen ${A.dat} und ${B.dat}.`, satz`Vertrauen weg, Fehde da.`])
              : lage.w(`${k}te`, [satz`Das ${ergebnis} lässt ${A.akk} und ${B.akk} nicht los.`, satz`Nach dem ${ergebnis} ist der Frieden dahin.`, satz`Ein ${ergebnis}, das noch lange nachhallt.`]);
        const vergabe = H
          ? lage.w(`${k}vh`, [satz` Vorerst ${H.v("hält", "halten")} ${H.nom} ${P.akk}.`, satz` Den ersten Zugriff ${H.v("hat", "haben")} ${H.nom}.`, satz` Fürs Erste steht ${P.nom} ${H.bei}.`])
          : lage.w(`${k}vo`, [satz` Vergeben wird ${P.nom} erst mit dem ersten Sieg.`, satz` Wer das nächste Duell gewinnt, nimmt ${P.akk} mit.`, satz` Noch hat keiner ${P.akk} in den Händen.`]);
        text = [
          [
            ...(grundText ?? []),
            ...lage.w(`${k}x`, [
              satz` Von nun an geht es zwischen beiden um ${P.akk}.`,
              satz` Ab sofort steht zwischen beiden ${P.nom} auf dem Spiel.`,
              satz` Die nächsten Duelle bringen einen Preis mit, ${P.akk}.`,
            ]),
            ...vergabe,
          ],
        ];
      } else if (pokal.ereignis === "remis") {
        titel = lage.w(`${k}tr`, [satz`Keiner bekommt ${P.akk} allein.`, satz`${A.Nom} und ${B.nom} finden keinen Sieger.`, satz`Der Streit geht in die nächste Runde.`]);
        text = [
          [
            ...satz`${A.Nom} und ${B.nom} trennen sich ${stand}. `,
            ...(H ? satz`Damit bleibt ${P.nom} ${H.bei}.` : satz`Auf den ersten Sieger wartet ${P.nom} weiter.`),
          ],
        ];
      } else {
        const gewonnen = pokal.ereignis === "gewonnen";
        titel = gewonnen
          ? lage.w(`${k}tg`, [satz`${H!.Nom} ${H!.v("entreißt", "entreißen")} ${G.dat} ${P.akk}.`, satz`${H!.Nom} ${H!.v("holt", "holen")} sich ${P.akk}.`, satz`Triumph für ${H!.akk} im Streit mit ${G.dat}.`])
          : lage.w(`${k}tv`, [satz`${H!.Nom} ${H!.v("gibt", "geben")} ${P.akk} nicht her.`, satz`${G.Nom} ${G.v("beißt", "beißen")} sich an ${H!.dat} die Zähne aus.`, satz`Wieder nichts für ${G.akk}.`]);
        text = [
          [
            ...satz`${H!.Nom} ${H!.v("gewinnt", "gewinnen")} ${stand} gegen ${G.akk} und `,
            ...(gewonnen ? satz`${H!.v("nimmt", "nehmen")} ${P.akk} mit nach Hause.` : satz`${H!.v("behält", "behalten")} ${P.akk}.`),
          ],
        ];
      }
      return [
        {
          z: "K16",
          rubrik: derbyBezeichnung(gs, a, b),
          plaetze: ["C", "E", "G"],
          punkte: A.mensch || B.mensch ? 64 : 48,
          ereignis: true,
          klubs: [a, b],
          spieler: [],
          baue: () => ({ titel, text, bild: (H ?? A).bild }),
        },
      ];
    });
}

/** K12: Ausfaelle in den Klubs der Menschen. */
function k12Verletzt({ lage }: Umfeld): Kandidat[] {
  const eigene = new Set(menschKlubs(lage).map((k) => k.id));
  const faelle = lage.tag.verletzte.filter((v) => eigene.has(v.klubId)).sort((a, b) => b.spieltage - a.spieltage || a.spielerId.localeCompare(b.spielerId));
  const v = faelle[0];
  const P = v ? lage.saison.spieler(v.spielerId) : null;
  if (!v || !P) return [];
  const K = klub(lage, v.klubId);
  const dauer = v.dauer.min !== v.dauer.max ? `in den nächsten ${spanneDativ(v.dauer)}` : v.dauer.max === 1 ? "am nächsten Spieltag" : `in den nächsten ${zahlwort(v.dauer.max)} Spieltagen`;
  const weitere = faelle.filter((x) => x.klubId === v.klubId).length - 1;
  return [
    {
      z: "K12",
      rubrik: "Verletzung",
      plaetze: ["C", "E", "G"],
      punkte: 60,
      ereignis: true,
      klubs: [K.id],
      spieler: [P.id],
      baue: () => {
        // 02.01. (Grund und Folge): Diagnose, was fehlt, wer am naechsten dran ist.
        const wer = einordneSpieler(lage.saison, v.spielerId, lage.nr);
        const E = wer?.ersatzId ? lage.saison.spieler(wer.ersatzId) : null;
        const stark = wer?.staerksteDisziplin ? lage.saison.disziplinName(wer.staerksteDisziplin.id) : null;
        const beitrag = wer && wer.einsaetze > 0 ? satz` Damit fehlen ${komma(wer.pp, 1)} PP aus ${zahl(wer.einsaetze)} ${wer.einsaetze === 1 ? "Einsatz" : "Einsätzen"}${stark ? `, die meisten davon ${stark.im}` : ""}.` : satz` Bisher kam ${P.n} noch nicht zum Einsatz.`;
        const folge = E ? satz` Am nächsten dran ist ${E.n}.` : [];
        return {
          titel: wer?.rolle === "leistungstraeger" ? satz`${K.Nom} ${K.v("verliert", "verlieren")} ${K.v("den", "den")} Besten: ${P.n} fällt aus.` : satz`${P.n} fällt ${K.bei} ${dauer} aus.`,
          text: [satz`${v.diagnose ? `${v.diagnose}: ` : ""}${P.n} fehlt ${K.dat} ${dauer}.${beitrag}${folge}${weitere > 0 ? ` Dazu fällt noch ${weitere === 1 ? "ein weiterer Spieler" : `${zahlwort(weitere)} weitere Spieler`} aus.` : ""}`],
          bild: P.bild,
          fakten: [
            { feld: "Diagnose", wert: v.diagnose ?? "nicht bekannt" },
            { feld: "Ausfall", wert: dauer },
            ...(E ? [{ feld: "Nächster Mann", wert: E.name }] : []),
          ],
        };
      },
    },
  ];
}

/** K13: neue Gesichter in den Klubs der Menschen (ohne den Startdraft). */
function k13Zugang({ lage }: Umfeld): Kandidat[] {
  const gs = lage.saison.gameState;
  const eigene = new Set(menschKlubs(lage).map((k) => k.id));
  const neu = lage.saison.wechsel.filter((w) => {
    if (!w.zuId || !eigene.has(w.zuId) || w.tag !== lage.nr) return false;
    const zeile = gs.rosters.find((r) => r.teamId === w.zuId && r.playerId === w.spielerId);
    return Boolean(zeile) && !zeile!.draftPickS1;
  });
  const klubId = neu[0]?.zuId;
  if (!klubId) return [];
  const namen = neu.filter((w) => w.zuId === klubId).flatMap((w) => lage.saison.spieler(w.spielerId) ?? []).slice(0, 3);
  if (!namen.length) return [];
  const K = klub(lage, klubId);
  return [
    {
      z: "K13",
      rubrik: "Neu im Klub",
      plaetze: ["C", "E", "G"],
      punkte: 56,
      ereignis: true,
      klubs: [K.id],
      spieler: namen.map((p) => p.id),
      baue: () => ({
        titel: lage.w("K13t", [satz`Neue Gesichter bei ${K.dat}.`, satz`${K.Nom} ${K.v("legt", "legen")} nach.`]),
        text: [satz`${reihe(namen.map((p) => p.n))} ${namen.length === 1 ? "gehört" : "gehören"} jetzt zu ${K.dat}.`],
        bild: namen[0]!.bild,
      }),
    },
  ];
}

/** Die Ereignis-Bausteine einer Lage. `mitAndererLiga`: die andere Liga hat keine eigene Lage, ihr Größtes kommt hier mit. */
/**
 * K15 „Ausgepackt“ (Presse P1): ein Spieler redet mit dem Boten, ein Klub hört es als Erster. Der Grund ist immer wahr.
 * Nur aus den gemerkten Blatt-Einträgen dieses Spieltags, unabhängig davon, wer liest (Mensch und KI gleich).
 */
export function presseKandidaten(lage: Lage): Kandidat[] {
  const gs = lage.saison.gameState;
  const faelle = (gs.seasonState.presse ?? [])
    .filter((s) => s.seasonId === gs.season.id)
    .flatMap((s) => s.blatt.filter((b) => b.t === lage.nr).map((b) => ({ s, b })))
    // Kommt an einem Tag mehr als ein Blatt zur selben Geschichte, zählt das neueste.
    .filter((x, i, alle) => !alle.some((y, j) => j > i && y.s === x.s))
    .filter((x) => x.b.f != null)
    .sort((a, b) => b.b.h - a.b.h || a.s.teamId.localeCompare(b.s.teamId))
    // Der Rang zählt über BEIDE Ligen: er wählt die Fassung, damit nie zwei Meldungen einer Ausgabe gleich klingen.
    .map((x, rang) => ({ ...x, rang }));
  return faelle
    .filter((x) => lage.saison.klubs.has(x.s.teamId))
    .slice(0, 2)
    .flatMap(({ s, b, rang }, i): Kandidat[] => {
      const P = lage.saison.spieler(b.p);
      if (!P) return [];
      const K = klub(lage, s.teamId);
      const lob = b.art === "lob";
      /** Feste Fassung je Spieltag, um den Rang versetzt. */
      const w = <T,>(liste: readonly T[]) => liste[(lage.nr + rang) % liste.length]!;
      return [
        {
          z: i ? "K15b" : "K15",
          rubrik: lob ? "Lob aus der Kabine" : w(["Ausgepackt", "Klartext", "Nachgefragt"]),
          plaetze: b.h >= 3 ? ["A", "C"] : b.h === 2 ? ["C", "E"] : ["E", "G", "C"],
          punkte: lob ? 40 : [0, 46, 62, 80][b.h]!,
          ereignis: true,
          pflicht: true,
          klubs: [K.id],
          spieler: [P.id],
          baue: () => {
            const f = b.f!;
            const V = "v" in f ? lage.saison.spieler(f.v) : null;
            const t = presseSaetze(f, { name: P.name, gender: P.roh.gender, vergleich: V?.name, klub: { id: K.id, name: K.name } });
            /** Die Sätze sind reine Strings; die Namen darin werden wieder zu Verweisen. */
            const verlinkt = (s: string) => {
              const teile = [{ name: P.name, n: P.n }, { name: K.name, n: K.n }, ...(V ? [{ name: V.name, n: V.n }] : [])];
              const muster = new RegExp(`(${teile.map((x) => x.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})`);
              return s.split(muster).reduce((bisher, st) => satz`${bisher}${teile.find((x) => x.name === st)?.n ?? st}`, satz``);
            };
            const anfang =
              b.art === "lauter"
                ? w([satz`Um ${P.n} wird es lauter.`, satz`Die Sache um ${P.n} kocht weiter.`, satz`${P.n} ist das Gespräch der Liga.`])
                : b.art === "mehr"
                  ? w([satz`Auch ${P.n} meldet sich zu Wort.`, satz`${K.Bei} redet jetzt auch ${P.n}.`, satz`Der Nächste am Mikrofon ist ${P.n}.`])
                  : null;
            const q = satz`„${verlinkt(t.zitat)}${/[?!]$/.test(t.zitat) ? "" : "."}“`;
            const zitat = w([satz`Dem Arenaboten sagt ${P.n}: ${q}`, satz`${P.n} sagt: ${q}`, satz`Im Arenaboten erklärt ${P.n}: ${q}`]);
            const folge =
              b.art === "lauter"
                ? w([
                    satz`Nach dem verlorenen Duell hört jeder hin, und eine Antwort gibt es nicht.`,
                    satz`Geantwortet hat ${K.bei} bisher niemand, und die Niederlage hat die Sache nicht kleiner gemacht.`,
                    satz`Mit der Niederlage im Rücken klingt das gleich noch schärfer.`,
                  ])
                : verlinkt(t.folge);
            // Steht der Satz schon in der Überschrift, wird er im Text nicht wiederholt.
            const absatz = t.titel.includes(t.zitat) ? verlinkt(t.kern) : satz`${zitat} ${verlinkt(t.kern)}`;
            return { titel: verlinkt(t.titel), text: [anfang ? satz`${anfang} ${absatz}` : absatz, ...(folge.length ? [folge] : [])], bild: P.bild };
          },
        },
      ];
    });
}

export function ereignisKandidaten(lage: Lage, mitAndererLiga: boolean): Kandidat[] {
  const umfeld: Umfeld = {
    lage,
    eigene: (id) => lage.saison.klubs.has(id) || (mitAndererLiga && lage.saison.andere.has(id)),
    heute: abweichungenAm(lage.saison.gameState, lage.tag.matchdayId),
  };
  const fortsetzung = k03Fortsetzung(umfeld);
  // Wer „schon wieder“ überrascht, steht in der Fortsetzung und nicht noch einmal als neue Sensation da.
  const schonErzaehlt = new Set(fortsetzung.flatMap((k) => k.spieler));
  const neu = [k01Sensation, k02Absturz].flatMap((f) => f(umfeld)).filter((k) => !k.spieler.some((id) => schonErzaehlt.has(id)));
  return [...neu, ...fortsetzung, ...[k04Oeffentlich, k05Revanche, k06AlterKlub, k07Freunde, k08Spielerserie, k09Ansage, k18Herausforderung, k10Managerwechsel, k11Derby, k12Verletzt, k13Zugang, k14Heimkehr, k16Pokal].flatMap((f) => f(umfeld))];
}
