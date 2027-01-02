/**
 * SPIELER-TIPP S38 „Ich kenne da jemanden“ (02.01., Konzept `plan/welt-lebt-02-01`, Teil „tipp“; ersetzt S36 in neuen Spielen).
 * Ein zufriedener Spieler nennt kurz vor einem Transferfenster einen Bekannten, der in einer Disziplin-Luecke hilft und ins Budget passt.
 * Wer redet, entscheidet der Charakter (ehrlich, Schwaermer, eigennuetzig, still). Antworten und Versprechen wie S36, abgerechnet in
 * `takt-kabine.ts`; ob der Tipp gut war, rechnet `takt-tipp.ts`. Laeuft nur auf dem Server.
 */
import type { GameState, Player } from "@/lib/data/olyDataTypes";
import { bandZwischen, meinFamilienWort } from "@/lib/beziehungen/familie";
import { zusammenSatz } from "@/lib/beziehungen/bekannte";
import { beziehungFuer, eintragVon, spielerBeziehungenVon } from "@/lib/beziehungen/spieler-beziehungen";
import { ereignisEintraege } from "@/lib/ereignisse/buch";
import { WICHTIGKEIT_WORT, wichtigkeitVon } from "@/lib/ereignisse/charakter";
import { hatZug, kader, moralVon, saat, type KaderSpieler } from "@/lib/ereignisse/helfer";
import type { EreignisKontext, EreignisVorlage, EreignisBrief } from "@/lib/ereignisse/katalog";
import { KABINE, fensterNah, wegZumFreund, type WegZumFreund } from "@/lib/ereignisse/katalog-kabine";
import { haltungNach, moral } from "@/lib/ereignisse/katalog-spieler";
import { TIPP, tippAktiv, tippKontakte } from "@/lib/ereignisse/tipp-regel";
import { mitTippWissen, tippLage, tippPreis } from "@/lib/ereignisse/tipp-aussicht";
import type { EreignisFolge, EreignisOption, SpielerTipp, TippTyp, TippUrteil } from "@/lib/ereignisse/typen";
import { EREIGNIS_FRIST_SPIELTAGE } from "@/lib/ereignisse/typen";
import { kaufRahmen } from "@/lib/finance/vorstand-budgetfreigabe";
import { loreAnlassAmServer } from "@/lib/resolve/lore-beziehungen-regel";
import { buildSeasonPointsLedger } from "@/lib/foundation/season-points-ledger";
import { istAuslandKlubId } from "@/lib/market/ausland-direktkauf";
import { mittelSpieltagNummer } from "@/lib/market/transfer-mitte-fenster";
import { baueScoutKaderKontext, type ScoutKaderKontext } from "@/lib/scouting/scout-kaderwirkung";
import { wirkungMitKandidat } from "@/lib/market/transfermarkt-kaderstaerke";
import { schattenSpielerPp } from "@/lib/schatten/schatten-wertung-spielstand";
import { pronomen } from "@/lib/text/pronomen";

const EIGENNUETZIG = ["mercenary", "devious", "manipulative", "cheater"];
const SCHWAERMER = ["caring", "altruistic", "firedup", "fanfavorite"];
const STILL = ["timid", "lazy", "coldblooded"];

export function tippTyp(player: Player): TippTyp {
  if (hatZug(player, EIGENNUETZIG)) return "eigennuetzig";
  if (hatZug(player, SCHWAERMER)) return "schwaermer";
  return hatZug(player, STILL) ? "still" : "ehrlich";
}

const STUFEN: TippUrteil[] = ["ersatz", "sofort", "beste"];

/** Urteil in Worten. `sechster`/`bester` = Werte des eigenen Kaders in der Disziplin, `wert` = wahrer Wert des Freunds. */
export function tippUrteil(typ: TippTyp, wert: number, bester: number, sechster: number, wuerfel: number): TippUrteil {
  if (typ === "eigennuetzig") return "beste";
  const echt: TippUrteil = wert >= bester ? "beste" : wert >= sechster + TIPP.mindestVorsprung ? "sofort" : "ersatz";
  // Der Schwaermer lobt jedes zweite Mal eine Stufe zu gut.
  return typ === "schwaermer" && wuerfel % 2 === 0 ? STUFEN[Math.min(2, STUFEN.indexOf(echt) + 1)]! : echt;
}

/**
 * DIE EINE Stelle, die das Wort fuer die Beziehung liefert. Verwandte (`familie.ts`) heissen wie in der Familie („meine Tochter“), nie „Freund“.
 */
export function beziehungsWort(sprecherId: string, freund: Pick<Player, "id" | "gender">, wert: number): string {
  const familie = meinFamilienWort(sprecherId, freund.id, "nom");
  if (familie) return familie;
  const p = pronomen(freund);
  const w = p.key === "f";
  const mein = w ? "meine" : "mein";
  if (wert >= 60) return `${mein} ${w ? "beste Freundin" : "bester Freund"}`;
  if (wert >= 30) return `${mein} ${w ? "alte Freundin" : "alter Freund"}`;
  return `${mein} ${w ? "Bekannte" : "Bekannter"}`;
}

const gross = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Der Grund aus der Vorgeschichte der beiden ohne den Namens-Vorspann „A und B: “; `null` = keine. */
export function tippAnlass(a: string, b: string): string | null {
  const roh = loreAnlassAmServer(a, b);
  return roh ? roh.replace(/^Aus der Vorgeschichte: /, "").replace(/^[^:]{0,60} und [^:]{0,60}: /, "") : null;
}

/** Vorgeschichte und, wenn bekannt, wo die beiden zusammen gespielt haben. */
function tippGrund(gameState: GameState, a: string, b: string): string | null {
  const zusammen = eintragVon(spielerBeziehungenVon(gameState), a, b)?.zusammen;
  return [tippAnlass(a, b), zusammen ? zusammenSatz(zusammen) : null].filter(Boolean).join(" ") || null;
}

const vorname = (name: string) => name.split(" ")[0]!.toLowerCase();

export function tippSatz(typ: TippTyp, urteil: TippUrteil, disziplin: string, wort: string, name: string, sprecher = "", verwandt = false, weiblich = false): string {
  // Namensvetter (Johnny Smoke und Johnny): der Grund ist der Name selbst, im Ton des Tipps.
  if (!verwandt && sprecher && vorname(sprecher) === vorname(name)) {
    const kurz = name.split(" ")[0]!;
    const einer = weiblich ? "eine" : "einer";
    const urteilKurz = urteil === "beste" ? `${gross(einer)} der Besten bei uns!` : urteil === "sofort" ? "Spielt bei uns sofort!" : "Guter Ersatz.";
    return `„Bei ${disziplin} sind wir zu schwach. Ich kenne da jemanden, der heißt auch ${kurz}. Gutes Zeichen. ${urteilKurz}“`;
  }
  const spielt =
    urteil === "beste" ? `wäre ${weiblich ? "eine" : "einer"} der Besten bei uns` : urteil === "sofort" ? "würde bei uns sofort spielen" : "wäre ein guter Ersatz";
  const auftakt: Record<TippTyp, string> = {
    ehrlich: `Bei ${disziplin} sind wir zu schwach.`,
    schwaermer: `Bei ${disziplin} fehlt uns einer. Das ist DIE Gelegenheit!`,
    eigennuetzig: `Bei ${disziplin} brauchen wir Verstärkung, glaub mir.`,
    still: `${disziplin} läuft nicht.`,
  };
  return `„${auftakt[typ]} ${gross(wort)} ${name} ${spielt}.“`;
}

type Disziplin = { id: string; name: string; bester: number; sechster: number; rang: number };

/** Die Luecken des Klubs: Disziplinen ab Platz 11 der eigenen Liga (bzw. untere Haelfte). */
function luecken(kontext: ScoutKaderKontext): Disziplin[] {
  const groesse = Object.keys(kontext.vorbereitung.staerken).length;
  const ab = Math.min(TIPP.lueckeAbPlatz, Math.floor(groesse / 2) + 1);
  return kontext.disziplinIds.flatMap((id) => {
    const rang = wirkungMitKandidat(kontext.vorbereitung, id, null).vorher;
    const werte = kontext.eigene[id] ?? [];
    return rang >= ab ? [{ id, name: kontext.namen[id] ?? id, bester: werte[0] ?? 0, sechster: werte[5] ?? 0, rang }] : [];
  });
}

/** Die Disziplin, in der der Freund am meisten hilft. `nurHilfe`: nur mit echtem Vorsprung auf den Sechstbesten. */
export function besteHilfe(freund: Player, liste: readonly Disziplin[], nurHilfe: boolean): (Disziplin & { wert: number; vorsprung: number }) | null {
  let beste: (Disziplin & { wert: number; vorsprung: number }) | null = null;
  for (const d of liste) {
    const wert = freund.disciplineRatings?.[d.id];
    if (typeof wert !== "number") continue;
    const vorsprung = wert - d.sechster;
    if (nurHilfe && vorsprung < TIPP.mindestVorsprung) continue;
    if (!beste || vorsprung > beste.vorsprung) beste = { ...d, wert, vorsprung };
  }
  return beste;
}

/** Wie viel in „Transfer frei“ liegt (dieselbe Zahl wie der Kaufweg). */
function frei(gameState: GameState, teamId: string): number {
  const rahmen = kaufRahmen(gameState, teamId);
  return rahmen.gedeckelt ? rahmen.abloeseFrei : (gameState.teams.find((t) => t.teamId === teamId)?.cash ?? 0);
}

type Fall = {
  p: KaderSpieler;
  typ: TippTyp;
  freund: Player;
  wert: number;
  weg: WegZumFreund;
  hilfe: Disziplin & { wert: number; vorsprung: number };
};

/** Passt er ins Budget? Gemessen an der Spanne, die der Klub mit dem Tipp-Wissen sieht; ablösefrei geht immer. */
function bezahlbar(gameState: GameState, teamId: string, freund: Player, weg: WegZumFreund, grenze: number): boolean {
  if (weg.art === "auslauf") return true;
  return tippPreis(mitTippWissen(gameState, teamId, freund.id, TIPP.wissen), teamId, freund).bis <= grenze;
}

/** Wer wen empfehlen kann: je Spieler hoechstens ein Vorschlag. `nur`: ein Neuzugang und die Kameraden, die er mitgebracht hat. */
export function tippFaelle(ctx: EreignisKontext, liste: readonly Disziplin[], nur?: { spielerId: string; ids: readonly string[] }): Fall[] {
  const { gameState, teamId, spieltag } = ctx;
  const eigene = kader(gameState, teamId);
  const imKader = new Set(eigene.map((p) => p.id));
  const genannt = new Set(ereignisEintraege(gameState).filter((e) => (e.katalogNr === "S36" || e.katalogNr === "S38") && e.teamId === teamId).map((e) => e.partnerId));
  const spielerVon = new Map(gameState.players.map((x) => [x.id, x] as const));
  const grenze = frei(gameState, teamId);
  return eigene.flatMap((p) => {
    if (nur && p.id !== nur.spielerId) return [];
    if (moralVon(gameState, p.id) < TIPP.wunschMoral) return [];
    const typ = tippTyp(p.player);
    const freunde = tippKontakte(gameState, p.id).filter((b) => !imKader.has(b.zu) && !genannt.has(b.zu));
    // Der Stille redet nur ueber seinen besten Freund.
    const kandidaten = (typ === "still" ? freunde.slice(0, 1) : freunde).filter((b) => !nur || nur.ids.includes(b.zu));
    const moegliche = kandidaten.flatMap((b) => {
      const freund = spielerVon.get(b.zu);
      if (!freund) return [];
      const weg = wegZumFreund(gameState, teamId, b.zu, spieltag);
      if (!weg) return [];
      // Der Eigennuetzige nennt irgendeinen Freund, auch einen, der nicht hilft.
      const hilfe = besteHilfe(freund, liste, typ !== "eigennuetzig");
      return hilfe ? [{ p, typ, freund, wert: b.wert, weg, hilfe }] : [];
    });
    const s = (f: Fall) => saat(`${ctx.saveId}|${ctx.seasonId}|S38|${p.id}|${f.freund.id}`);
    moegliche.sort(typ === "eigennuetzig" ? (a, b) => s(a) - s(b) : (a, b) => b.hilfe.vorsprung - a.hilfe.vorsprung || s(a) - s(b));
    const treffer = moegliche.find((f) => bezahlbar(gameState, teamId, f.freund, f.weg, grenze));
    return treffer ? [treffer] : [];
  });
}

/** PP dieser Saison, je Disziplin soweit gebucht (unsere Ligen aus dem Ledger, Ausland aus der Schnellwertung). */
export function tippPp(gameState: GameState, playerId: string): Pick<SpielerTipp, "pp" | "einsaetze" | "ppJe"> {
  const name = new Map(gameState.disciplines.map((d) => [d.id, d.name] as const));
  const je = new Map<string, number>();
  let pp = 0;
  let einsaetze = 0;
  const ausland = schattenSpielerPp(gameState, playerId);
  if (ausland) {
    pp = ausland.summe;
    einsaetze = ausland.einsaetze;
    for (const [id, wert] of Object.entries(gameState.schattenWelt?.wertung?.jeDisziplin?.[playerId] ?? {})) je.set(id, wert);
  } else {
    for (const e of buildSeasonPointsLedger(gameState).pointEntries) {
      if (e.playerId !== playerId) continue;
      pp += e.points;
      einsaetze += 1;
      je.set(e.disciplineId, (je.get(e.disciplineId) ?? 0) + e.points);
    }
  }
  const rund = (x: number) => Math.round(x * 10) / 10;
  return {
    pp: rund(pp),
    einsaetze,
    ppJe: [...je].map(([id, wert]) => ({ id, name: name.get(id) ?? id, pp: rund(wert) })).filter((z) => z.pp > 0).sort((a, b) => b.pp - a.pp),
  };
}

/** Bilanz eines Tippgebers aus den abgerechneten Tipps im Buch. */
export function tippBilanz(gameState: GameState, teamId: string, spielerId: string): { tipps: number; gut: number } {
  const alle = ereignisEintraege(gameState).filter((e) => e.katalogNr === "S38" && e.art === "brief" && e.teamId === teamId && e.spielerId === spielerId && e.tipp?.ergebnis);
  return { tipps: alle.length, gut: alle.filter((e) => e.tipp!.ergebnis === "gut").length };
}

const S38: EreignisVorlage = {
  nr: "S38",
  ebene: "spieler",
  absender: "kabine",
  art: "brief",
  charakter: [],
  baue: (ctx) => {
    const { gameState, teamId, spieltag } = ctx;
    if (!tippAktiv(gameState, spieltag)) return null;
    const meine = ereignisEintraege(gameState).filter((e) => e.katalogNr === "S38" && e.art === "brief" && e.teamId === teamId && e.seasonId === ctx.seasonId);
    if (meine.length >= TIPP.jeSaisonGesamt) return null;
    // NEUZUGANG: wer gerade Kameraden mitgebracht hat, darf einmal ueber sie reden, auch ausserhalb der Fenster.
    const frisch = (gameState.seasonState.bekannte?.neu ?? []).filter(
      (n) => n.teamId === teamId && n.seasonId === ctx.seasonId && !meine.some((e) => e.spielerId === n.spielerId && e.tipp?.neuzugang),
    );
    // Hoechstens zwei Fenster-Tipps je Saison, einer je Fenster.
    const halb = (gameState.season.matchdayIds?.length || 20) / 2 + 2;
    const imFenster = meine.filter((e) => !e.tipp?.neuzugang);
    const fensterOffen = fensterNah(gameState, spieltag) && imFenster.length < TIPP.jeSaison && !imFenster.some((e) => (e.spieltag <= halb) === (spieltag <= halb));
    if (!frisch.length && !fensterOffen) return null;
    const liste = luecken(baueScoutKaderKontext(gameState, teamId));
    if (!liste.length) return null;
    const s = (id: string) => saat(`${ctx.saveId}|${ctx.seasonId}|${spieltag}|S38|${id}`);
    let fall: Fall | undefined;
    for (const n of frisch) {
      fall = tippFaelle(ctx, liste, { spielerId: n.spielerId, ids: n.bekannte })[0];
      if (fall) break;
    }
    const neuzugang = fall != null;
    if (!fall && fensterOffen) fall = tippFaelle(ctx, liste).sort((a, b) => s(a.p.id) - s(b.p.id))[0];
    if (!fall) return null;
    const { p, typ, freund, weg, hilfe, wert } = fall;

    const wissend = mitTippWissen(gameState, teamId, freund.id, TIPP.wissen);
    const lage = tippLage(wissend, teamId, freund, hilfe.id);
    if (!lage) return null;
    const vertragKlub = gameState.rosters.find((r) => r.playerId === freund.id)?.teamId;
    const ausland = weg.art === "ausland" || istAuslandKlubId(vertragKlub);
    const urteil = tippUrteil(typ, hilfe.wert, hilfe.bester, hilfe.sechster, s(`${p.id}|urteil`));
    const tipp: SpielerTipp = {
      typ,
      urteil,
      disziplinId: hilfe.id,
      disziplinName: hilfe.name,
      klub: weg.klub,
      ausland,
      preis: weg.art === "auslauf" ? null : tippPreis(wissend, teamId, freund),
      bilanz: tippBilanz(gameState, teamId, p.id),
      anlass: tippGrund(gameState, p.id, freund.id),
      ...(neuzugang ? { neuzugang: true } : {}),
      ...tippPp(gameState, freund.id),
      ...lage,
    };

    const laenge = gameState.season.matchdayIds?.length || 20;
    const mitte = mittelSpieltagNummer(gameState);
    const fenster: "mitte" | "wechsel" = weg.art !== "auslauf" && mitte != null && spieltag <= mitte + 1 ? "mitte" : "wechsel";
    const bis = fenster === "mitte" ? mitte! + 1 : laenge;
    const frist = fenster === "mitte" ? `bis Spieltag ${bis}` : "bis zum Saisonwechsel";
    const zusage = (ziel: "angebot" | "kader", gehalten: number, gebrochen: number): EreignisFolge => ({
      art: "zusage",
      spielerId: p.id,
      wer: p.name,
      einsaetze: 0,
      spieltage: Math.max(1, bis - spieltag + 1),
      gehalten,
      gebrochen,
      kabine: { art: "holen", ziel, freundId: freund.id, freund: freund.name, fenster, frist },
    });
    const absage = haltungNach(p, {
      mag: { relaxed: "nimmt ein Nein gelassen", cool: "nimmt ein Nein gelassen" },
      stoert: { loyal: "hält zu den eigenen Leuten", caring: "hätte den Freund gern bei sich" },
      neutral: "hätte es sich anders gewünscht",
    });
    const absagePunkte = { mag: -2, neutral: -3, stoert: -5 }[absage.haltung];
    const optionen: EreignisOption[] = [
      {
        id: "scout",
        label: "Scout hinschicken",
        detail: `${freund.name} kommt auf die Merkliste. ${p.name} wartet ${frist} auf ein Angebot.`,
        folgen: [
          moral(p, KABINE.merkenMoral),
          { art: "merken", spielerIds: [freund.id], wer: freund.name },
          { art: "scoutWissen", spielerId: freund.id, ziel: TIPP.wissenScout, wer: freund.name },
          zusage("angebot", 0, KABINE.merkenOhneAngebot),
        ],
      },
      {
        id: "zusagen",
        label: `„Ich hole ${freund.name}“`,
        detail: "Ein Wort, das du halten musst.",
        folgen: [moral(p, KABINE.zusageMoral), zusage("kader", KABINE.zusageGehalten, KABINE.zusageGebrochen[wichtigkeitVon(gameState, teamId, p.id)])],
      },
      {
        id: "ablehnen",
        label: "Nein danke",
        detail: `Du sagst es ${p.name} direkt.`,
        folgen: [moral(p, absagePunkte, absage.grund), { art: "vertrauen", punkte: KABINE.vertrauenAbsage }],
      },
    ];
    return {
      spielerId: p.id,
      partnerId: freund.id,
      tipp,
      vorab: [{ art: "scoutWissen", spielerId: freund.id, ziel: TIPP.wissen, wer: freund.name }],
      ...(fenster === "mitte" ? { fristSpieltage: Math.max(1, Math.min(EREIGNIS_FRIST_SPIELTAGE, bis - spieltag + 1)) } : {}),
      titel: "Ich kenne da jemanden",
      text: [tippSatz(typ, urteil, hilfe.name, beziehungsWort(p.id, freund, beziehungFuer(spielerBeziehungenVon(gameState)!, p.id, freund.id) || wert), freund.name, p.name, bandZwischen(p.id, freund.id) != null, pronomen(freund).key === "f")],
      kacheln: [{ label: "Wichtigkeit", wert: WICHTIGKEIT_WORT[wichtigkeitVon(gameState, teamId, p.id)] }],
      standardOptionId: "ablehnen",
      optionen,
    } satisfies EreignisBrief;
  },
};

export const TIPP_VORLAGEN = { S38 } as const;
