/**
 * DIE ASSISTENTIN ALS EINBLENDUNG (27.12.; Chris: „als Overlay auf den Seiten auftauchen und anbieten, was sie tun kann“). Rein.
 *
 * Sie bietet je Seite an, was dort passt, und weiß nur, was der Mensch selbst sehen kann: eigene Aufstellung, eigener Kader,
 * Anfragen an den eigenen Klub, ihr Wochen-Hinweis und „Nicht vergessen“ (`vorausschau.ts`). Nur Spiele mit Saisonkalender
 * (neue Spiele; Chris: „wenn sie im neuen ist passt“). Nichts am Verhandlungstisch.
 */
import { assistentFuer, offeneFaelle } from "@/lib/assistent/assistent-stand";
import { erinnerungen, grosserHinweis, quittung, sortierteAnfragen } from "@/lib/assistent/vorausschau";
import type { GameState } from "@/lib/data/olyDataTypes";
import type { EinsatzlisteLuecken } from "@/lib/foundation/einsatzliste-luecken-store";
import { minuskartenFristFuer } from "@/lib/lineups/minuskarten-frist";
import { getSeasonDisciplineScheduleEntry } from "@/lib/season/season-discipline-schedule";
import { getPlayerAvailabilityView } from "@/lib/fatigue/fatigue-injury-service";
import { UEBERLASTUNG_SCHWELLE } from "@/lib/training/spieltag-training";

export type EinblendungZiel = "lineup" | "inboxV2" | "marketV2" | "teams" | "trainingCompact" | "finances";

export type EinblendungKnopf =
  | { art: "so_machen"; hinweis: string; label: string }
  | { art: "ansicht"; ansicht: EinblendungZiel; label: string }
  | { art: "tisch"; angebotId: string; label: string }
  | { art: "doch_nicht"; hinweis: string; label: string }
  | { art: "luecken" | "andere_disziplin" | "karten"; label: string };

export type Anliegen = {
  /** Gleicher Schlüssel = dieselbe Sache; „Lass mal“ und die Neu-Zahl hängen daran. */
  schluessel: string;
  satz: string;
  grund?: string;
  playerId?: string;
  knopf?: EinblendungKnopf;
  /** Nur beim Wochen-Hinweis: „Lass mal“ merkt sich der Spielstand, sonst der Browser. */
  hinweisSchluessel?: string;
  /** Auf welchen Seiten sie es von sich aus anbietet. */
  seiten: readonly string[];
};

const SEITEN = {
  taktik: ["lineup", "lineupV2"],
  aufstellung: ["home", "homeV2", "lineup", "lineupV2", "trainingCompact", "trainingV2", "training"],
  anfragen: ["home", "homeV2", "inboxV2", "inbox", "marketV2", "market", "teams"],
  vertraege: ["home", "homeV2", "teams", "marketV2", "finances"],
  gebaeude: ["facilitiesOverviewV2", "trainingCompact", "finances"],
  sponsor: ["home", "homeV2", "finances", "prize"],
  kader: ["lineup", "lineupV2", "teams"],
} as const;

/** Seiten, auf denen sie nie erscheint: laufendes Spiel, Feier und Werkzeuge. */
export const OHNE_ASSISTENTIN: ReadonlySet<string> = new Set(["matchdayArena", "battleArena", "disciplineStage", "saisonFeier", "debug", "generator", "admin", "credits"]);

const namenListe = (namen: string[]) =>
  namen.length <= 2 ? namen.join(" und ") : `${namen.slice(0, 2).join(", ")} und ${namen.length - 2} weitere`;

/** Nur eigene Teams in Spielen mit Saisonkalender (wie die Karte auf der Startseite). */
export function einblendungGibtEs(gameState: GameState, teamId: string): boolean {
  return assistentFuer(gameState, teamId) != null;
}

/** Alles, was sie gerade anbieten kann, das Dringendste zuerst. */
export function anliegenFuer(gameState: GameState, teamId: string): Anliegen[] {
  const assistent = assistentFuer(gameState, teamId);
  if (!assistent) return [];
  const aus: Anliegen[] = [];
  const matchdayId = gameState.matchdayState?.matchdayId;
  const spieler = new Map(gameState.players.map((p) => [p.id, p]));
  const name = (id: string) => spieler.get(id)?.name ?? id;
  const kader = gameState.rosters.filter((r) => r.teamId === teamId);

  const hinweis = grosserHinweis(gameState, teamId);
  if (hinweis) {
    aus.push({
      schluessel: hinweis.schluessel,
      hinweisSchluessel: hinweis.schluessel,
      satz: hinweis.satz,
      grund: hinweis.grund,
      playerId: hinweis.playerId,
      knopf:
        hinweis.aktion?.art === "pausieren"
          ? { art: "so_machen", hinweis: hinweis.schluessel, label: "So machen" }
          : hinweis.aktion?.art === "markt"
            ? { art: "ansicht", ansicht: "marketV2", label: "Zum Transfermarkt" }
            : undefined,
      seiten: SEITEN.aufstellung,
    });
  } else {
    const erledigt = quittung(gameState, teamId);
    if (erledigt) {
      aus.push({
        schluessel: `erledigt:${matchdayId}:${erledigt.satz}`,
        satz: erledigt.satz,
        knopf: erledigt.zurueck ? { art: "doch_nicht", hinweis: erledigt.zurueck, label: "Doch nicht" } : undefined,
        seiten: SEITEN.taktik,
      });
    }
  }

  if (matchdayId) {
    const verfuegbar = (id: string) => getPlayerAvailabilityView(gameState, id, teamId, matchdayId);
    const liste = (gameState.seasonState.lineupDrafts ?? []).find(
      (d) => d.teamId === teamId && d.seasonId === gameState.season.id && d.matchdayId === matchdayId,
    );
    const aufgestellt = [...new Set((liste?.entries ?? []).map((e) => e.playerId))];
    const offen = !liste || liste.status === "draft" || liste.status === "submitted";
    const verletzt = offen ? aufgestellt.filter((id) => verfuegbar(id).isUnavailable) : [];
    if (verletzt.length > 0 && !hinweis?.schluessel.startsWith("verletzt:")) {
      aus.push({
        schluessel: `aufgestellt_verletzt:${matchdayId}:${verletzt.join(",")}`,
        satz: `${namenListe(verletzt.map(name))} ${verletzt.length === 1 ? "ist" : "sind"} verletzt und ${verletzt.length === 1 ? "steht" : "stehen"} noch in der Aufstellung.`,
        grund: "Verletzt heißt nicht einsetzbar.",
        playerId: verletzt[0],
        knopf: { art: "ansicht", ansicht: "lineup", label: "Zur Aufstellung" },
        seiten: SEITEN.aufstellung,
      });
    }
    if (offen) {
      const plan = getSeasonDisciplineScheduleEntry(gameState, matchdayId);
      const disziplinen = [plan?.discipline1, plan?.discipline2].filter((d) => d?.disciplineId);
      const frei = disziplinen.reduce((summe, d) => summe + (d!.playerCount ?? 0), 0) - (liste?.entries.length ?? 0);
      if (frei > 0) {
        const namen = disziplinen.map((d) => gameState.disciplines.find((x) => x.id === d!.disciplineId)?.name ?? d!.disciplineId);
        aus.push({
          schluessel: `plaetze:${matchdayId}:${frei}`,
          satz: `${frei === 1 ? "Ein Platz ist" : `${frei} Plätze sind`} noch offen in ${namen.join(" und ")}.`,
          knopf: { art: "ansicht", ansicht: "lineup", label: "Zur Aufstellung" },
          seiten: SEITEN.taktik,
        });
      }
    }
    const frist = minuskartenFristFuer(gameState, teamId);
    if (frist && frist.offen > 0) {
      const karten = frist.offen === 1 ? "Eine Minuskarte ist" : `${frist.offen} Minuskarten sind`;
      const wann =
        frist.heutePflicht > 0
          ? `Heute ${frist.heutePflicht === 1 ? "muss eine" : `müssen ${frist.heutePflicht}`} gelegt werden.`
          : frist.abSpieltag == null
            ? "Es passen nicht mehr alle unter."
            : `Pflicht ab Spieltag ${frist.abSpieltag}.`;
      aus.push({
        schluessel: `minus:${matchdayId}:${frist.offen}`,
        satz: `${karten} noch offen. ${wann}`,
        grund: frist.strafpunkte > 0 ? `Liegen lassen kostet ${frist.strafpunkte} Punkte.` : undefined,
        knopf: { art: "ansicht", ansicht: "lineup", label: "Zur Aufstellung" },
        seiten: SEITEN.taktik,
      });
    }
    if (!hinweis) {
      const platt = kader
        .map((r) => ({ id: r.playerId, lage: verfuegbar(r.playerId) }))
        .filter((e) => !e.lage.isUnavailable && (e.lage.fatigue ?? 0) >= UEBERLASTUNG_SCHWELLE)
        .sort((a, b) => (b.lage.fatigue ?? 0) - (a.lage.fatigue ?? 0));
      if (platt.length > 0) {
        aus.push({
          schluessel: `platt:${matchdayId}:${platt.map((e) => e.id).sort().join(",")}`,
          satz: `${namenListe(platt.map((e) => name(e.id)))} ${platt.length === 1 ? "ist" : "sind"} platt. Ich würde ${platt.length === 1 ? "eine Pause" : "Pausen"} geben.`,
          grund: `Höchste Erschöpfung: ${Math.round(platt[0]!.lage.fatigue ?? 0)}.`,
          playerId: platt[0]!.id,
          knopf: { art: "ansicht", ansicht: "lineup", label: "Zur Aufstellung" },
          seiten: SEITEN.aufstellung,
        });
      }
    }
  }

  const anfragen = sortierteAnfragen(gameState, teamId);
  const erste = anfragen.ernste[0];
  if (erste) {
    const preis = (n: number) => `${n.toLocaleString("de-DE", { maximumFractionDigits: 1 })} C`;
    aus.push({
      schluessel: `anfrage:${erste.angebotId}`,
      satz: `${erste.klub} will ${erste.name} haben und bietet ${preis(erste.betrag)}.`,
      grund: `Marktwert ${preis(erste.marktwert)}.${anfragen.gesamt > 1 ? ` Insgesamt ${anfragen.gesamt} Anfragen.` : ""}`,
      playerId: erste.playerId,
      // Auslandsangebote beantwortet man im Postfach, sie haben keinen Verhandlungstisch.
      knopf: erste.ausland ? { art: "ansicht", ansicht: "inboxV2", label: "Ansehen" } : { art: "tisch", angebotId: erste.angebotId, label: "Ansehen" },
      seiten: SEITEN.anfragen,
    });
  }

  const teuer = offeneFaelle(gameState, teamId, assistent.stand).filter((f) => f.art === "gebaeude");
  if (teuer.length > 0) {
    aus.push({
      schluessel: `reparatur:${teuer.map((f) => f.id).sort().join(",")}`,
      satz: `${teuer.length === 1 ? "Eine Reparatur ist" : `${teuer.length} Reparaturen sind`} mir zu groß. ${teuer.length === 1 ? "Die gehört" : "Die gehören"} dir.`,
      knopf: { art: "ansicht", ansicht: "trainingCompact", label: "Zu den Gebäuden" },
      seiten: SEITEN.gebaeude,
    });
  }
  // Zusagen, Sponsorziel, auslaufende Verträge und Klauseln.
  for (const e of erinnerungen(gameState, teamId)) {
    aus.push({
      schluessel: e.schluessel === "vertraege" ? `vertraege:${gameState.season.id}:${e.text}` : e.schluessel,
      satz: e.text,
      playerId: e.playerId,
      knopf:
        e.schluessel === "sponsor"
          ? { art: "ansicht", ansicht: "finances", label: "Zu den Finanzen" }
          : e.schluessel === "vertraege" || e.schluessel.startsWith("klausel:")
            ? { art: "ansicht", ansicht: "teams", label: "Zum Kader" }
            : { art: "ansicht", ansicht: "lineup", label: "Zur Aufstellung" },
      seiten: e.schluessel === "sponsor" ? SEITEN.sponsor : e.schluessel === "vertraege" ? SEITEN.vertraege : SEITEN.kader,
    });
  }
  return aus;
}

/**
 * Auf der Taktik-Seite zählt, was dort gerade steht (auch Ungespeichertes), und sie bietet die Knöpfe der Seite an:
 * „Lücken füllen“ (nur die gewählte Disziplin), zur anderen Disziplin, zu den Formkarten.
 */
export function mitEinsatzliste(anliegen: readonly Anliegen[], stand: EinsatzlisteLuecken | null, matchdayId: string | undefined): Anliegen[] {
  if (!stand) return [...anliegen];
  const aus = anliegen.map((a): Anliegen => (a.schluessel.startsWith("minus:") ? { ...a, knopf: { art: "karten", label: "Karten zeigen" } } : a));
  const stelle = aus.findIndex((a) => a.schluessel.startsWith("plaetze:"));
  const ohne = aus.filter((a) => !a.schluessel.startsWith("plaetze:"));
  const hier = stand.aktiv.frei > 0;
  const ziel = hier ? stand.aktiv : stand.andere;
  if (!stand.bedienbar || ziel.frei === 0) return ohne;
  const satz = `In ${ziel.name} ${ziel.frei === 1 ? "ist noch ein Platz" : `sind noch ${ziel.frei} Plätze`} offen.`;
  ohne.splice(stelle < 0 ? 0 : stelle, 0, {
    schluessel: `plaetze:${matchdayId}:${ziel.name}:${ziel.frei}`,
    satz: hier ? `${satz} Soll ich ${ziel.frei === 1 ? "ihn" : "sie"} füllen?` : satz,
    knopf: hier ? { art: "luecken", label: "Ja, füllen" } : { art: "andere_disziplin", label: `Zu ${ziel.name}` },
    seiten: SEITEN.taktik,
  });
  return ohne;
}

/* ------------------------------------------------------------------ Gemerktes im Browser, je Spielstand und Team */

export type EinblendungMerker = { zu: boolean; gesehen: string[]; abgetan: string[] };
export const EINBLENDUNG_LEER: EinblendungMerker = { zu: false, gesehen: [], abgetan: [] };
/** Mehr alte Schlüssel braucht niemand. */
const MERKER_LAENGE = 80;

export function leseEinblendungMerker(text: string | null): EinblendungMerker {
  try {
    const roh = JSON.parse(text ?? "") as Partial<EinblendungMerker>;
    const liste = (w: unknown) => (Array.isArray(w) ? w.filter((s): s is string => typeof s === "string") : []);
    return { zu: roh.zu === true, gesehen: liste(roh.gesehen), abgetan: liste(roh.abgetan) };
  } catch {
    return EINBLENDUNG_LEER;
  }
}

export function ergaenze(liste: readonly string[], neu: readonly string[]): string[] {
  const dazu = neu.filter((s) => !liste.includes(s));
  return dazu.length === 0 ? [...liste] : [...liste, ...dazu].slice(-MERKER_LAENGE);
}
