/**
 * „HAST DU KURZ ZEIT?“ (28.12., Lebendige Welt Schritt 5, Teil "gespraech-zwei"): die Beschwerde unter vier Augen als Brief S91.
 * Vergleich und Stufen: `lib/morale/beschwerde-vergleich.ts`. Antworten werden wie jeder Brief gebucht (`anwenden.ts`), Versprechen ueber
 * dieselbe Pruefung wie aus der Ansprache. Hoechstens ein offenes Gespraech je Klub, derselbe Grund einmal je Halbserie.
 */
import type { GameState, Team } from "@/lib/data/olyDataTypes";
import { ereignisEintraege, halbserieVon, istOffen } from "@/lib/ereignisse/buch";
import { beschwerdeTexte, type BeschwerdeLetzte } from "@/lib/ereignisse/beschwerde-texte";
import { moralVon } from "@/lib/ereignisse/helfer";
import type { EreignisKontext, EreignisVorlage } from "@/lib/ereignisse/katalog";
import type { EreignisEintrag, EreignisFolge, EreignisOption, VersprechenArt } from "@/lib/ereignisse/typen";
import { pruefeVerlaengerungGegenVorstandFreigabe } from "@/lib/finance/vorstand-budgetfreigabe";
import { spielerTischAktiv } from "@/lib/contracts/spieler-tisch-stand";
import { inGeschlecht } from "@/lib/contracts/spieler-tisch-texte";
import { pruefeGehaltsFund } from "@/lib/morale/beschwerde-gehalt";
import { beschwerdenIm, charakterVon, gespraechZweiAktiv, type Beschwerde } from "@/lib/morale/beschwerde-vergleich";
import { pruefeZusageAngebot, versprechenAngebotText } from "@/lib/morale/versprechen";
import { kiHaeltWort } from "@/lib/morale/versprechen-kern";
import { pronomen } from "@/lib/text/pronomen";
import { gedaechtnisVon } from "@/lib/text/textbausteine";

export const BESCHWERDE_NR = "S91";

/** Moral der Antworten (0..100), Vorschlaege und ungemessen. */
export const BESCHWERDE_MORAL = { gehalt: 5, gehaltSoeldner: 8, gebaeudeSoeldner: -3, nein: -6, neinStark: -8, lassen: -3 } as const;

const c = (x: number) => `${x.toLocaleString("de-DE", { maximumFractionDigits: 2 })} C`;

/** Gehalt auf den Wunsch (`beschwerde-gehalt.ts`). Nur mit Geld in der Kasse und Freigabe des Vorstands; `null` sonst. */
export function gehaltsAngebot(gameState: GameState, teamId: string, alt: number, neu: number): number | null {
  const mehr = neu - alt;
  if (!(mehr > 0) || (gameState.teams.find((t) => t.teamId === teamId)?.cash ?? 0) < mehr) return null;
  return pruefeVerlaengerungGegenVorstandFreigabe(gameState, teamId, { altesGehalt: alt, neuesGehalt: neu, laufzeit: 1 }).ok ? neu : null;
}

/** Wie das letzte Gespraech mit diesem Spieler ausging (`null` = es gab keins). */
function letzteAntwort(eigene: EreignisEintrag[], playerId: string): BeschwerdeLetzte | null {
  const e = eigene.filter((x) => x.spielerId === playerId && x.antwort).at(-1);
  if (!e?.antwort) return null;
  if (e.zusage?.status === "gebrochen") return "gebrochen";
  const id = e.antwort.optionId;
  return id === "gehalt" || id === "nein" || id === "lassen" ? id : "versprechen";
}

const VERSPRECHEN_JE_GRUND: Record<Beschwerde["grund"], VersprechenArt[]> = {
  einsaetze: ["einsaetze", "rolle", "gebaeude"],
  gehalt: ["vertrag", "gebaeude"],
};

function baue(ctx: EreignisKontext): ReturnType<EreignisVorlage["baue"]> {
  const { gameState, teamId, spieltag, seasonId } = ctx;
  if (!gespraechZweiAktiv(gameState)) return null;
  const laenge = gameState.season.matchdayIds?.length || 20;
  const eigene = ereignisEintraege(gameState).filter((e) => e.katalogNr === BESCHWERDE_NR && e.teamId === teamId && e.seasonId === seasonId && e.art !== "bericht");
  if (eigene.some(istOffen)) return null;
  const halb = new Set(eigene.filter((e) => halbserieVon(e.spieltag, laenge) === ctx.halbserie).map((e) => e.beschwerde?.grund));
  if (halb.size >= 2) return null;
  // Wer sein Gehalt in dieser Saison bekommen oder ausgehandelt hat, fragt nicht wieder danach (der Wunsch gilt als erfuellt).
  const bezahlt = new Set(eigene.filter((e) => e.antwort?.optionId === "gehalt").map((e) => e.spielerId));
  let b: Beschwerde | null = null;
  for (const f of beschwerdenIm(gameState, teamId, spieltag - 1)) {
    if (f.stufe !== "gespraech" || halb.has(f.grund) || (f.grund === "gehalt" && bezahlt.has(f.playerId))) continue;
    b = pruefeGehaltsFund(gameState, ctx.saveId, teamId, f);
    if (b) break;
  }
  if (!b) return null;
  const player = gameState.players.find((p) => p.id === b.playerId)!;
  const vergleich = gameState.players.find((p) => p.id === b.vergleichId)!;
  const charakter = charakterVon(player);
  const moral = (punkte: number): EreignisFolge[] => (punkte ? [{ art: "moral", spielerIds: [player.id], punkte, wer: player.name }] : []);
  const optionen: EreignisOption[] = [];

  const team = gameState.teams.find((t) => t.teamId === teamId);
  const modus = gameState.seasonState.teamControlSettings?.[teamId]?.controlMode ?? (team?.humanControlled ? "manual" : "ai");
  const kiKlub = modus !== "manual";
  const ziel = Math.round((b.wunsch ?? b.vergleichGehalt) * 100) / 100;

  // Antworten, die ein KI-Klub nie waehlt, werden fuer ihn gar nicht erst gerechnet: die Vorstandspruefung dahinter kostet
  // je Brief rund 0,1 s Spieltagsdauer.
  if (b.grund === "gehalt" && team && !(kiKlub && !kiZahlt(gameState, team, player.id, ziel - b.gehalt))) {
    const neu = gehaltsAngebot(gameState, teamId, b.gehalt, ziel);
    if (neu != null) {
      // Ein Mensch verhandelt am Tisch (`spieler-tisch-gehalt.ts`), ein KI-Klub zahlt die Forderung oder laesst es.
      const amTisch = !kiKlub && spielerTischAktiv(gameState);
      optionen.push({
        id: "gehalt",
        label: amTisch ? "Gehalt verhandeln" : "Gehalt anpassen",
        detail: amTisch
          ? inGeschlecht(`Er will ${c(neu)} je Saison. Ihr setzt euch an den Tisch.`, pronomen(gameState.players.find((p) => p.id === b.playerId)).key)
          : `Du gehst auf ${c(neu)} je Saison. Der Vertrag läuft weiter wie bisher.`,
        folgen: [
          { art: "gehalt", spielerId: player.id, wer: player.name, alt: b.gehalt, neu, satz: `Gehalt ${c(b.gehalt)} auf ${c(neu)}` },
          ...moral(charakter.soeldner ? BESCHWERDE_MORAL.gehaltSoeldner : BESCHWERDE_MORAL.gehalt),
        ],
      });
    }
  }
  // Versprechen gibt ein KI-Klub nur, wenn sein Sportchef Wort haelt. Ein Gebaeude nur bei laufendem Bau: seine Bauplanung kennt
  // keine Zusagen.
  const ohneVersprechen = kiKlub && !kiHaeltWort(gameState, teamId, player.id);
  const ohneGebaeude = kiKlub && !gameState.seasonState.gebaeudeBauten?.[teamId]?.training_center;
  for (const art of VERSPRECHEN_JE_GRUND[b.grund]) {
    if (ohneVersprechen || optionen.length >= 3) break;
    if (art === "gebaeude" && ohneGebaeude) continue;
    const pruefung = pruefeZusageAngebot(gameState, { teamId, playerId: player.id, art, spieltag, ausBeschwerde: true });
    if (!pruefung.ok) continue;
    const text = versprechenAngebotText(pruefung.plan);
    optionen.push({
      id: art,
      label: `Versprechen: ${text.titel}`,
      detail: text.satz,
      folgen: [
        { art: "versprechen", spielerId: player.id, wer: player.name, versprechen: art, satz: `Dein Wort: ${text.kurz}` },
        ...(art === "gebaeude" && charakter.soeldner ? moral(BESCHWERDE_MORAL.gebaeudeSoeldner) : []),
      ],
    });
  }
  optionen.push(
    { id: "nein", label: "Nein sagen", detail: "Du erklärst das Thema für beendet.", folgen: moral(b.stark ? BESCHWERDE_MORAL.neinStark : BESCHWERDE_MORAL.nein) },
    { id: "lassen", label: "Später klären", detail: "Du gibst keine Antwort.", folgen: moral(BESCHWERDE_MORAL.lassen) },
  );

  const fruehere = ereignisEintraege(gameState).filter((e) => e.katalogNr === BESCHWERDE_NR && e.teamId === teamId && e.art !== "bericht");
  const texte = beschwerdeTexte(
    {
      saat: `${ctx.saveId}|${seasonId}|${spieltag}|${player.id}`,
      player,
      vergleich,
      grund: b.grund,
      stark: b.stark,
      moral: moralVon(gameState, player.id),
      letzte: letzteAntwort(fruehere, player.id),
      rang: b.rang,
      vergleichRang: b.vergleichRang,
      einsaetze: b.einsaetze,
      vergleichEinsaetze: b.vergleichEinsaetze,
      gehalt: b.gehalt,
      vergleichGehalt: b.vergleichGehalt,
    },
    gedaechtnisVon(gameState, teamId),
  );
  const amTisch = !kiKlub && spielerTischAktiv(gameState) && optionen.some((o) => o.id === "gehalt");
  const mitText = optionen.map((o) => {
    const antwort = o.id as "gehalt" | "einsaetze" | "rolle" | "gebaeude" | "vertrag" | "nein" | "lassen";
    const tisch = amTisch && antwort === "gehalt";
    const reaktion = texte.reaktion(tisch ? "einig" : antwort === "gehalt" || antwort === "nein" || antwort === "lassen" ? antwort : "versprechen");
    const geplatzt = amTisch && antwort === "nein" ? texte.reaktion("geplatzt") : undefined;
    return { ...o, satz: texte.satz(tisch ? "tisch" : antwort), ...(reaktion ? { reaktion } : {}), ...(geplatzt ? { reaktionGeplatzt: geplatzt } : {}) };
  });

  return {
    spielerId: player.id,
    titel: texte.titel ?? `${player.name} will reden`,
    text: texte.absaetze,
    textIds: texte.ids,
    kacheln: [
      { label: "Platz im Kader", wert: `${b.rang} und ${b.vergleichRang}` },
      { label: "Einsätze", wert: `${b.einsaetze} und ${b.vergleichEinsaetze}` },
      { label: "Gehalt", wert: `${c(b.gehalt)} und ${c(b.vergleichGehalt)}` },
    ],
    optionen: mitText,
    standardOptionId: "lassen",
    beschwerde: { grund: b.grund, vergleichId: b.vergleichId, stark: b.stark },
  };
}

export const S91: EreignisVorlage = { nr: BESCHWERDE_NR, ebene: "spieler", absender: "kabine", art: "brief", charakter: [], baue };

/** Ein KI-Klub passt das Gehalt an, wenn sein Sportchef Wort haelt und die Kasse das Fuenffache der Erhoehung hergibt. */
function kiZahlt(gameState: GameState, team: Team, playerId: string, mehr: number): boolean {
  return kiHaeltWort(gameState, team.teamId, playerId) && (team.cash ?? 0) >= 5 * mehr;
}

/**
 * Antwort der KI: ein reicher Klub passt das Gehalt an (jeder zweite), sonst verspricht er etwas, wenn sein Sportchef Wort haelt.
 * Haelt er nicht Wort, sagt er ehrlich Nein. Delegierte Menschen geben weder Geld noch ein Versprechen.
 */
export function beschwerdeKiOption(gameState: GameState, eintrag: EreignisEintrag, team: Team, delegierterMensch: boolean): string | null {
  if (eintrag.katalogNr !== BESCHWERDE_NR) return null;
  if (delegierterMensch) return "lassen";
  const gibt = eintrag.optionen ?? [];
  const playerId = eintrag.spielerId ?? "";
  const haelt = kiHaeltWort(gameState, team.teamId, playerId);
  const gehalt = gibt.find((o) => o.id === "gehalt")?.folgen.find((f) => f.art === "gehalt");
  if (gehalt?.art === "gehalt" && kiZahlt(gameState, team, playerId, gehalt.neu - gehalt.alt)) return "gehalt";
  // Ein Gebaeude verspricht die KI nur, wenn der Bau schon laeuft: ihre Bauplanung kennt keine Zusagen.
  const laeuft = Boolean(gameState.seasonState.gebaeudeBauten?.[team.teamId]?.training_center);
  const versprechen = gibt.find((o) => o.id !== "gehalt" && o.folgen.some((f) => f.art === "versprechen") && (o.id !== "gebaeude" || laeuft));
  if (versprechen && haelt) return versprechen.id;
  return haelt ? "lassen" : "nein";
}
