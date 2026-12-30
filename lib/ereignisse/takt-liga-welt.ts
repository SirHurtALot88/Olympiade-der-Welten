/**
 * Takt der Liga-Lagen und Welt-Meldungen (`katalog-liga-welt.ts`):
 * - Je Halbserie genau eine Liga-Lage, fuer alle Klubs dieselbe, je Saison jede hoechstens einmal.
 * - Welt-Meldungen eines Spieltags kommen in EINEM Pflicht-Brief. Hoechstens drei je Saison: zum Start, nach der Mitte, einmal bei Anlass.
 * - Nachtraege (zweite Rate, Rueckfluss aus dem Liga-Topf, Ausgang des Duells) sind eigene Berichte und zaehlen nicht als Brief.
 */
import { gedaechtnisVon, mitGedaechtnis, mitGelesen } from "@/lib/text/textbausteine";
import type { GameState, Team } from "@/lib/data/olyDataTypes";
import { beantworteEreignis } from "@/lib/ereignisse/anwenden";
import { aktuelleSaisonId, ereignisEintraege, istOffen, mitEreignisBuch } from "@/lib/ereignisse/buch";
import { ergebnisseAm, saat } from "@/lib/ereignisse/helfer";
import { EREIGNIS_VORLAGEN, type EreignisBrief, type EreignisKontext, type EreignisNr } from "@/lib/ereignisse/katalog";
import { WELT_MELDUNGEN, type WeltFenster, type WeltMeldung } from "@/lib/ereignisse/katalog-liga-welt";
import { WELT_MELDUNGEN_ZWEI, besteBericht, besteDerHalbserie } from "@/lib/ereignisse/katalog-welt-zwei";
import type { EreignisEintrag, EreignisFolge, EreignisOption } from "@/lib/ereignisse/typen";

/* ---------- Liga ---------- */

const LAGEN = ["L08", "L11", "L12", "L13", "L18", "L19"] as const;

/** Die Lagen einer Halbserie in der Reihenfolge dieser Saison; L13 (Hitze) gibt es nur im Sommer, also in der ersten. */
export function ligaLagen(saveId: string, seasonId: string, halbserie: 1 | 2): EreignisNr[] {
  const rang = (nr: string) => saat(`${saveId}|${seasonId}|lage|${nr}`);
  return LAGEN.filter((nr) => halbserie === 1 || nr !== "L13").sort((a, b) => rang(a) - rang(b));
}

/* ---------- Welt ---------- */

/** Reihenfolge = Wichtigkeit; die erste Meldung gibt dem Brief den Aufmacher. */
const WELT_REIHENFOLGE = ["W01", "W02", "W03", "W12", "W14", "W07", "W10", "W09", "W08", "W16", "W11", "W13", "W04", "W15"] as const;
const ALLE_MELDUNGEN: Record<string, WeltMeldung> = { ...WELT_MELDUNGEN, ...WELT_MELDUNGEN_ZWEI };
const FENSTER: Record<string, WeltFenster[]> = { W01: ["start"], W02: ["start"], W04: ["start"] };
const fensterVon = (nr: string) => FENSTER[nr] ?? ALLE_MELDUNGEN[nr]!.fenster;

export type WeltZustellung = {
  nr: string;
  teile: string[];
  brief: EreignisBrief;
};

/** Welche Welt-Meldungen dieser Klub heute bekommt, zu einem Brief zusammengefasst; `null` ohne Anlass. */
export function weltBriefFuer(gameState: GameState, ctx: EreignisKontext): WeltZustellung | null {
  return zusammenfassen(faelligeWelt(gameState, ctx));
}

/** Alle Meldungen, die heute faellig sind, die wichtigste zuerst. */
function faelligeWelt(gameState: GameState, ctx: EreignisKontext): Array<{ nr: string; brief: EreignisBrief }> {
  const laenge = gameState.season.matchdayIds?.length || 20;
  const mitte = Math.floor(laenge / 2) + 2;
  const bisher = ereignisEintraege(gameState).filter((e) => e.teamId === ctx.teamId && e.seasonId === ctx.seasonId && e.platz === "welt");
  const teileVon = (e: EreignisEintrag) => e.teile ?? [e.katalogNr];
  const schon = new Set(bisher.flatMap(teileVon));

  const offeneFenster = new Set<WeltFenster>();
  if (ctx.spieltag <= 2) offeneFenster.add("start").add("anlass");
  else {
    if (ctx.spieltag >= mitte && !bisher.some((e) => e.spieltag >= mitte && teileVon(e).some((nr) => fensterVon(nr).includes("mitte")))) offeneFenster.add("mitte");
    if (!bisher.some((e) => e.spieltag > 2 && teileVon(e).every((nr) => fensterVon(nr).includes("anlass")))) offeneFenster.add("anlass");
  }

  const gesammelt: Array<{ nr: string; brief: EreignisBrief }> = [];
  const hatWahl = (b: EreignisBrief) => b.optionen.length > 1;
  for (const nr of WELT_REIHENFOLGE) {
    if (schon.has(nr) || !fensterVon(nr).some((f) => offeneFenster.has(f))) continue;
    // Eine Boersen-Schlagzeile oder der Kaufrausch ersetzt den Konjunktur-Hinweis.
    if (nr === "W04" && gesammelt.some((g) => g.nr === "W01" || g.nr === "W02" || g.nr === "W13")) continue;
    const brief = ALLE_MELDUNGEN[nr] ? ALLE_MELDUNGEN[nr]!.baue(ctx) : EREIGNIS_VORLAGEN[nr as EreignisNr].baue(ctx);
    if (!brief) continue;
    // Nur EINE Entscheidung je Brief; eine zweite Meldung mit Wahl wartet auf den naechsten Spieltag.
    if (hatWahl(brief) && gesammelt.some((g) => hatWahl(g.brief))) continue;
    gesammelt.push({ nr, brief });
  }
  return gesammelt;
}

function zusammenfassen(gesammelt: Array<{ nr: string; brief: EreignisBrief }>): WeltZustellung | null {
  const hatWahl = (b: EreignisBrief) => b.optionen.length > 1;
  if (!gesammelt.length) return null;
  const teile = gesammelt.map((g) => g.nr);
  if (gesammelt.length === 1) return { nr: teile[0]!, teile, brief: gesammelt[0]!.brief };

  const mitWahl = gesammelt.find((g) => hatWahl(g.brief));
  // Folgen der reinen Nachrichten haengen an jeder Antwort.
  const nebenbei: EreignisFolge[] = gesammelt.filter((g) => g !== mitWahl).flatMap((g) => g.brief.optionen[0]?.folgen ?? []);
  const optionen: EreignisOption[] = mitWahl
    ? mitWahl.brief.optionen.map((o) => ({ ...o, folgen: [...o.folgen, ...nebenbei] }))
    : [{ id: "kenntnis", label: "Gelesen", detail: "Ihr habt die Nachrichten gelesen.", folgen: nebenbei }];
  return {
    nr: "WELT",
    teile,
    brief: {
      spielerId: (mitWahl ?? gesammelt[0]!).brief.spielerId ?? null,
      titel: `Neues aus der Welt: ${gesammelt.length} Meldungen`,
      text: gesammelt.flatMap((g) => g.brief.text),
      kacheln: gesammelt.flatMap((g) => g.brief.kacheln.slice(0, 1)).slice(0, 3),
      optionen,
      standardOptionId: mitWahl ? mitWahl.brief.standardOptionId : "kenntnis",
    },
  };
}

/* ---------- KI und delegierte Manager ---------- */

/** Die Wahl der KI bei Liga- und Welt-Briefen; `null`, wenn hier nichts Eigenes gilt. Delegierte Menschen nie mit freiwilligem Geld. */
export function kiWahlLigaWelt(eintrag: EreignisEintrag, team: Team, recht: "mensch" | "delegiert" | "ki"): string | null {
  const wurf = saat(eintrag.id);
  const kasse = team.cash ?? 0;
  if (eintrag.katalogNr === "L11") return kasse < 10 ? "raten" : wurf % 4 === 0 ? "einspruch" : "sofort";
  if (eintrag.katalogNr === "L13") return recht === "ki" && kasse >= 15 && wurf % 3 !== 0 ? "getraenke" : "nichts";
  if (eintrag.katalogNr === "L19") return ["sticheln", "platz", "schweigen"][wurf % 3]!;
  const merken = eintrag.optionen?.some((o) => o.id === "merken");
  if (merken) return recht === "delegiert" ? "merken" : (eintrag.standardOptionId ?? "");
  return null;
}

/* ---------- Nachtraege ---------- */

const nachtragId = (e: EreignisEintrag) => `${e.id}:nachtrag`;

type Bericht = Pick<EreignisEintrag, "id" | "katalogNr" | "ebene" | "absender" | "platz" | "teamId" | "titel"> &
  Partial<Pick<EreignisEintrag, "teile" | "spielerId" | "kacheln">> & { text: string[]; folgen: EreignisFolge[]; saveId: string; spieltag: number };

/** Ein Bericht, dessen Folgen sofort gebucht sind; er zaehlt nicht als neuer Brief. */
function bucheBericht(gameState: GameState, input: Bericht): GameState {
  const { folgen, saveId, ...rest } = input;
  const bericht: EreignisEintrag = {
    ...rest,
    kacheln: rest.kacheln ?? [],
    art: "bericht",
    nachtrag: true,
    pflicht: false,
    seasonId: gameState.seasonState.seasonId,
    matchdayId: gameState.season.matchdayIds?.[input.spieltag - 1] ?? "",
    optionen: [{ id: "nachtrag", label: "Nachtrag", detail: "", zwang: true, folgen }],
    standardOptionId: "nachtrag",
    fristSpieltage: null,
  };
  const mit = mitEreignisBuch(gameState, [...ereignisEintraege(gameState), bericht]);
  const gebucht = beantworteEreignis(mit, { eintragId: bericht.id, optionId: "nachtrag", von: "ki", saveId, spieltag: input.spieltag }).gameState;
  // Bei KI-Klubs bleibt nur die Buchung stehen (Spielstand-Groesse).
  const fuehrtKi = (gameState.seasonState.teamControlSettings?.[input.teamId]?.controlMode ?? "ai") === "ai";
  if (!fuehrtKi) return gebucht;
  return mitEreignisBuch(
    gebucht,
    ereignisEintraege(gebucht).map((x) => {
      if (x.id !== bericht.id) return x;
      const { text: _t, kacheln: _k, optionen: _o, ...schlank } = x;
      return schlank;
    }),
  );
}

function bucheNachtrag(gameState: GameState, e: EreignisEintrag, input: { titel: string; text: string; folgen: EreignisFolge[]; saveId: string; spieltag: number }): GameState {
  return bucheBericht(gameState, {
    ...input,
    id: nachtragId(e),
    katalogNr: e.katalogNr,
    ebene: e.ebene,
    absender: e.absender,
    platz: e.platz,
    teamId: e.teamId,
    text: [input.text],
  });
}

const rund = (x: number) => Math.round(x * 100) / 100;

/**
 * Nach dem gewerteten Spieltag: Ausgaenge der Duelle und, sobald alle Klubs die Buecherpruefung beantwortet haben, zweite Raten samt Rueckfluss.
 * `naechster` = der Spieltag, vor dem der Nachtrag im Postfach liegt (`null` am Saisonende).
 */
export function rechneLigaWeltAb(gameState: GameState, input: { saveId: string; gewertet: number; naechster: number | null }): GameState {
  return rechneNachtraegeAb(bucheBeste(gameState, input), input);
}

/** Nach dem letzten Spieltag einer Halbserie: ein Bericht je Klub (L03, L24). Zaehlt nicht als Brief. */
function bucheBeste(gameState: GameState, input: { saveId: string; gewertet: number; naechster: number | null }): GameState {
  const laenge = gameState.season.matchdayIds?.length || 20;
  const halbserie = input.gewertet === Math.floor(laenge / 2) ? 1 : input.gewertet === laenge ? 2 : null;
  if (!halbserie) return gameState;
  const saison = aktuelleSaisonId(gameState);
  const beste = besteDerHalbserie(gameState, halbserie);
  if (!beste) return gameState;
  const spieltag = input.naechster ?? input.gewertet;
  const vorhanden = new Set(ereignisEintraege(gameState).map((e) => e.id));
  let stand = gameState;
  for (const team of gameState.teams) {
    const id = `${saison}:${team.teamId}:L24:${halbserie}`;
    if (vorhanden.has(id) || !gameState.rosters.some((r) => r.teamId === team.teamId)) continue;
    const b = besteBericht(stand, team.teamId, halbserie, beste, `${input.saveId}|${id}`);
    stand = bucheBericht(stand, {
      id,
      katalogNr: "L24",
      teile: ["L24", "L03"],
      ebene: "liga",
      absender: "liga_zeitung",
      platz: "liga",
      teamId: team.teamId,
      spielerId: b.spielerId,
      titel: b.titel,
      text: b.text,
      kacheln: b.kacheln,
      folgen: b.folgen,
      saveId: input.saveId,
      spieltag,
    });
    // TEXTBAUSTEINE: gemerkt wird nur, was ein Mensch lesen kann.
    if ((gameState.seasonState.teamControlSettings?.[team.teamId]?.controlMode ?? "ai") !== "ai") {
      stand = mitGedaechtnis(stand, team.teamId, mitGelesen(gedaechtnisVon(stand, team.teamId), b.textIds));
    }
  }
  return stand;
}

function rechneNachtraegeAb(gameState: GameState, input: { saveId: string; gewertet: number; naechster: number | null }): GameState {
  const saison = aktuelleSaisonId(gameState);
  const vorhanden = new Set(ereignisEintraege(gameState).map((e) => e.id));
  const offen = ereignisEintraege(gameState).filter((e) => e.seasonId === saison && !e.nachtrag && e.antwort && !vorhanden.has(nachtragId(e)));
  const spieltag = input.naechster ?? input.gewertet;
  let stand = gameState;

  for (const e of offen) {
    const wette = e.antwort!.wirkung.find((f) => f.art === "duellwette");
    if (wette?.art !== "duellwette" || input.gewertet < wette.spieltag) continue;
    const punkte = (teamId: string) => ergebnisseAm(stand, teamId, wette.spieltag).reduce((s, r) => s + (r.teamPoints ?? 0), 0);
    const eigene = punkte(e.teamId);
    const fremde = punkte(wette.gegnerId);
    const folgen: EreignisFolge[] =
      eigene > fremde
        ? [...(wette.moralSieg ? [{ art: "moral", spielerIds: wette.spielerIds, punkte: wette.moralSieg, wer: "Kader" } as const] : []), ...(wette.fansSieg ? [{ art: "fans", prozent: wette.fansSieg } as const] : [])]
        : eigene < fremde
          ? [{ art: "moral", spielerIds: wette.spielerIds, punkte: wette.moralNiederlage, wer: "Kader" }, ...(wette.fansNiederlage ? [{ art: "fans", prozent: wette.fansNiederlage } as const] : [])]
          : [];
    stand = bucheNachtrag(stand, e, {
      titel: `Nach dem Duell mit ${wette.gegner}`,
      text:
        eigene > fremde
          ? `Am ${wette.spieltag}. Spieltag habt ihr ${eigene} Punkte geholt, ${wette.gegner} nur ${fremde}. Die Antwort auf dem Platz ist angekommen.`
          : eigene < fremde
            ? `Am ${wette.spieltag}. Spieltag habt ihr ${eigene} Punkte geholt, ${wette.gegner} aber ${fremde}. Die Kabine hätte sich das anders gewünscht.`
            : `Am ${wette.spieltag}. Spieltag stand es nach Punkten ${eigene} zu ${fremde}. Damit ist nichts entschieden.`,
      folgen,
      saveId: input.saveId,
      spieltag,
    });
  }

  const pruefungen = ereignisEintraege(stand).filter((e) => e.seasonId === saison && e.katalogNr === "L11" && !e.nachtrag);
  const fertig = pruefungen.filter((e) => !vorhanden.has(nachtragId(e)));
  if (!fertig.length || fertig.some(istOffen)) return stand;
  // Erst abrechnen, wenn alle Klubs ihren Brief hatten (er kann sich um einen Spieltag verschieben), spaetestens zum Ende der Halbserie.
  const laenge = stand.season.matchdayIds?.length || 20;
  const haelftenEnde = Math.max(...fertig.map((e) => (e.spieltag <= Math.floor(laenge / 2) ? Math.floor(laenge / 2) : laenge)));
  const alle = stand.teams.every((t) => !stand.rosters.some((r) => r.teamId === t.teamId) || pruefungen.some((e) => e.teamId === t.teamId));
  const reif = input.gewertet >= Math.min(...fertig.map((e) => e.spieltag)) + 1;
  if (input.naechster != null && !(alle && reif) && input.gewertet < haelftenEnde) return stand;
  const topf = fertig.reduce((s, e) => s + (e.antwort?.wirkung ?? []).reduce((t, f) => t + (f.art === "kasse" || f.art === "rate" ? f.betrag : 0), 0), 0);
  // In Cent teilen, die Restcent gehen der Reihe nach an die ersten Klubs: nichts entsteht, nichts verschwindet.
  const topfCent = Math.round(topf * 100);
  const basis = Math.floor(topfCent / fertig.length);
  const rest = topfCent - basis * fertig.length;
  for (const [i, e] of [...fertig].sort((a, b) => a.teamId.localeCompare(b.teamId)).entries()) {
    const anteil = (basis + (i < rest ? 1 : 0)) / 100;
    const raten: EreignisFolge[] = (e.antwort?.wirkung ?? []).flatMap<EreignisFolge>((f) => (f.art === "rate" ? [{ art: "kasse", betrag: f.betrag, an: `${f.an} (zweite Rate)` }] : []));
    stand = bucheNachtrag(stand, e, {
      titel: "Die Bücherprüfung ist abgeschlossen",
      text: `Die Liga hat von ${fertig.length} Klubs zusammen ${rund(topf).toLocaleString("de-DE")} C eingenommen und gibt das Geld zu gleichen Teilen zurück. Für euch sind das ${anteil.toLocaleString("de-DE", { maximumFractionDigits: 2 })} C.`,
      folgen: [...raten, { art: "kasse", betrag: -anteil, an: "aus dem Liga-Topf" }],
      saveId: input.saveId,
      spieltag,
    });
  }
  return stand;
}
