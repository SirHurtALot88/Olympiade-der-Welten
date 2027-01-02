/**
 * „ICH GEHE NICHT EINFACH“ (Chris, 31.12., Teil "liste-aufstand"): der Brief S93 nach dem Setzen auf die Transferliste.
 * Wer und welche Freunde: `lib/morale/liste-aufstand.ts`. Hoechstens ein Aufstand je Klub und Halbserie, je Spieler einer je Saison.
 * Moral-Zahlen sind Vorschlaege und ungemessen.
 */
import { bandZwischen } from "@/lib/beziehungen/familie";
import { beziehungFuer, spielerBeziehungenVon } from "@/lib/beziehungen/spieler-beziehungen";
import type { GameState, Team } from "@/lib/data/olyDataTypes";
import { ereignisEintraege, halbserieVon } from "@/lib/ereignisse/buch";
import type { EreignisKontext, EreignisVorlage } from "@/lib/ereignisse/katalog";
import type { EreignisEintrag, EreignisFolge, EreignisOption } from "@/lib/ereignisse/typen";
import { listenStimmungAktiv, teamListenStand } from "@/lib/morale/listen-stimmung";
import { AUFSTAND_NR, aufstandAktiv, LISTE_AUFSTAND, wortfuehrerVon, type Wortfuehrer } from "@/lib/morale/liste-aufstand";
import { pruefeZusageAngebot, versprechenAngebotText } from "@/lib/morale/versprechen";
import { kiHaeltWort } from "@/lib/morale/versprechen-kern";
import { pronomen } from "@/lib/text/pronomen";

export const AUFSTAND_MORAL = { runter: 2, erklaeren: -1, erklaerenFreunde: -1, kapitaen: 1, aussitzen: -2, aussitzenFreunde: -3, warten: -3 } as const;

/** Gekraenkte Gelistete dieses Klubs, die sich wehren; Rebellen zuerst. */
function faelle(gameState: GameState, teamId: string, seasonId: string): Array<{ playerId: string; warum: string; wf: Wortfuehrer }> {
  const offen = (gameState.seasonState.listenStimmungen ?? []).filter((e) => e.teamId === teamId && e.seasonId === seasonId && e.weg == null && e.art === "gekraenkt");
  if (!offen.length) return [];
  const { gelistet } = teamListenStand(gameState, teamId);
  return offen
    .filter((e) => gelistet.has(e.playerId))
    .flatMap((e) => {
      const wf = wortfuehrerVon(gameState, teamId, e.playerId, e);
      return wf ? [{ playerId: e.playerId, warum: e.warum, wf }] : [];
    })
    .sort((a, b) => Number(b.wf.typ === "rebell") - Number(a.wf.typ === "rebell") || a.playerId.localeCompare(b.playerId));
}

const namen = (liste: string[]) => (liste.length > 1 ? `${liste.slice(0, -1).join(", ")} und ${liste.at(-1)}` : (liste[0] ?? ""));

function baue(ctx: EreignisKontext): ReturnType<EreignisVorlage["baue"]> {
  const { gameState, teamId, spieltag, seasonId, saveId } = ctx;
  if (!aufstandAktiv(gameState) || !listenStimmungAktiv(gameState)) return null;
  const kandidaten = faelle(gameState, teamId, seasonId);
  if (!kandidaten.length) return null;
  const laenge = gameState.season.matchdayIds?.length || 20;
  const eigene = ereignisEintraege(gameState).filter((e) => e.katalogNr === AUFSTAND_NR && e.teamId === teamId && e.seasonId === seasonId);
  if (eigene.some((e) => halbserieVon(e.spieltag, laenge) === ctx.halbserie)) return null;
  const fall = kandidaten.find((k) => !eigene.some((e) => e.spielerId === k.playerId));
  if (!fall) return null;
  const player = gameState.players.find((p) => p.id === fall.playerId)!;
  const { typ, freunde } = fall.wf;
  const rebell = typ === "rebell";
  const p = pronomen(player.gender);
  const kapitaen = (gameState.teamCaptains ?? []).find((c) => c.teamId === teamId && c.seasonId === gameState.season.id)?.playerId;
  // Schlichten kann nur ein Kapitaen, der selbst nicht zu seinen Freunden gehoert und nicht er selbst ist.
  const stand = spielerBeziehungenVon(gameState);
  const kapitaenName = kapitaen && kapitaen !== player.id && !(stand && beziehungFuer(stand, player.id, kapitaen) >= LISTE_AUFSTAND.freundAb) && !teamListenStand(gameState, teamId).gelistet.has(kapitaen) ? gameState.players.find((x) => x.id === kapitaen)?.name : undefined;
  const moral = (ids: string[], punkte: number, wer: string): EreignisFolge[] => (ids.length && punkte ? [{ art: "moral", spielerIds: ids, punkte, wer }] : []);
  const selbst = (punkte: number) => moral([player.id], punkte, player.name);
  const clique = (punkte: number) => moral(freunde.map((f) => f.id), punkte, namen(freunde.map((f) => f.name)));
  const runter: EreignisFolge = { art: "listeRunter", spielerId: player.id, wer: player.name };

  const optionen: EreignisOption[] = [
    { id: "runter", label: "Von der Liste nehmen", detail: `Du streichst ${p.ihn} von der Transferliste.`, folgen: [runter, ...selbst(AUFSTAND_MORAL.runter)] },
  ];
  const zusage = pruefeZusageAngebot(gameState, { teamId, playerId: player.id, art: "einsaetze", spieltag, ausBeschwerde: true });
  if (zusage.ok) {
    const text = versprechenAngebotText(zusage.plan);
    optionen.push({
      id: "versprechen",
      label: "Herunternehmen und versprechen",
      detail: text.satz,
      folgen: [runter, { art: "versprechen", spielerId: player.id, wer: player.name, versprechen: "einsaetze", satz: `Dein Wort: ${text.kurz}` }],
    });
  }
  optionen.push({
    id: "erklaeren",
    label: "Dabei bleiben und offen erklären",
    detail: `${p.Er} bleibt auf der Liste, und du sagst, warum.`,
    folgen: [...selbst(AUFSTAND_MORAL.erklaeren), ...(rebell ? clique(AUFSTAND_MORAL.erklaerenFreunde) : [])],
  });
  if (rebell) {
    if (kapitaenName && optionen.length < 4) {
      optionen.push({ id: "kapitaen", label: "Den Kapitän schlichten lassen", detail: `${kapitaenName} redet mit ${p.ihm} und ${freunde.some((x) => bandZwischen(player.id, x.id)) ? "den Vertrauten" : "den Freunden"}.`, folgen: selbst(AUFSTAND_MORAL.kapitaen) });
    }
    optionen.push({ id: "aussitzen", label: "Aussitzen", detail: "Du gibst keine Antwort.", folgen: [...selbst(AUFSTAND_MORAL.aussitzen), ...clique(AUFSTAND_MORAL.aussitzenFreunde)] });
  } else {
    optionen.push({ id: "warten", label: "Später reden", detail: "Du gibst keine Antwort.", folgen: selbst(AUFSTAND_MORAL.warten) });
  }

  const variante = [...`${saveId}|${seasonId}|${player.id}`].reduce((s, z) => (s + z.charCodeAt(0)) % 2, 0);
  const binde = fall.warum === "Kapitän" ? "Ich trage hier die Binde, und du stellst mich ins Schaufenster?" : "Du stellst mich einfach ins Schaufenster?";
  const zitat = rebell
    ? [`„${binde} Ich gehe nicht einfach. Frag mal in der Kabine, wer das gut findet.“`, `„${binde} So nicht. Ich bin nicht allein in dieser Kabine.“`][variante]!
    : [`„Ich habe die Liste gesehen. Ich will hier nicht weg. Können wir reden?“`, `„Ich dachte, ich gehöre hierher. Sag mir, was ich falsch gemacht habe.“`][variante]!;
  const dahinter = rebell && freunde.length ? [`${namen(freunde.map((f) => f.name))} ${freunde.length > 1 ? "stellen" : "stellt"} sich hinter ${p.ihn}.`] : [];

  return {
    spielerId: player.id,
    titel: rebell ? `${player.name} geht auf die Barrikaden` : `${player.name} will reden`,
    text: [zitat, ...dahinter],
    kacheln: [
      { label: "Stellung", wert: fall.warum },
      ...(freunde.length ? [{ label: `An ${p.ihm} hängen`, wert: freunde.map((f) => f.name).join(", ") }] : []),
    ],
    optionen,
    standardOptionId: rebell ? "aussitzen" : "warten",
  };
}

export const S93: EreignisVorlage = { nr: AUFSTAND_NR, ebene: "spieler", absender: "kabine", art: "brief", charakter: [], baue };

/**
 * Antwort der KI nach dem Sportchef: haelt er Wort, nimmt er einen Unverzichtbaren herunter, sonst schlichtet der Kapitaen oder er erklaert
 * sich; haelt er nicht Wort, sitzt er aus. Delegierte Menschen nehmen niemanden herunter.
 */
export function aufstandKiOption(gameState: GameState, eintrag: EreignisEintrag, team: Team, delegierterMensch: boolean): string | null {
  if (eintrag.katalogNr !== AUFSTAND_NR) return null;
  const gibt = new Set((eintrag.optionen ?? []).map((o) => o.id));
  if (delegierterMensch) return "erklaeren";
  if (!kiHaeltWort(gameState, team.teamId, eintrag.spielerId ?? "")) return gibt.has("aussitzen") ? "aussitzen" : "warten";
  const stellung = eintrag.kacheln?.find((k) => k.label === "Stellung")?.wert;
  if (stellung === "Kapitän" || stellung === "Leistungsträger") return "runter";
  return gibt.has("kapitaen") ? "kapitaen" : "erklaeren";
}
