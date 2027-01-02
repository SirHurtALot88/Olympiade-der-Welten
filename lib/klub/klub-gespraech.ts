/**
 * KLUBGESPRÄCH (KM5, Stempel `klubGespraech`, Doku `docs/regeln/klub-gespraech.md`): einen Klub anrufen, etwas anbieten und fordern.
 * Vorlage: Mockup `6-gespraech` / `6b-einverstanden`. Nur Server: der Browser zeigt die Ansicht, gerechnet und gebucht wird hier.
 * Zwischen zwei Menschen rechnet niemand eine Antwort aus: der Vorschlag geht an den anderen Menschen, er entscheidet.
 */
import type { GameState, GespraechPosten, KlubAnruf } from "@/lib/data/olyDataTypes";
import { getTeamLogoBrowserUrl } from "@/lib/data/mediaAssets";
import { gmPortraetPfad } from "@/lib/foundation/gm-aussehen";
import { getTeamGeneralManager } from "@/lib/foundation/team-general-managers";
import { bucheKlubTaten, istKiTeam, klubStufe, klubWert } from "@/lib/klub/klub-beziehung";
import { postenPunkte, type PostenPunkte } from "@/lib/klub/klub-gespraech-punkte";
import { gegnerSpitze, leiheHilft, willSpieler } from "@/lib/klub/klub-wille";
import { schliesseAb } from "@/lib/klub/klub-handel-abschluss";
import { charakterNein, istZugabe, KLUB_KREDIT, kiBedarf, kiNimmtNicht, kreditMax, rechneKredit, stundungMoeglich, type KreditRechnung } from "@/lib/klub/klub-kredit";
import {
  berichtNutzen,
  berichtSchonGegeben,
  deckt,
  kiAntwort,
  kiFreiesGeld,
  klubGewichte,
  KLUB_HANDEL_ZAHLEN,
  postenWert,
  satzFuer,
  wissenProzent,
  visierte,
  type Antwort,
} from "@/lib/klub/klub-handel-bewertung";
import {
  geldAnrufVerfallen,
  gespraechsWoche,
  geldText,
  interesseStufe,
  klubHandelVon,
  laufendeAbmachungen,
  mitHandel,
  offeneGefallen,
  postenText,
  spielerName,
  teamName,
  zusagenVoll,
} from "@/lib/klub/klub-handel-lesen";
import { FREUNDSCHAFTSSPIEL, spielSperre } from "@/lib/klub/klub-spiel";
import { leiheAusPosten, leiheFenster, leiheKosten, leiheUnterMenschenErlaubt } from "@/lib/leihe/leihe";
import { sperreFuer } from "@/lib/leihe/leihe-ansicht";
import { kiLeihHartesNein, kiLeihUrteil, LEIHE_KI } from "@/lib/leihe/leihe-ki";
import { kasseFreiFuerKauf, vorstandGibtAbloeseFrei } from "@/lib/market/kauf-reserve";
import { schuetzenhilfeZiele } from "@/lib/klub/klub-schuetzenhilfe";
import { klubPaketAktivFuer } from "@/lib/resolve/klub-paket";
import { klubAbmachungenAktivFuer } from "@/lib/resolve/klub-abmachungen";
import { leiheAktivFuer } from "@/lib/resolve/leihe";
import { marktwertFuerId } from "@/lib/marktwert/marktwert-spielstand";
import { klubGespraechAktivFuer } from "@/lib/resolve/klub-gespraech";
import { kreditGespraechAktivFuer } from "@/lib/resolve/kredit-gespraech";

const Z = KLUB_HANDEL_ZAHLEN;
const KANDIDATEN_MAX = 8;

export type Vorschlag = { gebe: GespraechPosten[]; bekomme: GespraechPosten[] };

export type Karte = { posten: GespraechPosten; schluessel: string; titel: string; unter: string; folge: string | null; wert?: PostenPunkte | null; /** Darf neben einem Kredit liegen. */ zugabe?: boolean; /** Statt `folge`, wenn neben der Leihe noch etwas liegt. */ folgePaket?: string };

export type GespraechAnsicht = {
  partner: { teamId: string; name: string; manager: string; bild: string | null; logo: string | null; stufe: string; mensch: boolean };
  ich: { name: string; logo: string | null };
  punkte: number;
  punkteMax: number;
  punkteSatz: string | null;
  spruch: string;
  antwort: Antwort | null;
  /** `zu` = diese Woche ist schon eingeschlagen oder aufgelegt. */
  zu: "einig" | "geplatzt" | null;
  gebe: Karte[];
  bekomme: Karte[];
  geld: { gebeMax: number; bekommeMax: number };
  tickt: Array<{ wort: string; satz: string }>;
  warnung: string;
  /** Regel `klubPaket`: Leihen liegen mit im Paket. */
  paket: boolean;
  /** Warum eine Zeile fehlt (Obergrenze erreicht). */
  grenze: string | null;
  /** KM8: `null` = in diesem Spielstand wird nicht geliehen. `bekomme` = ich leihe mir etwas, `gebe` = ich verleihe. */
  kredit: KreditAnsicht | null;
};

export type KreditAnsicht = {
  laufzeiten: number[];
  bekomme: { max: number; grund: string | null };
  gebe: { max: number; grund: string | null };
  /** Die Rechnung zum Kredit im aktuellen Vorschlag (`null` = keiner liegt auf dem Tisch oder er geht so nicht). */
  rechnung: KreditRechnung | null;
  folge: string | null;
  fehler: string | null;
};

/** Ein Posten bekommt genau einen Platz je Seite: Art plus Spieler bzw. Größe. */
export function postenSchluessel(p: GespraechPosten): string {
  if (p.art === "stundung") return `stundung:${p.loanId}`;
  if (p.art === "leihe") return `leihe:${p.playerId}`;
  if (p.art === "schuetzenhilfe") return `schuetzenhilfe:${p.matchdayId}:${p.rivaleTeamId}`;
  return p.art === "bericht" || p.art === "vorkaufsrecht" || p.art === "nicht_bieten" ? `${p.art}:${p.playerId}` : p.art === "gefallen" ? `gefallen:${p.groesse}` : p.art === "einloesen" ? `einloesen:${p.gefallenId}` : p.art;
}

function geldMax(gameState: GameState, teamId: string): number {
  const frei = Math.max(0, kasseFreiFuerKauf(gameState, teamId));
  if (!vorstandGibtAbloeseFrei(gameState, teamId, 0.5)) return 0;
  let max = Math.floor(frei * 2) / 2;
  while (max >= 0.5 && !vorstandGibtAbloeseFrei(gameState, teamId, max)) max = Math.floor(max * 0.8 * 2) / 2;
  return Math.max(0, max);
}

function folgeSatz(gameState: GameState, ich: string, gegen: string, p: GespraechPosten, spalte: "gebe" | "bekomme"): string | null {
  const mensch = !istKiTeam(gameState, gegen);
  const name = teamName(gameState, gegen);
  switch (p.art) {
    case "bericht":
      return spalte === "gebe"
        ? `${name} wissen dann über ${spielerName(gameState, p.playerId)} so viel wie du.`
        : `Du weißt dann über ${spielerName(gameState, p.playerId)} so viel wie sie (${wissenProzent(gameState, gegen, p.playerId)} %).`;
    case "nicht_abwerben":
      return `Keiner bietet diese Saison beim anderen. ${mensch ? "Ein Bruch steht in der Akte." : "Bietest du trotzdem, ist dein Wort gebrochen."}`;
    case "vorkaufsrecht":
      return spalte === "gebe"
        ? `Bevor du ${spielerName(gameState, p.playerId)} an andere gibst, dürfen ${name} mitgehen.`
        : `Bietet jemand für ${spielerName(gameState, p.playerId)}, erfährst du es und hast eine Woche.`;
    case "nicht_bieten":
      return spalte === "gebe" ? `Du bietest diese Saison nicht für ${spielerName(gameState, p.playerId)}.` : `${name} halten sich diese Saison bei ${spielerName(gameState, p.playerId)} raus.`;
    case "gefallen":
      return spalte === "gebe" ? `${name} dürfen dich um etwas bitten. Sagst du dann Nein, merken sie sich das.` : `Du hast bei ${name} etwas gut, zwei Saisons lang.`;
    case "einloesen":
      return "Dein Gefallen ist danach verbraucht.";
    case "leihe": {
      const kosten = leiheKosten(gameState, leiheAusPosten(spalte === "gebe" ? ich : gegen, spalte === "gebe" ? gegen : ich, p));
      const wer = spielerName(gameState, p.playerId);
      return `${spalte === "gebe" ? `${wer} spielt für ${name}. Du bekommst ${geldText(kosten.gebuehr)} Leihgebühr` : `${wer} spielt für dich. Du zahlst ${geldText(kosten.gebuehr)} Leihgebühr`}. Kaufoption und andere Bedingungen: Knopf „Leihe“ in der Klub-Akte.`;
    }
    case "schuetzenhilfe": {
      const tag = (gameState.season.matchdayIds ?? []).indexOf(p.matchdayId) + 1;
      return spalte === "gebe"
        ? `Du versprichst: am Spieltag ${tag} legst du deine beste freie Formkarte gegen ${teamName(gameState, p.rivaleTeamId)}. Tust du es nicht, ist dein Wort gebrochen.`
        : `${name} legen am Spieltag ${tag} ihre beste Formkarte gegen ${teamName(gameState, p.rivaleTeamId)}.`;
    }
    case "freundschaftsspiel":
      return `Die zweite Reihe spielt. ${geldText(FREUNDSCHAFTSSPIEL.einnahme)} Eintrittsgeld, junge Spieler sammeln einen Einsatz, der Zusammenhalt wächst. Wer spielt, geht müder in die Saison.`;
    case "geld":
    case "kredit":
    case "stundung":
      return null;
  }
}

function karte(gameState: GameState, ich: string, gegen: string, posten: GespraechPosten, spalte: "gebe" | "bekomme", unter?: string): Karte {
  const t = postenText(gameState, posten);
  const folgePaket =
    posten.art === "leihe" && klubPaketAktivFuer(gameState)
      ? `${spalte === "gebe" ? `${spielerName(gameState, posten.playerId)} spielt für ${teamName(gameState, gegen)}` : `${spielerName(gameState, posten.playerId)} spielt für dich`}, ohne Leihgebühr: sie steckt im Paket. Das Gehalt teilt ihr (${Math.round(posten.gehaltsAnteil * 100)} % beim Ausleiher).`
      : undefined;
  return { posten, schluessel: postenSchluessel(posten), titel: t.titel, unter: unter ?? t.unter, folge: folgeSatz(gameState, ich, gegen, posten, spalte), ...(folgePaket ? { folgePaket } : {}) };
}

const nachWert = (gameState: GameState, ids: string[]) => [...ids].sort((a, b) => marktwertFuerId(gameState, b) - marktwertFuerId(gameState, a));

/** Alles, was diese Woche wirklich auf den Tisch kann. Nur diese Zeilen nimmt der Server an. */
export function kandidaten(gameState: GameState, ich: string, gegen: string): { gebe: Karte[]; bekomme: Karte[] } {
  const mensch = !istKiTeam(gameState, gegen);
  const gefallen = offeneGefallen(gameState, ich, gegen);
  const abmachungen = laufendeAbmachungen(gameState, ich, gegen);
  const abgemacht = (art: string, playerId?: string) => abmachungen.some((a) => a.art === art && (!playerId || a.playerId === playerId));
  const abwerbenVoll = zusagenVoll(gameState, ich, "nicht_abwerben", Z.zusagenMax) || zusagenVoll(gameState, gegen, "nicht_abwerben", Z.zusagenMax);
  const kader = (teamId: string) => gameState.rosters.filter((r) => r.teamId === teamId).map((r) => r.playerId);
  const alle = gameState.rosters.map((r) => r.playerId);
  const meine = new Set(kader(ich));
  const ihre = new Set(kader(gegen));

  // Chris, 02.01.: was nichts nützt, liegt gar nicht erst zur Wahl. Nur ein Mitspieler entscheidet selbst, was ihm etwas wert ist.
  const nuetzt = (empfaenger: string, playerId: string) => (mensch && empfaenger === gegen) || willSpieler(gameState, empfaenger, playerId);

  const berichte = (geber: string, nehmer: string, spalte: "gebe" | "bekomme") =>
    alle
      .filter((id) => wissenProzent(gameState, geber, id) - wissenProzent(gameState, nehmer, id) >= Z.berichtAb && !(geber === ich ? meine : ihre).has(id) && !(nehmer === ich ? meine : ihre).has(id) && !berichtSchonGegeben(gameState, geber, nehmer, id))
      .filter((id) => nuetzt(nehmer, id) || gegnerSpitze(gameState, nehmer, id) != null)
      .map((id) => ({ id, wert: berichtNutzen(gameState, geber, nehmer, id), mw: marktwertFuerId(gameState, id) }))
      .filter((x) => x.wert > 0)
      .sort((a, b) => b.wert - a.wert || b.mw - a.mw)
      .slice(0, KANDIDATEN_MAX)
      .map((x) => karte(gameState, ich, gegen, { art: "bericht", playerId: x.id }, spalte, `Wissen ${wissenProzent(gameState, geber, x.id)} %`));

  const gebe: Karte[] = [...berichte(ich, gegen, "gebe")];
  const bekomme: Karte[] = [...berichte(gegen, ich, "bekomme")];

  const ihrBlick = nachWert(gameState, kader(ich)).sort((a, b) => interesseStufe(gameState, gegen, b) - interesseStufe(gameState, gegen, a));
  for (const id of ihrBlick.filter((id) => !abgemacht("vorkaufsrecht", id) && nuetzt(gegen, id)).slice(0, KANDIDATEN_MAX)) gebe.push(karte(gameState, ich, gegen, { art: "vorkaufsrecht", playerId: id }, "gebe"));
  const meinBlick = new Set(visierte(gameState, ich, gegen));
  const ihreBesten = nachWert(gameState, kader(gegen)).sort((a, b) => Number(meinBlick.has(b)) - Number(meinBlick.has(a)));
  for (const id of ihreBesten.filter((id) => !abgemacht("vorkaufsrecht", id) && willSpieler(gameState, ich, id)).slice(0, KANDIDATEN_MAX)) bekomme.push(karte(gameState, ich, gegen, { art: "vorkaufsrecht", playerId: id }, "bekomme"));

  const fremd = (id: string) => !meine.has(id) && !ihre.has(id);
  const ihreZiele = mensch ? [] : nachWert(gameState, alle.filter((id) => fremd(id) && interesseStufe(gameState, gegen, id) >= 2));
  for (const id of (zusagenVoll(gameState, ich, "nicht_bieten", Z.zusagenMax) ? [] : ihreZiele).filter((id) => !abgemacht("nicht_bieten", id)).slice(0, KANDIDATEN_MAX)) gebe.push(karte(gameState, ich, gegen, { art: "nicht_bieten", playerId: id }, "gebe"));
  const wunsch = new Set((gameState.seasonState.transferWishlist ?? []).filter((z) => z.teamId === ich).map((z) => z.playerId));
  const meineZiele = nachWert(gameState, alle.filter((id) => fremd(id) && wunsch.has(id) && !abgemacht("nicht_bieten", id) && !zusagenVoll(gameState, gegen, "nicht_bieten", Z.zusagenMax)))
    .sort((a, b) => interesseStufe(gameState, gegen, b) - interesseStufe(gameState, gegen, a));
  for (const id of meineZiele.filter((id) => mensch || willSpieler(gameState, gegen, id)).slice(0, KANDIDATEN_MAX)) bekomme.push(karte(gameState, ich, gegen, { art: "nicht_bieten", playerId: id }, "bekomme"));

  if (!abgemacht("nicht_abwerben") && !abwerbenVoll) bekomme.push(karte(gameState, ich, gegen, { art: "nicht_abwerben" }, "bekomme"));

  if (!mensch) {
    // Höchstens zwei offene Scheine je Richtung: ein dritter wird nicht angenommen.
    for (const groesse of ["klein", "gross"] as const) {
      if (gefallen.schuldig.length < 2) gebe.push(karte(gameState, ich, gegen, { art: "gefallen", groesse }, "gebe"));
      if (gefallen.gut.length < 2) bekomme.push(karte(gameState, ich, gegen, { art: "gefallen", groesse }, "bekomme"));
    }
    for (const g of gefallen.gut) gebe.push(karte(gameState, ich, gegen, { art: "einloesen", gefallenId: g.id }, "gebe"));
  }
  if (klubAbmachungenAktivFuer(gameState)) {
    const fenster = leiheAktivFuer(gameState) && leiheFenster(gameState) && (!mensch || (leiheUnterMenschenErlaubt(gameState, ich) && leiheUnterMenschenErlaubt(gameState, gegen)));
    if (fenster) {
      for (const [verleiher, ausleiher, spalte, ziel] of [[ich, gegen, "gebe", gebe], [gegen, ich, "bekomme", bekomme]] as const) {
        const zeilen = nachWert(gameState, kader(verleiher))
          .map((playerId) => ({ art: "leihe" as const, playerId, dauer: "saisonende" as const, gehaltsAnteil: LEIHE_KI.anteil }))
          .filter((p) => !sperreFuer(gameState, ich, gegen, leiheAusPosten(verleiher, ausleiher, p)))
          // Mit `klubPaket` steht nur da, was der andere nehmen bzw. hergeben würde (Chris, 02.01.).
          .filter((p) => mensch || !klubPaketAktivFuer(gameState) || !kiLeihHartesNein(gameState, ich, leiheAusPosten(verleiher, ausleiher, p)))
          // Wer beim Ausleiher nirgends unter die besten drei käme, steht nicht zur Wahl.
          .filter((p) => leiheHilft(gameState, ausleiher, p.playerId) !== null)
          .slice(0, KANDIDATEN_MAX);
        for (const p of zeilen) ziel.push(karte(gameState, ich, gegen, p, spalte));
      }
    }
    if (!spielSperre(gameState, ich, gegen)) bekomme.push(karte(gameState, ich, gegen, { art: "freundschaftsspiel" }, "bekomme"));
  }
  if (klubPaketAktivFuer(gameState)) {
    for (const p of schuetzenhilfeZiele(gameState, ich, gegen)) gebe.push(karte(gameState, ich, gegen, p, "gebe"));
    for (const p of schuetzenhilfeZiele(gameState, gegen, ich)) bekomme.push(karte(gameState, ich, gegen, p, "bekomme"));
    if (kreditGespraechAktivFuer(gameState)) {
      for (const l of gameState.seasonState.loans ?? []) {
        if (stundungMoeglich(gameState, l.loanId, gegen, ich) && (l.ratenOffen ?? 0) > 1) bekomme.push(karte(gameState, ich, gegen, { art: "stundung", loanId: l.loanId }, "bekomme"));
      }
    }
    for (const k of gebe) if (k.posten.art === "einloesen" && gefallen.gut.some((g) => g.id === (k.posten as { gefallenId: string }).gefallenId && g.groesse === "gross")) k.zugabe = true;
  }
  for (const k of [...gebe, ...bekomme]) if (k.posten.art === "gefallen" || k.posten.art === "vorkaufsrecht") k.zugabe = true;
  return { gebe, bekomme };
}

/** Leihe und Freundschaftsspiel liegen allein auf dem Tisch. */
const einzelZeile = (v: Vorschlag) => [...v.gebe, ...v.bekomme].find((p) => p.art === "leihe" || p.art === "freundschaftsspiel") ?? null;

/** Allein auf dem Tisch: immer das Freundschaftsspiel; die Leihe auch, ausser sie liegt mit der Regel `klubPaket` in einem Paket. */
const liegtAllein = (gameState: GameState, v: Vorschlag) => {
  const p = einzelZeile(v);
  return Boolean(p) && (p!.art === "freundschaftsspiel" || !klubPaketAktivFuer(gameState) || v.gebe.length + v.bekomme.length === 1);
};

function pruefeEinzelZeile(gameState: GameState, ich: string, gegen: string, v: Vorschlag): string | null {
  if (!klubAbmachungenAktivFuer(gameState)) return "In diesem Spielstand geht das nicht über das Gespräch.";
  if (v.gebe.length + v.bekomme.length !== 1) return "Leihe und Freundschaftsspiel besprecht ihr einzeln, ohne weitere Zeilen.";
  const p = einzelZeile(v)!;
  const verleihe = v.gebe.length === 1;
  if (p.art === "freundschaftsspiel") return spielSperre(gameState, ich, gegen);
  if (p.art !== "leihe") return "Eine Zeile geht so nicht.";
  // Anteil und Dauer kommen nie frei aus dem Browser.
  if (p.gehaltsAnteil !== LEIHE_KI.anteil || p.dauer !== "saisonende") return "Diese Bedingungen gehen nur über das Leih-Fenster.";
  if (!leiheAktivFuer(gameState)) return "In diesem Spielstand gibt es keine Leihen.";
  return sperreFuer(gameState, ich, gegen, leiheAusPosten(verleihe ? ich : gegen, verleihe ? gegen : ich, p));
}

/** Die Antwort eines KI-Klubs auf eine (geprüfte) Leihe oder ein Spiel. */
/** Im Paket: der KI-Klub kann an der Leihe auch ohne Geld Nein sagen (gebraucht, verfeindet, hilft nicht). */
function paketLeihNein(gameState: GameState, ich: string, gegen: string, v: Vorschlag): Antwort | null {
  const p = einzelZeile(v);
  if (p?.art !== "leihe") return null;
  const verleihe = v.gebe.includes(p);
  const nein = kiLeihHartesNein(gameState, ich, leiheAusPosten(verleihe ? ich : gegen, verleihe ? gegen : ich, p));
  return nein ? { stufe: "keine_chance", satz: nein, fehlt: nein } : null;
}

function einzelAntwort(gameState: GameState, ich: string, gegen: string, v: Vorschlag): Antwort {
  const p = einzelZeile(v)!;
  if (p.art !== "leihe") return { stufe: "einverstanden", satz: satzFuer(gameState, gegen, "einverstanden"), fehlt: null };
  const verleihe = v.gebe.length === 1;
  const urteil = kiLeihUrteil(gameState, ich, leiheAusPosten(verleihe ? ich : gegen, verleihe ? gegen : ich, p));
  if (urteil.art === "ja") return { stufe: "einverstanden", satz: urteil.spruch, fehlt: null };
  return { stufe: urteil.art === "gegen" ? "fehlt" : "keine_chance", satz: urteil.spruch, fehlt: urteil.spruch };
}

const kreditZeile = (zeilen: GespraechPosten[]) => zeilen.find((p): p is Extract<GespraechPosten, { art: "kredit" }> => p.art === "kredit");

/** Der Kredit eines Vorschlags: wer gibt, wer nimmt, und was der Nehmer obendrauf legt. */
function kreditTeile(ich: string, gegen: string, v: Vorschlag) {
  const meiner = kreditZeile(v.gebe);
  const posten = meiner ?? kreditZeile(v.bekomme);
  if (!posten) return null;
  const spalte: "gebe" | "bekomme" = meiner ? "gebe" : "bekomme";
  return { posten, spalte, geber: meiner ? ich : gegen, nehmer: meiner ? gegen : ich, zugaben: meiner ? v.bekomme : v.gebe, andere: meiner ? v.gebe : v.bekomme };
}

/** Ein Kredit ist ein eigener Vorschlag: der Kredit, dazu höchstens eine Zugabe des Nehmers. */
function pruefeKreditVorschlag(gameState: GameState, ich: string, gegen: string, v: Vorschlag): string | null {
  if (!kreditGespraechAktivFuer(gameState)) return "In diesem Spielstand wird beim Gespräch nicht geliehen.";
  const t = kreditTeile(ich, gegen, v)!;
  if (t.andere.length !== 1 || t.zugaben.some((p) => p.art === "kredit")) return "Ein Kredit je Gespräch, ohne weitere Zeilen auf derselben Seite.";
  if (t.zugaben.length > 1) return "Zu einem Kredit gehört höchstens eine Zugabe.";
  const mensch = !istKiTeam(gameState, gegen);
  if (t.zugaben.length) {
    if (t.spalte === "gebe" && !mensch) return "Die KI zahlt Zins und Raten, sie legt nichts obendrauf.";
    const zugabe = t.zugaben[0]!;
    const seite = t.spalte === "gebe" ? "bekomme" : "gebe";
    if (!istZugabe(zugabe) || !kandidaten(gameState, ich, gegen)[seite].some((k) => k.schluessel === postenSchluessel(zugabe) && k.zugabe)) return "Diese Zugabe geht so nicht.";
  }
  const r = rechneKredit(gameState, { geber: t.geber, nehmer: t.nehmer, betrag: t.posten.betrag, laufzeit: t.posten.laufzeit, zugaben: t.zugaben });
  if (!r.ok) return r.grund;
  if (t.spalte === "gebe" && !mensch) return kiNimmtNicht(gameState, gegen, t.posten.betrag, t.posten.laufzeit, r.rechnung.zins);
  return null;
}

/** Die Antwort eines KI-Klubs auf einen (geprüften) Kredit-Vorschlag: nur der Charakter kann noch Nein sagen. */
function kreditAntwort(gameState: GameState, ich: string, gegen: string, v: Vorschlag): Antwort {
  const t = kreditTeile(ich, gegen, v)!;
  const nein = t.spalte === "bekomme" ? charakterNein(gameState, gegen, ich, t.posten.betrag, t.posten.laufzeit, t.zugaben) : null;
  if (!nein) return { stufe: "einverstanden", satz: satzFuer(gameState, gegen, "einverstanden"), fehlt: null };
  return { stufe: nein.stufe, satz: `${satzFuer(gameState, gegen, nein.stufe === "fehlt" ? "fehlt" : "stimmung")} ${nein.grund}`, fehlt: nein.grund };
}

/** Der zugesagte Satz kommt nur vom Server, nie aus dem Browser. */
function mitZins(gameState: GameState, ich: string, gegen: string, v: Vorschlag): Vorschlag {
  const t = kreditTeile(ich, gegen, v);
  if (!t) return v;
  const r = rechneKredit(gameState, { geber: t.geber, nehmer: t.nehmer, betrag: t.posten.betrag, laufzeit: t.posten.laufzeit, zugaben: t.zugaben });
  const zins = r.ok ? r.rechnung.zins : undefined;
  const setze = (zeilen: GespraechPosten[]) => zeilen.map((p) => (p.art === "kredit" ? { art: "kredit" as const, betrag: p.betrag, laufzeit: p.laufzeit, zins } : p));
  return { gebe: setze(v.gebe), bekomme: setze(v.bekomme) };
}

const zahlText = (w: number) => w.toLocaleString("de-DE", { maximumFractionDigits: 2 });

function kreditAnsicht(gameState: GameState, ich: string, gegen: string, v: Vorschlag | null): KreditAnsicht | null {
  if (!kreditGespraechAktivFuer(gameState)) return null;
  const mensch = !istKiTeam(gameState, gegen);
  const bekommeMax = kreditMax(gameState, gegen, ich);
  const bedarf = mensch ? Number.POSITIVE_INFINITY : kiBedarf(gameState, gegen);
  const gebeMax = Math.max(0, Math.min(kreditMax(gameState, ich, gegen), bedarf));
  const ansicht: KreditAnsicht = {
    laufzeiten: [...KLUB_KREDIT.laufzeiten],
    bekomme: { max: bekommeMax, grund: bekommeMax >= 1 ? null : "Sie haben gerade nichts übrig, das sie verleihen können." },
    gebe: { max: gebeMax, grund: gebeMax >= 1 ? null : bedarf <= 0 ? "Sie brauchen gerade kein Geld." : "Du kannst gerade nichts verleihen." },
    rechnung: null,
    folge: null,
    fehler: null,
  };
  const t = v ? kreditTeile(ich, gegen, v) : null;
  if (!t) return ansicht;
  const fehler = pruefeKreditVorschlag(gameState, ich, gegen, v!);
  if (fehler) return { ...ansicht, fehler };
  const r = rechneKredit(gameState, { geber: t.geber, nehmer: t.nehmer, betrag: t.posten.betrag, laufzeit: t.posten.laufzeit, zugaben: t.zugaben });
  if (!r.ok) return { ...ansicht, fehler: r.grund };
  const k = r.rechnung;
  const raten = k.rateJeSpieltag != null ? `${zahlText(k.rateJeSpieltag)} C je Spieltag, ${k.ratenGesamt} Raten` : `${zahlText(k.jeSaison)} C je Saison, ${t.posten.laufzeit} Saisons`;
  const zinsen = `${zahlText(k.gesamtZinsen)} C Zinsen`;
  const folge =
    t.spalte === "bekomme"
      ? `${geldText(t.posten.betrag)} sofort aufs Konto. Danach ${raten}, zusammen ${zinsen}.`
      : `${geldText(t.posten.betrag)} gehen sofort raus. Zurück kommen ${raten}, dabei ${zinsen} für dich.`;
  return { ...ansicht, rechnung: k, folge };
}

/** Prüft den Vorschlag gegen das, was wirklich geht. `null` = in Ordnung, sonst der Grund in einem Satz. */
export function pruefeVorschlag(gameState: GameState, ich: string, gegen: string, v: Vorschlag): string | null {
  if (!klubGespraechAktivFuer(gameState)) return "In diesem Spielstand gibt es keine Klubgespräche.";
  if (ich === gegen || !gameState.teams.some((t) => t.teamId === gegen) || !gameState.teams.some((t) => t.teamId === ich)) return "Diesen Klub kann man nicht anrufen.";
  if ([...v.gebe, ...v.bekomme].some((p) => p.art === "kredit")) return pruefeKreditVorschlag(gameState, ich, gegen, v);
  if (liegtAllein(gameState, v)) return pruefeEinzelZeile(gameState, ich, gegen, v);
  if (!v.gebe.length || !v.bekomme.length) return "Beide Seiten brauchen mindestens eine Zeile.";
  const moeglich = kandidaten(gameState, ich, gegen);
  const mensch = !istKiTeam(gameState, gegen);
  for (const [spalte, zeilen] of [["gebe", v.gebe], ["bekomme", v.bekomme]] as const) {
    const schluessel = zeilen.map(postenSchluessel);
    if (new Set(schluessel).size !== schluessel.length) return "Eine Zeile liegt doppelt auf dem Tisch.";
    for (const p of zeilen) {
      if (p.art === "geld") {
        const max = spalte === "gebe" ? geldMax(gameState, ich) : mensch ? geldMax(gameState, gegen) : kiFreiesGeld(gameState, gegen);
        if (!(p.betrag >= 0.5) || p.betrag > max + 1e-9) return spalte === "gebe" ? `Mehr als ${geldText(max)} hast du nicht frei.` : "So viel haben sie nicht übrig.";
      } else if (!moeglich[spalte].some((k) => k.schluessel === postenSchluessel(p))) {
        return "Eine Zeile geht so nicht mehr.";
      }
    }
  }
  const hat = (zeilen: GespraechPosten[], art: GespraechPosten["art"]) => zeilen.some((p) => p.art === art);
  if (hat(v.gebe, "geld") && hat(v.bekomme, "geld")) return "Geld liegt nur auf einer Seite.";
  if ((hat(v.gebe, "geld") && hat(v.bekomme, "gefallen")) || (hat(v.bekomme, "geld") && hat(v.gebe, "gefallen"))) return "Ein Gefallen wird nie zu Geld.";
  if (hat(v.gebe, "nicht_abwerben")) return "Nicht abwerben gilt ohnehin für beide.";
  // Die Obergrenze gilt auch innerhalb eines Vorschlags.
  for (const [geber, zeilen] of [[ich, v.gebe], [gegen, v.bekomme]] as const) {
    const neue = zeilen.filter((p) => p.art === "nicht_bieten").length;
    if (neue && neue + laufendeAbmachungen(gameState, geber).filter((a) => a.art === "nicht_bieten" && a.geberTeamId === geber).length > Z.zusagenMax) return "Mehr als zwei „Nicht bieten“ gleichzeitig gehen nicht.";
  }
  const paket = klubPaketAktivFuer(gameState);
  for (const p of v.gebe) {
    if (p.art !== "einloesen") continue;
    const groesse = klubHandelVon(gameState).gefallen.find((g) => g.id === p.gefallenId)!.groesse;
    if (!v.bekomme.some((b) => deckt(groesse, b, paket))) {
      if (paket) return groesse === "klein" ? "Ein kleiner Gefallen deckt einen Bericht, einen Vortritt oder eine Leihe." : "Ein großer Gefallen deckt Schützenhilfe, einen günstigen Kredit oder eine Rate später.";
      return groesse === "klein" ? "Ein kleiner Gefallen deckt einen Bericht." : "Ein großer Gefallen deckt eine Abmachung.";
    }
  }
  if ([...v.gebe, ...v.bekomme].filter((p) => p.art === "leihe").length > 1) return "Je Paket höchstens eine Leihe.";
  for (const zeilen of [v.gebe, v.bekomme]) {
    const tage = zeilen.flatMap((p) => (p.art === "schuetzenhilfe" ? [p.matchdayId] : []));
    if (new Set(tage).size !== tage.length) return "Je Spieltag nur ein Versprechen.";
  }
  const leiheZeile = einzelZeile(v);
  if (leiheZeile?.art === "leihe") {
    // Auch im Paket bleiben Anteil und Dauer fest, und die Leih-Regeln gelten.
    const verleihe = v.gebe.includes(leiheZeile);
    if (leiheZeile.gehaltsAnteil !== LEIHE_KI.anteil || leiheZeile.dauer !== "saisonende") return "Diese Bedingungen gehen nur über das Leih-Fenster.";
    const sperre = sperreFuer(gameState, ich, gegen, { ...leiheAusPosten(verleihe ? ich : gegen, verleihe ? gegen : ich, leiheZeile), gebuehr: 0 });
    if (sperre) return sperre;
  }
  if (mensch) {
    // Unter Menschen: Geld nur im Rahmen dessen, was die Gegenseite dafür gibt.
    for (const [geld, sache, spalte] of [[v.gebe, v.bekomme, "bekomme"], [v.bekomme, v.gebe, "gebe"]] as const) {
      const betrag = geld.reduce((s, p) => s + (p.art === "geld" ? p.betrag : 0), 0);
      if (!betrag) continue;
      const wert = sache.reduce((s, p) => {
        const w = spalte === "bekomme" ? postenWert(gameState, ich, gegen, p, "bekomme").kosten : postenWert(gameState, ich, gegen, p, "gebe").nutzen;
        return s + w;
      }, 0);
      const max = Math.max(1, Math.ceil(wert * Z.menschenGeldFaktor * 2) / 2);
      if (betrag > max + 1e-9) return `Unter Mitspielern sind dafür höchstens ${geldText(max)} drin.`;
    }
  }
  return null;
}

function sitz(gameState: GameState, ich: string, gegen: string) {
  const woche = gespraechsWoche(gameState);
  const gemerkt = klubHandelVon(gameState).gespraeche[`${ich}>${gegen}`];
  const wert = klubWert(gameState, gegen, ich);
  const max = Z.punkte + (wert >= 3 ? 1 : wert <= -2 ? -1 : 0);
  return gemerkt && gemerkt.woche === woche ? { punkte: Math.min(max, gemerkt.punkte), zu: gemerkt.zu, max, woche, wert } : { punkte: max, zu: null, max, woche, wert };
}

function begruessung(gameState: GameState, ich: string, gegen: string, wert: number): string {
  // Was das Scouting aufdeckt, fällt auch dem Gegenüber auf.
  const angeschaut = gameState.rosters.filter((r) => r.teamId === gegen && wissenProzent(gameState, ich, r.playerId) >= 60).sort((a, b) => marktwertFuerId(gameState, b.playerId) - marktwertFuerId(gameState, a.playerId))[0];
  if (angeschaut) return `Ihr habt euch ${spielerName(gameState, angeschaut.playerId)} sehr genau angesehen. Also, was wollt ihr?`;
  if (wert >= 3) return "Schön, von euch zu hören. Was liegt an?";
  if (wert <= -2) return "Ihr traut euch was. Macht es kurz.";
  return "Ich höre.";
}

const TICKT = (gewicht: number, hoch: string, mittel: string, tief: string) => (gewicht >= 1.2 ? hoch : gewicht >= 0.8 ? mittel : tief);

export function gespraechAnsicht(gameState: GameState, ich: string, gegen: string, antwort: Antwort | null = null, vorschlag: Vorschlag | null = null): GespraechAnsicht | null {
  if (!klubGespraechAktivFuer(gameState)) return null;
  const meinTeam = gameState.teams.find((t) => t.teamId === ich);
  const team = gameState.teams.find((t) => t.teamId === gegen);
  if (!meinTeam || !team || ich === gegen) return null;
  const mensch = !istKiTeam(gameState, gegen);
  const gm = mensch ? null : getTeamGeneralManager(gameState, gegen);
  const s = sitz(gameState, ich, gegen);
  const g = klubGewichte(gameState, gegen);
  const k = kandidaten(gameState, ich, gegen);
  return {
    partner: { teamId: gegen, name: team.name, manager: gm?.profile.name ?? team.name, bild: gm ? gmPortraetPfad(gm.assignment.gmId) : null, logo: getTeamLogoBrowserUrl(gegen, team.logoPath) ?? null, stufe: mensch ? "Mitspieler" : klubStufe(s.wert), mensch },
    ich: { name: meinTeam.name, logo: getTeamLogoBrowserUrl(ich, meinTeam.logoPath) ?? null },
    punkte: s.punkte,
    punkteMax: s.max,
    punkteSatz: s.max > Z.punkte ? "einer mehr, weil ihr befreundet seid" : s.max < Z.punkte ? "einer weniger, die Stimmung ist angespannt" : null,
    spruch: mensch ? `${team.name} wird von einem Menschen geführt. Dein Vorschlag geht in seine Klub-Akte.` : s.zu === "geplatzt" ? "Für diese Woche reicht es mir." : s.zu === "einig" ? "Abgemacht. Nächste Woche wieder." : (antwort?.satz ?? begruessung(gameState, ich, gegen, s.wert)),
    antwort,
    zu: mensch ? null : s.zu,
    paket: klubPaketAktivFuer(gameState),
    grenze: zusagenVoll(gameState, ich, "nicht_abwerben", Z.zusagenMax)
      ? "„Nicht abwerben“ geht nicht: du hast schon zwei laufende Zusagen."
      : zusagenVoll(gameState, gegen, "nicht_abwerben", Z.zusagenMax)
        ? "„Nicht abwerben“ geht nicht: dieser Klub hat schon zwei laufende Zusagen."
        : null,
    gebe: k.gebe.map((z) => ({ ...z, wert: postenPunkte(gameState, ich, gegen, z.posten, "gebe") })),
    // „Nicht abwerben“ nützt nur, wenn dort jemand einen meiner Spieler im Blick hat. Ein Mitspieler entscheidet das selbst.
    bekomme: k.bekomme.filter((z) => mensch || z.posten.art !== "nicht_abwerben" || visierte(gameState, gegen, ich).length > 0).map((z) => ({ ...z, wert: postenPunkte(gameState, ich, gegen, z.posten, "bekomme") })),
    geld: { gebeMax: geldMax(gameState, ich), bekommeMax: mensch ? geldMax(gameState, gegen) : kiFreiesGeld(gameState, gegen) },
    kredit: kreditAnsicht(gameState, ich, gegen, vorschlag),
    tickt: mensch
      ? []
      : [
          { wort: "Geld", satz: TICKT(g.geld, "zählt am meisten", "zählt", "ist nicht alles") },
          { wort: "Gefallen", satz: TICKT(g.gefallen, "nehmen sie gern", "nehmen sie", "mögen sie nicht") },
        ],
    warnung: mensch ? "Zwischen Menschen ändert sich kein Preis. Was ihr abmacht, steht in der Akte, auch ein Bruch." : "Wer sein Wort bricht, zahlt dafür: der Manager vergisst es nicht, und seine Freunde hören davon.",
  };
}

export type GespraechErgebnis = { ok: true; gameState: GameState; antwort: Antwort | null; gesendet?: boolean } | { ok: false; grund: string };

/** „Vorschlagen“: die KI antwortet (ein Nein kostet Geduld). „Handschlag“ bucht. Bei einem Menschen geht der Vorschlag an ihn. */
export function schlageVor(gameState: GameState, ich: string, gegen: string, v: Vorschlag, handschlag = false): GespraechErgebnis {
  const grund = pruefeVorschlag(gameState, ich, gegen, v);
  if (grund) return { ok: false, grund };
  const handel = klubHandelVon(gameState);
  const zeilen = mitZins(gameState, ich, gegen, v);
  if (!istKiTeam(gameState, gegen)) {
    if (handel.anrufe.some((a) => a.status === "offen" && a.vonTeamId === ich && a.anTeamId === gegen)) return { ok: false, grund: "Dein letzter Vorschlag liegt noch dort." };
    // Aus Sicht des Empfängers: was ich bekommen will, gibt er.
    const anruf: KlubAnruf = { id: `vorschlag-${gameState.season.id}-${handel.anrufe.length + 1}-${ich}`, vonTeamId: ich, anTeamId: gegen, gebe: zeilen.bekomme, bekomme: zeilen.gebe, satz: `${teamName(gameState, ich)} schlagen euch etwas vor.`, woche: gespraechsWoche(gameState), seasonNr: Number(/(\d+)$/.exec(gameState.season.id)?.[1] ?? 1), status: "offen" };
    return { ok: true, gameState: mitHandel(gameState, { ...handel, anrufe: [...handel.anrufe, anruf].slice(-40) }), antwort: null, gesendet: true };
  }
  const s = sitz(gameState, ich, gegen);
  if (s.zu) return { ok: false, grund: s.zu === "einig" ? "Diese Woche habt ihr schon eingeschlagen." : "Diese Woche redet der Klub nicht mehr mit dir." };
  const antwort = liegtAllein(gameState, v) ? einzelAntwort(gameState, ich, gegen, v) : kreditTeile(ich, gegen, v) ? kreditAntwort(gameState, ich, gegen, v) : (paketLeihNein(gameState, ich, gegen, v) ?? kiAntwort(gameState, ich, gegen, v.gebe, v.bekomme));
  // Ein Ja bucht erst mit dem Handschlag; bis dahin ändert sich nichts und es kostet keine Geduld.
  if (antwort.stufe === "einverstanden") return { ok: true, gameState: handschlag ? schliesseAb(gameState, ich, gegen, zeilen.gebe, zeilen.bekomme) : gameState, antwort };
  const punkte = Math.max(0, s.punkte - (antwort.stufe === "keine_chance" ? 2 : 1));
  let stand = mitHandel(gameState, { ...handel, gespraeche: { ...handel.gespraeche, [`${ich}>${gegen}`]: { woche: s.woche, punkte, zu: punkte === 0 ? "geplatzt" : null } } });
  if (punkte === 0) stand = bucheKlubTaten(stand, [{ id: `gespraech:geplatzt:${s.woche}:${ich}>${gegen}`, tat: "geplatzt", werTeamId: gegen, gegenTeamId: ich }]);
  return { ok: true, gameState: stand, antwort };
}

/**
 * WAS EINEM „ANNEHMEN“ HEUTE IM WEG STEHT (`null` = geht). Rein. `antworteAufAnruf` UND die Klub-Akte fragen hier, damit kein
 * Knopf „Annehmen“ zu einem Angebot steht, das beim Klick abgelehnt wird (gezeigt = gebucht).
 */
export function anrufHindernis(gameState: GameState, meinTeamId: string, anruf: KlubAnruf): string | null {
  if (anruf.status !== "offen" || geldAnrufVerfallen(gameState, anruf)) return "Das Angebot liegt nicht mehr auf dem Tisch.";
  // Vorschlag eines Menschen: heute noch einmal prüfen, aus seiner Sicht.
  if (!istKiTeam(gameState, anruf.vonTeamId)) return pruefeVorschlag(gameState, anruf.vonTeamId, meinTeamId, { gebe: anruf.bekomme, bekomme: anruf.gebe });
  if (anruf.gebe.some((p) => p.art === "nicht_abwerben") && (zusagenVoll(gameState, meinTeamId, "nicht_abwerben", Z.zusagenMax) || zusagenVoll(gameState, anruf.vonTeamId, "nicht_abwerben", Z.zusagenMax))) {
    return "Mehr als zwei „Nicht abwerben“ gleichzeitig gehen nicht.";
  }
  // Kredit und Stundung: das zugesagte Vorkaufsrecht muss einen Spieler treffen, den ich noch habe.
  const geldAnruf = anruf.bekomme.some((p) => p.art === "kredit" || p.art === "stundung");
  const alle = { gebe: anruf.gebe, bekomme: anruf.bekomme };
  if (liegtAllein(gameState, alle)) {
    const grund = pruefeEinzelZeile(gameState, meinTeamId, anruf.vonTeamId, alle);
    if (grund) return grund;
  }
  for (const p of anruf.gebe) {
    if (p.art === "schuetzenhilfe" && !schuetzenhilfeZiele(gameState, meinTeamId, anruf.vonTeamId).some((z) => postenSchluessel(z) === postenSchluessel(p))) return "Dieser Spieltag ist vorbei oder schon versprochen.";
    if (geldAnruf && p.art === "vorkaufsrecht" && !gameState.rosters.some((r) => r.teamId === meinTeamId && r.playerId === p.playerId)) return "Diesen Spieler hast du nicht mehr.";
    if (p.art === "geld" && p.betrag > geldMax(gameState, meinTeamId) + 1e-9) return "Dafür reicht dein freies Geld nicht.";
    if (p.art === "bericht" && wissenProzent(gameState, meinTeamId, p.playerId) <= wissenProzent(gameState, anruf.vonTeamId, p.playerId)) return "Dein Bericht sagt ihnen nichts Neues mehr.";
  }
  for (const p of anruf.bekomme) {
    if (p.art === "bericht" && wissenProzent(gameState, anruf.vonTeamId, p.playerId) <= wissenProzent(gameState, meinTeamId, p.playerId)) return "Ihr Bericht sagt dir nichts Neues mehr.";
    if (p.art === "geld" && p.betrag > kiFreiesGeld(gameState, anruf.vonTeamId) + 1e-9) return "So viel haben sie nicht mehr übrig.";
    if (p.art === "kredit") {
      const r = rechneKredit(gameState, { geber: anruf.vonTeamId, nehmer: meinTeamId, betrag: p.betrag, laufzeit: p.laufzeit, zugaben: anruf.gebe, zugesagterZins: p.zins });
      if (!r.ok) return r.grund;
    }
    if (p.art === "schuetzenhilfe" && !schuetzenhilfeZiele(gameState, anruf.vonTeamId, meinTeamId).some((z) => postenSchluessel(z) === postenSchluessel(p))) return "Dieser Spieltag ist vorbei oder schon versprochen.";
    if (p.art === "stundung" && !stundungMoeglich(gameState, p.loanId, anruf.vonTeamId, meinTeamId)) return "Dieser Kredit braucht keine Stundung mehr.";
  }
  return null;
}

/** Antwort eines Menschen auf einen Anruf (KI) oder einen Vorschlag (Mensch). Nur „Ja“ und ein verweigerter Gefallen haben Folgen. */
export function antworteAufAnruf(gameState: GameState, meinTeamId: string, anrufId: string, ja: boolean): GespraechErgebnis {
  const handel = klubHandelVon(gameState);
  const anruf = handel.anrufe.find((a) => a.id === anrufId && a.anTeamId === meinTeamId);
  if (!anruf || anruf.status !== "offen" || geldAnrufVerfallen(gameState, anruf)) return { ok: false, grund: "Das Angebot liegt nicht mehr auf dem Tisch." };
  const mitStatus = (stand: GameState, status: KlubAnruf["status"]) => {
    const h = klubHandelVon(stand);
    return mitHandel(stand, { ...h, anrufe: h.anrufe.map((a) => (a.id === anrufId ? { ...a, status } : a)) });
  };
  const einloesen = anruf.bekomme.find((p) => p.art === "einloesen");
  const hindernis = anrufHindernis(gameState, meinTeamId, anruf);
  if (!ja) {
    // Ein Ja ginge gar nicht: der Anruf verfällt wie ein unbeantworteter, der Gefallen bleibt geschuldet, niemand ist verärgert.
    if (hindernis) return { ok: true, gameState: mitStatus(gameState, "verfallen"), antwort: null };
    let stand = mitStatus(gameState, "abgelehnt");
    if (einloesen?.art === "einloesen") {
      const h = klubHandelVon(stand);
      stand = mitHandel(stand, { ...h, gefallen: h.gefallen.map((g) => (g.id === einloesen.gefallenId ? { ...g, status: "verweigert" as const } : g)) });
      stand = bucheKlubTaten(stand, [{ id: `verweigert:${einloesen.gefallenId}`, tat: "gefallen_verweigert", werTeamId: anruf.vonTeamId, gegenTeamId: meinTeamId }]);
    }
    return { ok: true, gameState: stand, antwort: null };
  }
  if (hindernis) return { ok: false, grund: hindernis };
  if (!istKiTeam(gameState, anruf.vonTeamId)) {
    return { ok: true, gameState: mitStatus(schliesseAb(gameState, anruf.vonTeamId, meinTeamId, anruf.bekomme, anruf.gebe), "angenommen"), antwort: null };
  }
  // Der Klub, der eine Schuld einlöst: aus meiner Sicht liegt sie auf seiner Seite.
  return { ok: true, gameState: mitStatus(schliesseAb(gameState, meinTeamId, anruf.vonTeamId, anruf.gebe, anruf.bekomme), "angenommen"), antwort: null };
}
