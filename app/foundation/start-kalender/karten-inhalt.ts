/**
 * Was auf den drei Karten steht (P8). Die Auswahl trifft `lib/foundation/drei-karten.ts`; Antworten kommen aus denselben Funktionen
 * wie im Postfach (`baueAktionen`, Ereignis-Buch), damit eine Karte nie etwas anderes bucht als der Brief dahinter.
 * Vor der Wahl steht nichts, was Plus oder Minus verrät (`lib/ereignisse/vor-der-wahl.ts`).
 */
import { baueAktionen } from "@/app/foundation/inbox-v2/PostfachModern";
import type { GameInboxItem, GameState } from "@/lib/data/olyDataTypes";
import type { AntwortArt } from "@/lib/foundation/inbox-antwort";
import { getPlayerPortraitMediaModel, getTeamLogoModel } from "@/lib/data/mediaAssets";
import { truheBildPfad } from "@/lib/ausruestung/ausruestung-anzeige";
import { leseTeam } from "@/lib/ausruestung/ausruestung-lager";
import { istBezahlbar, wirkungFuer } from "@/lib/ereignisse/anwenden";
import { ereignisEintraege } from "@/lib/ereignisse/buch";
import { gemischteOptionen, markenVorDerWahl, textVorDerWahl } from "@/lib/ereignisse/vor-der-wahl";
import type { Karte, KartenBereich } from "@/lib/foundation/drei-karten";
import { abschlussAktiv } from "@/lib/market/abschluss-bestaetigung";
import { derbyGegnerAm, derbyAnsage } from "@/lib/rivalries/derby";
import { AUSLANDS_ANGEBOT_QUELLE } from "@/lib/schatten/auslands-lesen";
import { vereinsName } from "@/lib/market/ausland-direktkauf";
import { pronomen } from "@/lib/text/pronomen";

export type KartenAktion =
  | { id: string; label: string; hinweis?: string; gesperrt?: boolean; art: "antwort"; item: GameInboxItem; antwort: AntwortArt }
  | { id: string; label: string; hinweis?: string; gesperrt?: boolean; art: "ereignis"; eintragId: string; optionId: string }
  | { id: string; label: string; hinweis?: string; gesperrt?: boolean; art: "postfach"; item: GameInboxItem }
  /** Verhandlungstisch zu diesem Angebot; gebucht wird erst dort. */
  | { id: string; label: string; hinweis?: string; gesperrt?: boolean; art: "tisch"; angebotId: string }
  | { id: string; label: string; hinweis?: string; gesperrt?: boolean; art: "truhe" }
  | { id: string; label: string; hinweis?: string; gesperrt?: boolean; art: "aufheben" };

export type KartenBild = { art: "spieler" | "team" | "truhe" | "zeichen"; src: string | null; kuerzel: string; /** Spieler- bzw. Team-Kennung für den Link aufs Profil. */ id?: string };

export type KartenInhalt = {
  karte: Karte;
  kategorie: string;
  titel: string;
  satz: string;
  /** Kurze rote Zeile unter dem Satz (z. B. Kaderwarnung bei einem Verkauf); `warnungLang` steht beim Darüberfahren. */
  warnung?: string | null;
  warnungLang?: string | null;
  bild: KartenBild;
  /** Karte mit zwei Spielern (Chris, 02.01.): beide Porträts einander gegenüber, mit Namen. */
  paar?: { bild: KartenBild; name: string }[] | null;
  /** Steht auch als roter Brief im Postfach. */
  rot?: boolean;
  aktionen: KartenAktion[];
};

export const KATEGORIE: Record<KartenBereich, string> = { markt: "Markt", mannschaft: "Mannschaft", verein: "Verein und Welt" };

function spielerBild(gameState: GameState, playerId: string | null): KartenBild | null {
  const player = playerId ? gameState.players.find((p) => p.id === playerId) : null;
  if (!player) return null;
  const bild = getPlayerPortraitMediaModel(player);
  return { art: "spieler", src: bild.src, kuerzel: bild.initials, id: player.id };
}

function teamBild(gameState: GameState, teamId: string | null | undefined): KartenBild | null {
  const team = teamId ? gameState.teams.find((t) => t.teamId === teamId) : null;
  if (!team) return null;
  const bild = getTeamLogoModel(team);
  return { art: "team", src: bild.src, kuerzel: bild.initials, id: team.teamId };
}

const zeichen = (kuerzel: string): KartenBild => ({ art: "zeichen", src: null, kuerzel });

/** Annehmen eines Verkaufs zeigt im Postfach erst die Folgen (Stempel `abschlussBestaetigung`); die Karte springt dorthin. */
const brauchtBestaetigung = (gameState: GameState, item: GameInboxItem, art: AntwortArt) =>
  (art === "angebot-annehmen" && abschlussAktiv(gameState)) || (art === "auslands-annehmen" && item.source === AUSLANDS_ANGEBOT_QUELLE);

/** Ein offenes Kaufangebot für einen eigenen Spieler in kurzen Worten; der ganze Brief steht im Postfach. */
function kaufAngebot(gameState: GameState, teamId: string, item: GameInboxItem): { titel: string; satz: string; warnung: string | null } | null {
  const p = item.targetParams;
  if (p.rolle !== "verkaeufer" || p.angebotStatus !== "offen" || p.vermittler) return null;
  const angebot = gameState.seasonState.angebote?.find((a) => a.id === p.angebotId && a.verkaeuferTeamId === teamId);
  const spieler = angebot ? gameState.players.find((s) => s.id === angebot.playerId) : null;
  const betrag = Number(p.betrag);
  const marktwert = Number(p.marktwert);
  if (!angebot || !spieler || !Number.isFinite(betrag) || !Number.isFinite(marktwert)) return null;
  const zahl = (n: number) => n.toFixed(1).replace(".", ",");
  return {
    titel: `${zahl(betrag)} C für ${spieler.name}`,
    satz: `${vereinsName(gameState, angebot.kaeuferTeamId)} will ${pronomen(spieler).ihn} haben. Marktwert ${zahl(marktwert)} C. Alles Weitere steht im Postfach.`,
    warnung: typeof p.kaderWarnung === "string" && p.kaderWarnung ? p.kaderWarnung : null,
  };
}

/** Jede Angebotskarte trägt dieselben Worte. Was der Knopf im Postfach ausführlich sagt, steht beim Darüberfahren. */
const ANGEBOTS_WORT: Partial<Record<string, string>> = {
  "angebot-annehmen": "Annehmen",
  "auslands-annehmen": "Annehmen",
  "angebot-gegen-annehmen": "Annehmen",
  tisch: "Verhandeln",
  "angebot-gegenfordern": "Verhandeln",
  "angebot-ablehnen": "Absagen",
  "auslands-ablehnen": "Absagen",
  "auslands-fordern": "Mehr fordern",
  "angebot-gegen-ablehnen": "Absagen",
  "kredit-ablehnen": "Absagen",
};

function knopfWort<T extends { art: string; label: string; detail?: string; hover?: string }>(a: T): T {
  const wort = ANGEBOTS_WORT[a.art];
  return wort && wort !== a.label ? { ...a, label: wort, hover: `${a.label}. ${a.hover ?? a.detail ?? ""}`.trim() } : a;
}

const ersterSatz = (text: string) => /^.*?[.!?](?=\s|$)/.exec(text)?.[0] ?? text;

export function baueKartenInhalt(input: {
  gameState: GameState;
  teamId: string;
  karte: Karte;
  items: readonly GameInboxItem[];
  /** Bilder, die eine frühere Karte schon zeigt: kein Spieler erscheint zweimal mit demselben Bild. */
  belegt?: ReadonlySet<string>;
}): KartenInhalt | null {
  const { gameState, teamId, karte } = input;
  const frei = (bild: KartenBild | null) => (bild && !(bild.src && input.belegt?.has(bild.src)) ? bild : null);
  const kategorie = KATEGORIE[karte.bereich];

  if (karte.art === "truhe") {
    const stand = leseTeam(gameState, teamId);
    const offen = stand.offeneKiste;
    const anzahl = Object.values(stand.gutscheine).reduce((s, n) => s + n, 0);
    return {
      karte,
      kategorie,
      titel: offen ? "Deine Truhe wartet" : "Eine Truhe für dich",
      satz: offen ? "Sie ist offen, du musst nur noch wählen." : anzahl === 1 ? "Eine geschenkte Truhe liegt bereit." : `${anzahl} geschenkte Truhen liegen bereit.`,
      bild: { art: "truhe", src: truheBildPfad("gold"), kuerzel: "T" },
      aktionen: [
        { id: "truhe", label: offen ? "Zur Truhe" : "Truhe öffnen", art: "truhe" },
        { id: "aufheben", label: "Für später aufheben", art: "aufheben" },
      ],
    };
  }

  if (karte.art === "derby") {
    const matchdayId = karte.schluessel.slice("derby:".length);
    const gegnerId = derbyGegnerAm(gameState, teamId, matchdayId);
    const gegner = gegnerId ? gameState.teams.find((t) => t.teamId === gegnerId) : null;
    if (!gegner) return null;
    return {
      karte,
      kategorie,
      titel: `Nächste Woche: Derby gegen ${gegner.name}`,
      satz: derbyAnsage(gameState, teamId, gegnerId, matchdayId),
      bild: teamBild(gameState, gegnerId) ?? zeichen("D"),
      aktionen: [{ id: "aufheben", label: "Verstanden", art: "aufheben" }],
    };
  }

  const items = karte.itemIds.map((id) => input.items.find((item) => item.itemId === id)).filter((item): item is GameInboxItem => Boolean(item));
  const item = items[0];
  if (!item) return null;

  if (karte.art === "brief") {
    const eintrag = ereignisEintraege(gameState).find((e) => e.id === item.targetParams.eintragId);
    if (!eintrag) return null;
    // Eine Rollenwahl hat bis zu sechs Antworten: die gehoert ins Postfach, nicht auf vier Knoepfe einer Karte.
    const rollenWahl = eintrag.katalogNr === "S90";
    // GESPRAECH_ZWEI: fuenf Antworten sind moeglich, auch die gehoeren ins Postfach.
    const insPostfach = rollenWahl || eintrag.katalogNr === "S91";
    const optionen = insPostfach ? [] : gemischteOptionen(eintrag.id, eintrag.optionen ?? []);
    const beide = eintrag.spielerId && eintrag.partnerId ? [eintrag.spielerId, eintrag.partnerId] : [];
    const paar = beide.flatMap((id) => {
      const bild = spielerBild(gameState, id);
      const name = gameState.players.find((p) => p.id === id)?.name;
      return bild && name ? [{ bild, name }] : [];
    });
    return {
      karte,
      kategorie,
      titel: eintrag.titel,
      satz: textVorDerWahl((eintrag.text ?? []).join(" ")),
      paar: paar.length === 2 ? paar : null,
      bild: frei(spielerBild(gameState, karte.playerId)) ?? frei(teamBild(gameState, teamId)) ?? zeichen(karte.bereich === "mannschaft" ? "K" : "V"),
      aktionen: insPostfach ? [{ id: "ansehen", label: rollenWahl ? "Rolle wählen" : "Antworten", art: "postfach" as const, item }] : optionen.slice(0, 4).map((option) => {
        const marken = markenVorDerWahl(wirkungFuer(gameState, eintrag, option)).map((m) => m.text);
        const bezahlbar = istBezahlbar(gameState, teamId, option);
        return {
          id: option.id,
          label: option.label,
          hinweis: [textVorDerWahl(option.detail), ...marken, bezahlbar ? "" : "Dafür reicht das Geld nicht."].filter(Boolean).join(" · "),
          gesperrt: !bezahlbar,
          art: "ereignis" as const,
          eintragId: eintrag.id,
          optionId: option.id,
        };
      }),
    };
  }

  // Ein Bündel (mehrere Trainingswünsche) wird im Postfach beantwortet, nicht in einem Klick.
  const aktionen: KartenAktion[] =
    items.length > 1
      ? []
      : baueAktionen({ item }, gameState)
          .filter((a) => a.art !== "profil" && a.art !== "oeffne" && a.art !== "training-leicht")
          .slice(0, 3)
          .map((a) => knopfWort(a))
          .map((a) =>
            a.art === "tisch"
              ? { id: a.id, label: a.label, hinweis: a.hover ?? a.detail, art: "tisch" as const, angebotId: String(item.targetParams.angebotId) }
              : a.art === "angebot-gegenfordern" || brauchtBestaetigung(gameState, item, a.art as AntwortArt)
              ? { id: a.id, label: a.label, hinweis: a.hover ?? a.detail, art: "postfach" as const, item }
              : { id: a.id, label: a.label, hinweis: a.hover ?? a.detail, art: "antwort" as const, item, antwort: a.art as AntwortArt },
          );
  if (aktionen.length === 0) aktionen.push({ id: "ansehen", label: "Ansehen", art: "postfach", item });
  const vorgang = gameState.seasonState.angebote?.find((angebot) => angebot.id === item.targetParams.angebotId);
  const bild =
    frei(spielerBild(gameState, karte.playerId)) ??
    frei(teamBild(gameState, vorgang?.kaeuferTeamId === teamId ? vorgang.verkaeuferTeamId : vorgang?.kaeuferTeamId)) ??
    frei(teamBild(gameState, teamId)) ??
    zeichen(karte.bereich === "markt" ? "M" : karte.bereich === "mannschaft" ? "K" : "V");
  const kurz = items.length === 1 ? kaufAngebot(gameState, teamId, item) : null;
  return {
    karte,
    kategorie,
    titel: kurz?.titel ?? (items.length > 1 ? `${items.length} Trainingswünsche` : item.title),
    satz: kurz?.satz ?? (items.length > 1 ? "Mehrere Spieler wollen anders trainieren." : item.description),
    warnung: kurz?.warnung ? ersterSatz(kurz.warnung) : null,
    warnungLang: kurz?.warnung ?? null,
    bild,
    aktionen,
  };
}
