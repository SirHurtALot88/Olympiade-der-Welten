/**
 * DIE BEGRÜNDUNG DES SCOUTS (24.12.): alles, was der Reiter „Bericht“, die Scout-Mappe und ihr Hover über einen fremden Spieler sagen.
 *
 * NEBEL: gerechnet wird nur auf dem Server und nur aus dem, was der Scout weiß. Der Charakter-Begriff wird erst ab 40 % Wissen gelesen, das
 * Beiwort und die Gesinnung erst bei 100 %, Wesenszüge nur so weit, wie das Profil sie zeigt, Disziplinen und Attribute als Spannen. Was der
 * Scout nicht weiß, steht nicht in der Antwort.
 */
import { kaderBekannteKarte, sichtbareBekannte, type Bekannter } from "@/lib/beziehungen/kader-bekannte";
import type { GameState, Player } from "@/lib/data/olyDataTypes";
import { getTeamRaceFit, getTeamSubclassFit, getTeamSubclassFitSum } from "@/lib/market/team-fit-matrix";
import { calculateTransfermarktFit, normalizeTransfermarktToken } from "@/lib/market/transfermarkt-fit";
import { getScoutedTraitView } from "@/lib/market/transfermarkt-scouting";
import { CHARAKTER_BEOBACHTET_AB, CHARAKTER_GESCOUTET_AB } from "@/lib/persoenlichkeit/persoenlichkeit-anzeige";
import { persoenlichkeitVon } from "@/lib/persoenlichkeit/persoenlichkeit-kern";
import { playerGeneratorAttributeKeys } from "@/lib/player-generator/official-discipline-weights";
import { scoutBerichtBudgetFuer } from "@/lib/scouting/scout-bericht-budget";
import { CHARAKTER, scoutMeinung, type MeinungSpieler, type MeinungTeam, type ScoutMeinung } from "@/lib/scouting/scout-meinung";
import type { ScoutNote } from "@/lib/scouting/scout-plan-note";
import { getEffectiveScoutingLevel } from "@/lib/scouting/scouting-reveal-state";
import type { Spanne } from "@/lib/scouting/scout-spanne";
import { buildSeasonDisciplinePlayerCountMap } from "@/lib/season/season-discipline-schedule";
import { geschlechtZuPronomenKey, pronomen } from "@/lib/text/pronomen";
import { traitAnzeige } from "@/lib/traits/trait-anzeige";

type Von = { von: number; bis: number };
export type BegruendungWert = { von: number; bis: number; exakt: boolean; klasse: string } | null;

/** Was die Zeile der Ansicht ohnehin schon weiß (alles Spannen bzw. öffentlich). */
export type BegruendungZeile = {
  id: string;
  klasse: string;
  rasse: string;
  alter: number | null;
  wissen: number;
  soeldner: boolean;
  fit: number | null;
  staerke: BegruendungWert;
  potenzial: BegruendungWert;
  marktwert: Von;
  gehalt: Von;
  note: ScoutNote | null;
};

export type ScoutBegruendungPunkt = { text: string; ohneNote?: boolean };

export type ScoutPassZeile = {
  art: "rasse" | "unterklassen" | "gesinnung" | "wesenszuege" | "bekannte" | "wechsel";
  label: string;
  text: string;
  klein: string;
  /** Beitrag zum Fit in Punkten; nur, wenn alles aufgedeckt ist. */
  punkte: number | null;
  /** Sonst nur die Richtung: -3 bis 3 Pfeile. */
  pfeile: number | null;
  unklar?: boolean;
};

export type ScoutBegruendung = {
  dafuer: ScoutBegruendungPunkt[];
  dagegen: ScoutBegruendungPunkt[];
  belege: { staerke: string; potenzial: string; marktwert: string; gehalt: string };
  vertrag: string;
  unklar: { zeilen: Array<{ titel: string; text: string }>; weiter: string };
  kader: Array<{
    id: string;
    name: string;
    kategorie: string;
    platzVon: number;
    platzBis: number;
    startplaetze: number;
    reihe: Array<{ id: string; name: string; portraitUrl: string | null; portraitPath: string | null; wert: BegruendungWert; er: boolean; bank: boolean }>;
  }>;
  /** Alle Disziplinen; `hilft` ist `null`, solange der eigene Kader keine vier Werte hat. */
  verstaerkung: Array<{ id: string; name: string; kategorie: string; wert: BegruendungWert; platzVon: number; platzBis: number; hilft: boolean | null }>;
  passt: { summe: number | null; zeilen: ScoutPassZeile[] };
  geld: { satz: string; rest: number | null; offen: number; gehalt: Von };
};

export type ScoutBegruendungKontext = {
  meinung: (zeile: BegruendungZeile, player: Player, disziplinen: Readonly<Record<string, Von>>) => ScoutMeinung;
  begruendung: (
    zeile: BegruendungZeile,
    player: Player,
    disziplinen: Readonly<Record<string, Von>>,
    attribute: Readonly<Record<string, Spanne | null | undefined>>,
  ) => ScoutBegruendung;
};

const mitte = (w: Von) => (w.von + w.bis) / 2;
const zahl1 = (v: number) => v.toLocaleString("de-DE", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const gross = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
const namen = (x: readonly string[], max = 3) => (x.length > max ? `${x.slice(0, max).join(", ")} u. a.` : x.join(", "));
const pfeile = (v: number) => (v === 0 ? 0 : Math.sign(v) * (Math.abs(v) >= 4 ? 3 : Math.abs(v) >= 2 ? 2 : 1));
const STARKE_BEZIEHUNG = new Set(["bund", "freund", "rivale", "erzfeind"]);

/** Einmal je Anfrage gebaut: der eigene Kader, die Startplätze, das Budget und wer im Draft weg ist. */
export function scoutBegruendungKontext(
  gameState: GameState,
  teamId: string,
  optionen: {
    /** Vierter eigener Wert je Disziplin, ungerundet (dieselben wie in der Note). */
    vierte: Readonly<Record<string, number>>;
    wert: (spanne: Spanne | null | undefined) => BegruendungWert;
  },
): ScoutBegruendungKontext {
  const eigeneIds = new Set((gameState.rosters ?? []).filter((r) => r.teamId === teamId).map((r) => r.playerId));
  const kader = gameState.players.filter((p) => eigeneIds.has(p.id));
  const werteVon = (p: Player): Record<string, number> => ({ ...(p.disciplineRatings ?? {}), ...(p.currentDisciplineValues ?? {}) });
  const kaderWerte = kader.map((p) => ({ p, begriff: persoenlichkeitVon(p).begriff, werte: werteVon(p) }));
  const plaetzeKarte = buildSeasonDisciplinePlayerCountMap(gameState);
  const plaetze = Object.fromEntries(gameState.disciplines.map((d) => [d.id, plaetzeKarte.get(d.id) ?? d.playerCount ?? 0]));
  const budget = scoutBerichtBudgetFuer(gameState, teamId);
  const meinungTeam: MeinungTeam = {
    kader: kaderWerte.map(({ p, begriff, werte }) => ({ name: p.name, begriff, werte })),
    plaetze,
    rest: budget?.rest ?? null,
    offen: budget?.offen ?? 1,
  };

  // Im Draft dieser Saison von einem anderen Team gezogen (dieselbe Regel wie „weg an …“ in der Mappe).
  const draft = gameState.seasonState.ligaDraft;
  const weg = new Map<string, string>();
  if (draft && draft.saisonId === gameState.season.id) {
    const gezogen = new Set((draft.verlauf ?? []).filter((e) => e.art === "pick").map((e) => e.playerId));
    const teamName = new Map(gameState.teams.map((t) => [t.teamId, t.name]));
    for (const r of gameState.rosters ?? []) if (r.teamId !== teamId && gezogen.has(r.playerId)) weg.set(r.playerId, teamName.get(r.teamId) ?? r.teamId);
  }

  const nameVon = (id: string) => gameState.players.find((p) => p.id === id)?.name ?? id;
  const karte = kaderBekannteKarte(gameState.seasonState.spielerBeziehungen, eigeneIds);
  const bekannteVon = (id: string, wissen: number): Bekannter[] => {
    const nur = karte?.get(id);
    return nur ? (sichtbareBekannte(new Map([[id, nur]]), () => wissen >= 100, nameVon)?.get(id) ?? []) : [];
  };

  const meinungSpieler = (zeile: BegruendungZeile, player: Player, disziplinen: Readonly<Record<string, Von>>): MeinungSpieler => {
    const charakter = zeile.wissen >= CHARAKTER_BEOBACHTET_AB ? persoenlichkeitVon(player) : null;
    return {
      id: player.id,
      name: player.name,
      g: geschlechtZuPronomenKey(player.gender),
      alter: zeile.alter,
      wissen: zeile.wissen,
      soeldner: zeile.soeldner,
      fit: zeile.fit,
      begriff: charakter?.begriff ?? null,
      beiwort: zeile.wissen >= CHARAKTER_GESCOUTET_AB ? (charakter?.beiwort ?? null) : null,
      staerke: zeile.staerke,
      potenzial: zeile.potenzial,
      gehalt: zeile.gehalt,
      note: zeile.note,
      disz: gameState.disciplines.flatMap((d) => (disziplinen[d.id] ? [{ id: d.id, name: d.name, kategorie: d.category, wert: disziplinen[d.id]! }] : [])),
      weg: weg.get(player.id) ?? null,
      bekannte: zeile.wissen >= 100 ? bekannteVon(player.id, zeile.wissen).map((b) => ({ name: b.mateName, freund: b.freund, stark: STARKE_BEZIEHUNG.has(b.stufe) })) : undefined,
    };
  };

  const meinung: ScoutBegruendungKontext["meinung"] = (zeile, player, disziplinen) => scoutMeinung(meinungSpieler(zeile, player, disziplinen), meinungTeam);

  const begruendung: ScoutBegruendungKontext["begruendung"] = (zeile, player, disziplinen, attribute) => {
    const p = pronomen(player);
    const wissen = zeile.wissen;
    const s = meinungSpieler(zeile, player, disziplinen);
    const note = zeile.note;

    // DAFÜR / DAGEGEN: die Stichworte der Note, dazu ein schwieriger Charakter (zählt nicht in die Note).
    const stichwort = (t: string) => gross(t.replace(/^mit viel Zukunft$/, "viel Zukunft"));
    const dafuer: ScoutBegruendungPunkt[] = (note?.hebt ?? []).slice(0, 4).map((t) => ({ text: stichwort(t) }));
    const dagegen: ScoutBegruendungPunkt[] = (note?.drueckt ?? []).slice(0, 4).map((t) => ({ text: stichwort(t) }));
    if (s.begriff && (CHARAKTER[s.begriff]?.[0] ?? 0) < 0 && dagegen.length < 4) dagegen.push({ text: "Schwieriger Charakter", ohneNote: true });

    // BELEGE unter den vier Kacheln.
    const b = note?.zerlegung.belege;
    const luft = zeile.potenzial && zeile.staerke ? mitte(zeile.potenzial) - mitte(zeile.staerke) : null;
    // Wer schon fast am Maximum ist, hat wenig Luft und trotzdem eine starke Zukunft: nicht "kaum noch Luft" nennen.
    const luftText = luft == null ? null : luft >= 12 ? "viel Luft nach oben" : luft >= 4 ? "noch etwas Luft" : mitte(zeile.potenzial!) >= 75 ? "schon ganz oben" : "kaum noch Luft";
    const eigenerRoster = (gameState.rosters ?? []).find((r) => r.playerId === player.id);
    const vertrag = eigenerRoster ? `bei ${gameState.teams.find((t) => t.teamId === eigenerRoster.teamId)?.name ?? "einem anderen Klub"}` : "vertragslos";
    const belege = {
      staerke: b ? `besser als ${b.staerkeRang} % aller Spieler` : "",
      potenzial: [zeile.alter != null ? `${zeile.alter} Jahre` : null, luftText].filter(Boolean).join(", "),
      marktwert: eigenerRoster ? vertrag : "vertragslos, keine Ablöse",
      gehalt: b ? `teurer als ${b.gehaltRang} % aller Spieler` : "",
    };

    // NOCH UNKLAR.
    const unbekannt = playerGeneratorAttributeKeys.filter((k) => !attribute[k]).length;
    const grob = playerGeneratorAttributeKeys.filter((k) => attribute[k] && !attribute[k]!.exakt).length;
    const sicht = getScoutedTraitView({
      traitsPositive: player.traitsPositive ?? [],
      traitsNegative: player.traitsNegative ?? [],
      scoutingLevel: getEffectiveScoutingLevel(gameState, teamId, player.id),
    });
    const sichtbareZuege = [...sicht.visiblePositiveTraits, ...sicht.visibleNegativeTraits];
    const verdeckt = sicht.hiddenPositiveTraitCount + sicht.hiddenNegativeTraitCount;
    const unklarZeilen: Array<{ titel: string; text: string }> = [];
    if (unbekannt || (grob && wissen < 100)) {
      unklarZeilen.push({ titel: "Attribute", text: [unbekannt ? `${unbekannt} von ${playerGeneratorAttributeKeys.length} unbekannt` : null, grob ? `${grob} nur grob` : null].filter(Boolean).join(", ") });
    }
    if (wissen < CHARAKTER_BEOBACHTET_AB) unklarZeilen.push({ titel: "Charakter", text: `ab ${CHARAKTER_BEOBACHTET_AB} % Wissen${verdeckt ? `, ${verdeckt} Wesenszüge verdeckt` : ""}` });
    else if (wissen < 100) unklarZeilen.push({ titel: "Charakter", text: `Genaueres und Gesinnung erst bei 100 %${verdeckt ? `, ${verdeckt} Wesenszüge verdeckt` : ""}` });
    // Ein dritter guter Wesenszug bleibt auch bei 100 % verborgen: dann offen sagen, dass er nie aufgeht.
    else if (verdeckt) unklarZeilen.push({ titel: "Wesenszüge", text: `${verdeckt} ${verdeckt === 1 ? "bleibt" : "bleiben"} auch bei 100 % verborgen` });
    if (zeile.potenzial && !zeile.potenzial.exakt) unklarZeilen.push({ titel: "Genaues Potenzial", text: "bleibt immer eine Spanne" });
    const weiter = wissen >= 100 ? "Fertig gescoutet, weiter scouten bringt nichts mehr." : `Weiter scouten lohnt sich: ${100 - wissen} Punkte bis 100 %.`;

    // IN DEINEM KADER: seine drei besten Disziplinen und wie viele er verstärkt.
    const platz = (id: string, w: Von) => {
      const eigen = kaderWerte.map((k) => Math.round(k.werte[id] ?? 0));
      return { von: 1 + eigen.filter((v) => v > w.bis).length, bis: 1 + eigen.filter((v) => v > w.von).length };
    };
    const mit = gameState.disciplines.flatMap((d) => (disziplinen[d.id] ? [{ d, w: disziplinen[d.id]! }] : []));
    const kaderDisz = [...mit]
      .sort((a, c) => mitte(c.w) - mitte(a.w))
      .slice(0, 3)
      .map(({ d, w }) => {
        const startplaetze = plaetze[d.id] ?? 0;
        const sortiert = kaderWerte.map((k) => ({ p: k.p, v: k.werte[d.id] ?? 0 })).sort((a, c) => c.v - a.v);
        const vor = sortiert.filter((x) => x.v > mitte(w)).length;
        const alle = sortiert.map((x) => ({
          id: x.p.id,
          name: x.p.name,
          portraitUrl: x.p.portraitUrl ?? null,
          portraitPath: x.p.portraitPath ?? null,
          wert: optionen.wert({ von: x.v, bis: x.v, exakt: true } as Spanne),
          er: false,
        }));
        alle.splice(vor, 0, { id: player.id, name: player.name, portraitUrl: player.portraitUrl ?? null, portraitPath: player.portraitPath ?? null, wert: optionen.wert(w as Spanne), er: true });
        // Sechs Plätze in der Reihe; er ist immer dabei, auch wenn er weit hinten stünde.
        const reihe = (vor < 6 ? alle.slice(0, 6) : [...alle.slice(0, 5), alle[vor]!]).map((x, i) => ({ ...x, bank: (i === 5 && vor >= 6 ? vor : i) >= startplaetze }));
        const r = platz(d.id, w);
        return { id: d.id, name: d.name, kategorie: d.category, platzVon: r.von, platzBis: r.bis, startplaetze, reihe };
      });
    const verstaerkung = mit.map(({ d, w }) => {
      const r = platz(d.id, w);
      const vierter = optionen.vierte[d.id];
      return { id: d.id, name: d.name, kategorie: d.category, wert: optionen.wert(w as Spanne), platzVon: r.von, platzBis: r.bis, hilft: vierter == null ? null : mitte(w) > vierter };
    });

    const passt = passtZeilen(gameState, teamId, zeile, player, kader, { sichtbareZuege, verdeckt, bekannte: bekannteVon(player.id, wissen) });

    // IST ER SEIN GELD WERT / PASST ER INS BUDGET.
    const gehalt = mitte(zeile.gehalt);
    const wertSatz =
      note?.preis.farbe === "blau" || note?.preis.farbe === "gruen"
        ? `${p.Er} ist günstig für das, was ${p.er} bringt.`
        : note?.preis.farbe === "gelb"
          ? `${p.Er} bringt, was ${p.er} kostet.`
          : note?.preis.farbe === "orange"
            ? `${p.Er} ist teuer für das, was ${p.er} bringt.`
            : note
              ? `${p.Er} kostet mehr, als ${p.er} heute bringt.`
              : "";
    let budgetSatz = "";
    if (budget) {
      const danach = budget.rest - gehalt;
      const uebrig = budget.offen - 1;
      budgetSatz =
        budget.rest <= 0
          ? "Du liegst schon über dem empfohlenen Gehalt."
          : danach < 0
            ? "Er passt nicht mehr ins Restgehalt."
            : uebrig > 0
              ? `Danach bleiben dir noch rund ${zahl1(danach)} C für ${uebrig === 1 ? "einen Platz" : `${uebrig} Plätze`}.`
              : `Danach bleiben dir noch rund ${zahl1(danach)} C.`;
      if (p.key !== "m") budgetSatz = budgetSatz.replace("Er passt", `${p.Er} passt`);
    }
    const geld = { satz: [wertSatz, budgetSatz].filter(Boolean).join(" "), rest: budget?.rest ?? null, offen: budget?.offen ?? 1, gehalt: zeile.gehalt };

    return { dafuer, dagegen, belege, vertrag, unklar: { zeilen: unklarZeilen, weiter }, kader: kaderDisz, verstaerkung, passt, geld };
  };

  return { meinung, begruendung };
}

/** „Passt er zu uns?“: Zahlen je Zeile nur bei 100 %, sonst Pfeile und Worte; die Gesinnung erst bei 100 %. */
function passtZeilen(
  gameState: GameState,
  teamId: string,
  zeile: BegruendungZeile,
  player: Player,
  kader: readonly Player[],
  wissen: { sichtbareZuege: string[]; verdeckt: number; bekannte: Bekannter[] },
): ScoutBegruendung["passt"] {
  const tokens = (x: Player) => ({
    race: x.race,
    alignment: x.alignment,
    subclasses: x.subclasses ?? [],
    traitsPositive: x.traitsPositive ?? [],
    traitsNegative: x.traitsNegative ?? [],
  });
  const voll = zeile.wissen >= 100 && wissen.verdeckt === 0;
  const fit = calculateTransfermarktFit(tokens(player), kader.map(tokens), { teamId });
  const matrix = getTeamRaceFit({ teamId, race: player.race }) != null || getTeamSubclassFitSum({ teamId, subclasses: player.subclasses ?? [] }) != null;
  const rasseWert = matrix ? fit.fitRace : fit.fitRace * 3;
  const zahlen = (v: number) => ({ punkte: voll ? Math.round(v * 10) / 10 : null, pfeile: voll ? null : pfeile(v) });
  const zeilen: ScoutPassZeile[] = [];

  zeilen.push({
    art: "rasse",
    label: "Rasse",
    text: player.race,
    klein: rasseWert >= 4 ? "passt sehr gut zu uns" : rasseWert > 0 ? "passt gut zu uns" : rasseWert === 0 ? "für uns neutral" : rasseWert <= -4 ? "passt gar nicht zu uns" : "passt eher nicht zu uns",
    ...zahlen(rasseWert),
  });

  const unter = (player.subclasses ?? []).filter(Boolean);
  if (unter.length) {
    const kaderUnter = new Set(kader.flatMap((k) => (k.subclasses ?? []).map(normalizeTransfermarktToken)));
    const je = unter.map((u) => ({ u, v: getTeamSubclassFit({ teamId, subclass: u }) ?? (kaderUnter.has(normalizeTransfermarktToken(u)) ? 1 : -1) }));
    const gut = je.filter((x) => x.v > 0);
    const schlecht = je.filter((x) => x.v < 0);
    const neutral = je.filter((x) => x.v === 0);
    zeilen.push({
      art: "unterklassen",
      label: "Unterklassen",
      text: unter.join(", "),
      klein:
        gut.length && schlecht.length
          ? fit.fitSubclasses === 0
            ? "gleicht sich aus"
            : `${schlecht.map((x) => x.u).join(", ")} passt nicht`
          : schlecht.length
            ? "passen nicht zu uns"
            : gut.length
              ? neutral.length
                ? `${neutral.map((x) => x.u).join(", ")} ist neutral`
                : "passen zu uns"
              : "für uns neutral",
      ...zahlen(fit.fitSubclasses),
    });
  }

  if (zeile.wissen >= 100 && player.alignment) {
    const gleich = kader.filter((k) => normalizeTransfermarktToken(k.alignment) === normalizeTransfermarktToken(player.alignment)).map((k) => k.name);
    zeilen.push({ art: "gesinnung", label: "Gesinnung", text: gleich.length ? `wie ${namen(gleich)}` : "niemand aus deinem Kader", klein: player.alignment, ...zahlen(fit.fitAlignment * 2) });
  }

  if (voll) {
    const zuege = wissen.sichtbareZuege;
    const mine = new Set(zuege.map(normalizeTransfermarktToken));
    const teiler = kader.filter((k) => [...(k.traitsPositive ?? []), ...(k.traitsNegative ?? [])].some((t) => mine.has(normalizeTransfermarktToken(t)))).map((k) => k.name);
    zeilen.push({
      art: "wesenszuege",
      label: "Wesenszüge",
      text: !zuege.length ? "keine besonderen" : teiler.length ? `wie ${namen(teiler)}` : "so keiner bei dir",
      klein: zuege.map((t) => traitAnzeige(t).toLowerCase()).join(", "),
      ...zahlen(fit.fitTraits * 0.8),
    });
  } else {
    zeilen.push({
      art: "wesenszuege",
      label: "Wesenszüge",
      text: wissen.verdeckt ? `${wissen.verdeckt} ${zeile.wissen >= 100 ? (wissen.verdeckt === 1 ? "bleibt verborgen" : "bleiben verborgen") : "verdeckt"}` : wissen.sichtbareZuege.length ? "alle bekannt" : "keine besonderen",
      klein: wissen.sichtbareZuege.map((t) => traitAnzeige(t).toLowerCase()).join(", "),
      punkte: null,
      pfeile: null,
      unklar: wissen.verdeckt > 0 && zeile.wissen < 100,
    });
  }

  const bekannt = wissen.bekannte.slice(0, 3);
  zeilen.push({
    art: "bekannte",
    label: "Bekannte",
    text: bekannt.length ? bekannt.map((b) => `${b.mateName} (${b.freund ? "Freund" : "Ärger"})`).join(", ") : zeile.wissen >= 100 ? "Niemand aus deinem Kader" : "Keiner deiner Spieler kennt ihn",
    klein: zeile.wissen >= 100 ? "" : "wen er kennt, zeigt erst volles Scouting",
    punkte: null,
    pfeile: null,
    unklar: !bekannt.length && zeile.wissen < 100,
  });

  if (zeile.soeldner) zeilen.push({ art: "wechsel", label: "Wechsel", text: "Söldner", klein: "käme auch bei schlechtem Fit", punkte: null, pfeile: 1 });

  const p = pronomen(player);
  if (p.key !== "m") for (const z of zeilen) if (z.art === "bekannte") z.text = z.text.replace("kennt ihn", `kennt ${p.ihn}`), (z.klein = z.klein.replace("er kennt", `${p.er} kennt`));
  return { summe: zeile.fit == null ? null : Math.round(zeile.fit), zeilen };
}
