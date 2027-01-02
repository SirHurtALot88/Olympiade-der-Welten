/**
 * DIE FUELLREGEL (Abschnitt 9.3): sammeln, bewerten, Aufmacher zuerst, Abwechslung, nie leer. EINE Zeitung fuer alle
 * (23.12., docs/design/arenabote-dynamisch-23-12.md Abschnitt 4): wer sie liest und wem ein Klub gehoert, aendert nichts.
 * Fertige Ausgaben liegen eingefroren im Spielstand (`seasonState.zeitungsArchiv`, `lib/zeitung/archiv.ts`); was dort fehlt,
 * entsteht aus den gebuchten Zahlen. Die Ausgaben davor werden mitgerechnet, damit kein Baustein zweimal hintereinander am
 * selben Platz steht.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { gedaechtnisVon, type TextGedaechtnis } from "@/lib/text/textbausteine";
import { loreKurzFuer, loreTextFuer } from "@/lib/lore/spieler-lore";
import { erkenneNamen } from "@/lib/namen/erkennen";
import { baueAusblick, hatAusblick } from "@/lib/zeitung/ausblick";
import { alsKlartext, fassungsWahl, mitGelesen, type Kandidat, type Lage, type Vorgeschichte } from "@/lib/zeitung/baustein";
import { buntKandidaten, z57 } from "@/lib/zeitung/bausteine-bunt";
import { ereignisKandidaten, presseKandidaten } from "@/lib/zeitung/bausteine-ereignisse";
import { geruechtKandidaten } from "@/lib/zeitung/bausteine-geruechte";
import { kontoKandidaten } from "@/lib/zeitung/bausteine-konto";
import { sonderKandidaten } from "@/lib/zeitung/bausteine-sonder";
import { sportKandidaten, tabellenZeilen, z01 } from "@/lib/zeitung/bausteine-sport";
import { transferKandidaten } from "@/lib/zeitung/bausteine-transfer";
import { warumKandidaten } from "@/lib/zeitung/bausteine-warum";
import { faktenZu } from "@/lib/zeitung/fakten";
import { kuerzelVon, verlinke } from "@/lib/zeitung/verlinken";
import { baueBlatt } from "@/lib/zeitung/blaetter";
import { baueDraftMeldungen, fertigerDraft } from "@/lib/zeitung/draft";
import { doppelte, wendungen } from "@/lib/zeitung/doppelt";
import { fertigeSpieltage, ladeSaison, tabelle, zeitungsLigen, type LigaNummer, type Saison, type Tag } from "@/lib/zeitung/lage";
import { satz, streu } from "@/lib/zeitung/sprache";
import type { Ausgabe, AusgabeArt, Bild, Inhalt, Meldung, Platz, Text } from "@/lib/zeitung/typen";

/** Reihenfolge des Fuellens: Tabelle, Aufmacher, Mitte, Kasten, Geruechte, Welt, Kurz notiert. */
const FOLGE: Platz[] = ["B", "A", "C", "C", "C", "F", "D", "D", "E", "E", "G", "G"];

type Wahl = { k: Kandidat; platz: Platz; fest?: boolean };

/** Was in den Sonderausgaben sicher steht, wenn es etwas zu melden gibt. Der Rest fuellt sich wie gewohnt. */
const PFLICHT: Record<Exclude<AusgabeArt, "draft">, Array<[Platz, string]>> = {
  normal: [],
  halbzeit: [["A", "Z16"], ["B", "Z01"], ["C", "Z15"], ["C", "Z30"], ["F", "Z33"], ["G", "Z58"]],
  saisonende: [["A", "Z16"], ["B", "Z01"], ["C", "Z25"], ["C", "Z10"], ["C", "Z15"], ["E", "Z49"], ["F", "Z59"], ["G", "Z56"], ["G", "Z18"]],
};

/**
 * NEUE AUSWAHL (Spiele mit Saisonkalender, Gesamtkonzept P9): eine Meldung steht nur da, wenn sie aussergewoehnlich ist oder
 * eine Folge hat. Diese Bausteine sind reines Beiwerk (Keller, Kantersieg, Disziplin- und Helfer-Kuer, Zitat, Kabine,
 * Spruchband, Leserbrief, Kleinanzeige, Ranglisten, Talentgemunkel, Auslandsblick) und entfallen dort. Aufgefuellt wird nicht:
 * gibt es nur fuenf gute Meldungen, hat die Zeitung fuenf.
 */
const BEIWERK = new Set(["Z02", "Z05", "Z09", "Z11", "Z12", "Z17", "Z28", "Z32", "Z39", "Z40", "Z46", "Z53", "Z54", "Z55", "Z56", "Z57", "Z59"]);

export function ausgabeArt(saison: Pick<Saison, "halbzeit" | "letzterSpieltag">, nr: number): AusgabeArt {
  return nr === saison.letzterSpieltag ? "saisonende" : nr === saison.halbzeit ? "halbzeit" : "normal";
}

function baueLage(saison: Saison, tag: Tag, vorher8: Vorgeschichte, zitiert: Set<string>, versuch: { n: number }, gedaechtnis: TextGedaechtnis): Lage {
  const i = saison.tage.indexOf(tag);
  const davor = i > 0 ? saison.tage[i - 1]! : null;
  return {
    saison,
    tag,
    nr: tag.nr,
    tabelle: tabelle(saison, saison.klubs, tag.nr),
    vorher: davor ? tabelle(saison, saison.klubs, davor.nr) : null,
    w: fassungsWahl(saison.saveId, saison.nummer, tag.nr, vorher8.texte, zitiert, versuch),
    vorher8,
    gedaechtnis,
    versuch,
    art: ausgabeArt(saison, tag.nr),
  };
}

/** Zwei gleichberechtigte Ligen: eine Tabellen-Meldung mit beiden Spitzen (je die ersten fuenf). */
function beideTabellen(haupt: Lage, neben: Lage): Kandidat[] {
  const [a] = z01(haupt, []);
  const [b] = z01(neben, []);
  if (!a || !b) return a ? [a] : b ? [b] : [];
  return [
    {
      ...a,
      rubrik: `Tabellen nach Spieltag ${haupt.nr}`,
      klubs: [...a.klubs, ...b.klubs],
      baue: (platz) => {
        const eins = a.baue(platz);
        const zwei = b.baue(platz);
        return {
          titel: eins.titel,
          textIds: [...(eins.textIds ?? []), ...(zwei.textIds ?? [])],
          text: [...eins.text, satz`Liga ${neben.saison.liga!}: ${zwei.titel}`],
          tabelle: [...tabellenZeilen(haupt, 5, 0), ...tabellenZeilen(neben, 5, 0)],
        };
      },
    },
  ];
}

/** Alle Kandidaten einer Ausgabe. Mit zweiter Liga (`neben`) liefern beide, jede Meldung traegt dann ihre Liga. */
function kandidaten(lage: Lage, neben: Lage | null): Kandidat[] {
  const auswahlNeu = lage.saison.auswahlNeu;
  const aus = (l: Lage, andere: ReturnType<typeof tabelle>) => {
    const alle = [...sportKandidaten(l, andere), ...warumKandidaten(l), ...buntKandidaten(l), ...sonderKandidaten(l), ...presseKandidaten(l), ...geruechtKandidaten(l), ...kontoKandidaten(l), ...transferKandidaten(l)];
    // Wer seine Laufbahn beendet, steht nicht zugleich als bloßer Ausfall da.
    const abschied = new Set(alle.filter((k) => k.z === "Z25").flatMap((k) => k.spieler));
    const ohneAbschied = (k: Kandidat) => !((k.z === "Z23" || k.z === "K12") && k.spieler.some((id) => abschied.has(id)));
    if (!auswahlNeu) return alle.filter(ohneAbschied);
    const ereignisse = ereignisKandidaten(l, !neben);
    // Wer schon als eigener Ausfall gemeldet wird (K12), steht nicht auch noch als „Ausfall des Spieltags“ da.
    const eigenVerletzt = new Set(ereignisse.filter((k) => k.z === "K12").flatMap((k) => k.spieler));
    return [...alle.filter((k) => !BEIWERK.has(k.z) && !k.beiwerk && !(k.z === "Z23" && k.spieler.some((id) => eigenVerletzt.has(id)))), ...ereignisse].filter(ohneAbschied);
  };
  // Höchstens zwei Presse-Meldungen je Ausgabe (Ausgepackt und Gerüchte zusammen), die schwersten zuerst.
  const hoechstensZwei = (liste: Kandidat[]) => {
    const zuViel = liste.filter((k) => /^K1[57]/.test(k.z)).sort((a, b) => b.punkte - a.punkte).slice(2);
    return liste.filter((k) => !zuViel.includes(k));
  };
  if (!neben) return hoechstensZwei(aus(lage, tabelle(lage.saison, lage.saison.andere, lage.nr)));
  const mitLiga = (l: Lage) =>
    aus(l, [])
      .filter((k) => k.z !== "Z01")
      // Die Rangliste nennt keinen Klub in den Schluesseln, zaehlt aber nur ihre Liga.
      .map((k) => (k.klubs.length || k.rubrik === "Rangliste" ? { ...k, rubrik: `${k.rubrik} · Liga ${l.saison.liga}` } : k))
      // Ereignisse beider Ligen stehen nebeneinander: die zweite Liga bekommt eigene Kennungen, sonst bliebe je Art nur eines.
      .map((k) => (k.ereignis && l === neben ? { ...k, z: `${k.z}n` } : k));
  // Ein Wechsel zwischen den Ligen steht nur einmal da.
  const wechselDa = new Set<string>();
  const einmal = (k: Kandidat) => {
    if (!/^T0/.test(k.z)) return true;
    const schluessel = `${k.z.replace(/n$/, "")}|${k.spieler[0]}`;
    if (wechselDa.has(schluessel)) return false;
    wechselDa.add(schluessel);
    return true;
  };
  return [...beideTabellen(lage, neben), ...hoechstensZwei([...mitLiga(lage), ...mitLiga(neben)]).filter(einmal)];
}

function fuelle(lage: Lage, neben: Lage | null, vorige: ReadonlyMap<string, Platz>): Wahl[] {
  const alle = kandidaten(lage, neben);
  const gewaehlt: Wahl[] = [];
  const offeneSlots = [...FOLGE];
  for (const [platz, z] of lage.art === "draft" ? [] : PFLICHT[lage.art]) {
    const k = alle.find((c) => c.z === z && c.plaetze.includes(platz) && !gewaehlt.some((g) => g.k === c));
    if (!k) continue;
    gewaehlt.push({ k, platz, fest: true });
    offeneSlots.splice(offeneSlots.indexOf(platz), 1);
  }
  // Was ein Brief versprochen hat, steht fest, bevor die uebrigen Plaetze vergeben werden.
  for (const k of alle.filter((c) => c.pflicht)) {
    const platz = k.plaetze.find((p) => offeneSlots.includes(p));
    if (!platz) continue;
    gewaehlt.push({ k, platz, fest: true });
    offeneSlots.splice(offeneSlots.indexOf(platz), 1);
  }
  const zMal = () => new Set(gewaehlt.map((g) => g.k.z));
  const zuOft = (k: Kandidat) =>
    k.klubs.some((id) => gewaehlt.filter((g) => g.platz !== "B" && g.k.klubs.includes(id)).length >= 2) ||
    k.spieler.some((id) => gewaehlt.filter((g) => g.k.spieler.includes(id)).length >= 2);
  // Bei zwei Ligen wechseln sich die Meldungen ab: jede schon gedruckte aus derselben Liga kostet ein paar Punkte.
  const nebenKlubs = neben?.saison.klubs;
  const ligaDrin = (k: Kandidat) =>
    nebenKlubs && k.klubs.length
      ? gewaehlt.filter((g) => g.platz !== "B" && g.k.klubs.length && nebenKlubs.has(g.k.klubs[0]!) === nebenKlubs.has(k.klubs[0]!)).length
      : 0;
  const wert = (k: Kandidat) =>
    k.ereignis ? k.punkte - ligaDrin(k) * 2 : k.punkte + (streu(`${lage.saison.saveId}:${k.z}:${lage.nr}`) % 16) - (vorige.has(k.z) ? 14 : 0) - ligaDrin(k) * 6;
  for (const platz of offeneSlots) {
    const benutzt = zMal();
    const offen = alle.filter((k) => k.plaetze.includes(platz) && !benutzt.has(k.z) && !zuOft(k));
    if (platz === "G" && !lage.saison.auswahlNeu && !benutzt.has("Z57")) {
      const anzeige = z57(lage, new Map(gewaehlt.map((g) => [g.k.z, g.k.klubs])));
      if (anzeige) offen.push(anzeige);
    }
    const frisch = platz === "B" ? offen : offen.filter((k) => k.ereignis || vorige.get(k.z) !== platz);
    const beste = (frisch.length ? frisch : offen).sort((a, b) => wert(b) - wert(a))[0];
    if (beste) gewaehlt.push({ k: beste, platz });
  }
  // Was sicher stehen soll und leer ausging, verdraengt in der Mitte die schwaechste frei gewaehlte Meldung.
  for (const k of alle.filter((c) => c.sicher)) {
    if (gewaehlt.some((g) => g.k.z === k.z)) continue;
    const weicht = gewaehlt.filter((g) => g.platz !== "A" && k.plaetze.includes(g.platz) && !g.fest && !g.k.ereignis).sort((a, b) => wert(a.k) - wert(b.k))[0];
    if (weicht) weicht.k = k;
  }
  return gewaehlt;
}

/**
 * Gesichter (Chris, 23.12.): jede Meldung ueber einen Spieler bekommt sein Portraet, jede Listenzeile und der Kasten ein
 * Mini-Bild, sobald dort ein Spieler genannt wird. An EINER Stelle, damit auch neue Bausteine es ohne Zutun haben.
 */
export function mitPortraets(m: Meldung, spieler: (id: string) => { bild: Bild } | null): Meldung {
  const vonText = (t: Text) => {
    const s = t.find((x) => typeof x !== "string" && x.art === "spieler");
    return s && typeof s !== "string" ? spieler(s.id)?.bild : undefined;
  };
  // Ein vorhandenes Bild bleibt (z. B. das Wappen beim Meister).
  const bild = m.bild ?? (m.spieler.length ? spieler(m.spieler[0]!)?.bild : undefined);
  const liste = m.liste && { ...m.liste, zeilen: m.liste.zeilen.map((z) => ({ ...z, bild: vonText(z.name) })) };
  const kasten = m.kasten && { ...m.kasten, bild: vonText(m.kasten.text) };
  return { ...m, ...(bild ? { bild } : {}), ...(liste ? { liste } : {}), ...(kasten ? { kasten } : {}) };
}

/** Alles Lesbare einer Meldung: damit merkt sich die naechste Ausgabe, was schon dastand. */
function lesetext(m: Meldung): string {
  return [m.titel, m.unter, ...m.text, m.zitat?.text].map(alsKlartext).join("\n");
}

/**
 * Alle Ausgaben der Saison bis Spieltag `bisNr`, in Reihenfolge. Was eingefroren ist, bleibt wie gedruckt; der Rest entsteht
 * aus dem Spielstand und baut dabei auf den Ausgaben davor auf.
 */
export function baueReihe(
  gameState: GameState,
  saveId: string,
  bisNr: number,
): { saison: Saison; neben: Saison | null; beide: boolean; reihe: Array<{ nr: number; meldungen: Meldung[]; neu: boolean }> } {
  const { haupt, beide } = zeitungsLigen(gameState);
  const saison = ladeSaison(gameState, { saveId, liga: haupt });
  const zweite: LigaNummer | null = beide && haupt ? (haupt === 1 ? 2 : 1) : null;
  const nebenSaison = zweite ? ladeSaison(gameState, { saveId, liga: zweite }) : null;
  const archiv = new Map(
    (gameState.seasonState.zeitungsArchiv ?? []).filter((e) => e.seasonId === gameState.season.id).map((e) => [e.nr, e.meldungen]),
  );
  let vorige = new Map<string, Platz>();
  // Eingefrorene Ausgaben stehen schon im Gedaechtnis des Spielstands, frisch gebaute kommen hier dazu.
  let gedaechtnis = gedaechtnisVon(gameState, "zeitung");
  const vorher8: Vorgeschichte = { texte: [], geruechte: [], ausgaben: [] };
  const reihe: Array<{ nr: number; meldungen: Meldung[]; neu: boolean }> = [];
  for (const [i, tag] of saison.tage.entries()) {
    if (tag.nr > bisNr) break;
    const gedruckt = archiv.get(tag.nr);
    const zitiert = new Set<string>(); // beide Ligen teilen ihn: kein Zitat steht zweimal in einer Ausgabe
    const versuch = { n: 0 }; // beide Ligen teilen ihn: so weicht eine Meldung auf eine andere Fassung aus
    const seite = new Set<string>();
    /** Neue Auswahl: steht eine Wendung schon auf der Seite, wird eine andere Fassung probiert; weggelassen wird nichts. */
    const ohneDoppelte = (k: Kandidat, platz: Platz): Inhalt => {
      if (!saison.auswahlNeu) return k.baue(platz);
      const vorher = [...zitiert];
      const setze = (zitate: string[]) => {
        zitiert.clear();
        zitate.forEach((z) => zitiert.add(z));
      };
      let beste: { inhalt: Inhalt; treffer: number; zitate: string[] } | null = null;
      for (let n = 0; n < 6 && beste?.treffer !== 0; n += 1) {
        versuch.n = n;
        setze(vorher);
        const inhalt = k.baue(platz);
        const treffer = doppelte(inhalt, seite);
        if (!beste || treffer < beste.treffer) beste = { inhalt, treffer, zitate: [...zitiert] };
      }
      versuch.n = 0;
      setze(beste!.zitate);
      wendungen(beste!.inhalt).forEach((w) => seite.add(w));
      return beste!.inhalt;
    };
    const frischGebaut = () => {
      const lage = baueLage(saison, tag, vorher8, zitiert, versuch, gedaechtnis);
      const kuerzel = kuerzelVon(saison, tag.nr);
      const tabellen = { jetzt: lage.tabelle, vorher: lage.vorher, andere: tabelle(saison, saison.andere, tag.nr) };
      return fuelle(lage, nebenSaison ? baueLage(nebenSaison, nebenSaison.tage[i]!, vorher8, zitiert, versuch, gedaechtnis) : null, vorige).map(({ k, platz }) => {
        // Wer der Spieler ist; gedruckt nur, wenn die Meldung der grosse Aufmacher wird.
        const lore = saison.auswahlNeu && k.spieler.length === 1 ? werIstDas(saison.spieler(k.spieler[0]!)?.roh.lore, k.spieler[0]!) : null;
        const roh = mitPortraets(
          {
            ...ohneDoppelte(k, platz),
            ...(lore ? { lore: erkenneNamen(/[.!?…]["“”]?$/.test(lore) ? lore : `${lore}.`, saison.gameState, k.spieler[0]) } : {}),
            z: k.z,
            platz,
            rubrik: platz === "A" ? `Aufmacher · ${k.rubrik}` : k.rubrik,
            klubs: k.klubs,
            spieler: k.spieler,
          },
          saison.spieler,
        );
        const m = verlinke(roh, saison, tag.nr, kuerzel);
        return { ...m, fakten: faktenZu(m, saison, tag, tabellen) };
      });
    };
    const meldungen = gedruckt ?? frischGebaut();
    reihe.push({ nr: tag.nr, meldungen, neu: !gedruckt });
    if (!gedruckt) gedaechtnis = mitGelesen(gedaechtnis, meldungen.flatMap((m) => m.textIds ?? []));
    vorher8.ausgaben = [...vorher8.ausgaben, { nr: tag.nr, meldungen }];
    vorige = new Map(meldungen.map((m) => [m.z, m.platz]));
    vorher8.texte = [...vorher8.texte, meldungen.map(lesetext).join("\n")].slice(-8);
    const geruechte = meldungen.filter((m) => m.z === "Z31").map((m) => ({ klubId: m.klubs[0]!, spielerId: m.spieler[0]! }));
    vorher8.geruechte = [...vorher8.geruechte, geruechte].slice(-8);
  }
  return { saison, neben: nebenSaison, beide, reihe };
}

/** Die Draft-Ausgabe („Spieltag 0“), frisch aus dem Draft-Verlauf gebaut. */
export function draftMeldungen(gameState: GameState, saveId: string): Meldung[] {
  if (!fertigerDraft(gameState)) return [];
  const { haupt, beide } = zeitungsLigen(gameState);
  const saison = ladeSaison(gameState, { saveId, liga: haupt });
  const zweite = beide && haupt ? ladeSaison(gameState, { saveId, liga: haupt === 1 ? 2 : 1 }) : null;
  return baueDraftMeldungen(saison, zweite).map((m) => mitPortraets(m, saison.spieler));
}

/**
 * Bis zur Halbzeit (vor dem Fenster zur Saisonmitte) laesst sich die Draft-Ausgabe noch sauber bauen, auch in einem Stand, der
 * beim ersten Spieltag noch ohne sie war. Danach gibt es sie nur, wenn sie eingefroren ist.
 */
export function draftAusgabeNachholbar(gameState: GameState): boolean {
  return fertigeSpieltage(gameState).length < Math.floor(gameState.season.matchdayIds.length / 2);
}

/** Welche Ausgaben es gibt. Die Draft-Ausgabe (0) erscheint mit dem Ende des Drafts und bleibt danach im Archiv. */
export function verfuegbareAusgaben(gameState: GameState): number[] {
  const fertig = fertigeSpieltage(gameState);
  const gedruckt = (gameState.seasonState.zeitungsArchiv ?? []).some((e) => e.seasonId === gameState.season.id && e.nr === 0);
  return gedruckt || (fertigerDraft(gameState) && draftAusgabeNachholbar(gameState)) ? [0, ...fertig] : fertig;
}

/** „Wer ist das?“ (02.01.): die ersten zwei Saetze der Geschichte; die Kurzzeile allein ist ohne Zusammenhang unverstaendlich. */
export function werIstDas(amSpieler: { text?: string; kurz?: string } | undefined, spielerId: string): string | null {
  const text = amSpieler?.text ?? loreTextFuer(spielerId);
  const saetze = text?.match(/[^.!?…]+(?:[.!?…]+["“”]?(?=\s|$)|$)/g);
  return saetze?.slice(0, 2).join("").trim() || (amSpieler?.kurz ?? loreKurzFuer(spielerId));
}

export function baueAusgabe(gameState: GameState, input: { saveId: string; nr?: number | null }): Ausgabe {
  const verfuegbar = verfuegbareAusgaben(gameState);
  const nr = input.nr != null && verfuegbar.includes(input.nr) ? input.nr : (verfuegbar[verfuegbar.length - 1] ?? 0);
  const { saison, neben, beide, reihe } = baueReihe(gameState, input.saveId, nr);
  const draft = nr === 0 && verfuegbar.includes(0);
  const meldungen = draft
    ? (gameState.seasonState.zeitungsArchiv?.find((e) => e.seasonId === gameState.season.id && e.nr === 0)?.meldungen ?? draftMeldungen(gameState, input.saveId))
    : (reihe[reihe.length - 1]?.meldungen ?? []);
  const art = draft ? "draft" : ausgabeArt(saison, nr);
  const knapp = saison.auswahlNeu ? { knapp: true } : {};
  // Seite 2: eingefroren, sonst nur fuer die juengste Ausgabe frisch (nie aus dem heutigen Kader fuer eine alte).
  const juengster = verfuegbar[verfuegbar.length - 1];
  const ausblick =
    gameState.seasonState.zeitungsAusblicke?.find((e) => e.seasonId === gameState.season.id && e.ausblick.nr === nr)?.ausblick ??
    (nr === juengster && hatAusblick(gameState, nr) ? baueAusblick(gameState, input.saveId, nr) : null);
  // Innenseiten: die andere Liga steht auch dann darauf, wenn dort kein Mensch spielt.
  const { haupt } = zeitungsLigen(gameState);
  const andere = !beide && haupt ? ladeSaison(gameState, { saveId: input.saveId, liga: haupt === 1 ? 2 : 1 }) : null;
  const blatt = draft ? undefined : baueBlatt({ haupt: saison, neben, andere, nr, juengste: nr === juengster });
  return { ...(blatt ? { blatt } : {}), ...(ausblick ? { ausblick } : {}), art, halbzeit: saison.halbzeit, nummer: nr + 1, saison: saison.nummer, spieltag: nr, liga: saison.liga, beide, verfuegbar, meldungen, ...knapp };
}
