/**
 * TEXTE DER LEBENDIGEN DERBYS (28.12.): Name des Wanderpokals, Grund eines Derbys und Stand des Pokals in ganzen Saetzen.
 * Konkret: Klubs, Ergebnis, Spieltag und Spieler kommen aus dem Spielstand. Je Anlass drei Fassungen, je Paarung fest
 * gewaehlt (gezeigt bleibt gleich). Ohne Vorfall und ohne feste Rivalitaet gibt es keinen Satz.
 */
import type { DerbyGrund, GameState } from "@/lib/data/olyDataTypes";
import { derbyPaar, derbyPokal } from "@/lib/rivalries/derby";
import { POKAL_FEST, POKAL_VORRAT } from "@/lib/rivalries/pokal-namen";
import { getTeamRelationship } from "@/lib/rivalries/team-rivalries";
import { heimatVon, sindNachbarn } from "@/lib/welt/klub-heimat";
import { klartext, klubSatz, satz, streu } from "@/lib/zeitung/sprache";
import type { Text } from "@/lib/zeitung/typen";

const klubName = (gameState: GameState, teamId: string) => gameState.teams.find((t) => t.teamId === teamId)?.name ?? teamId;
export const derbyKlub = (gameState: GameState, teamId: string) => klubSatz(teamId, klubName(gameState, teamId));

const GEBIET: Record<string, string> = {
  greifenhorst: "herzland", kolosseum: "herzland", unterstadt: "herzland", kornmark: "herzland", olympus: "herzland", lichtfurt: "herzland", morgolor: "herzland", himmelswache: "herzland",
  marines: "grenzstaedte", neonkern: "grenzstaedte", nachtburg: "grenzstaedte", grenzstaedte: "grenzstaedte", sincity: "grenzstaedte", stonewall: "grenzstaedte", widerstand: "grenzstaedte",
  staubstahl: "totenmark", letztacker: "totenmark", mortishall: "totenmark", dornhag: "totenmark",
  dorfninja: "osten", shaolin: "osten", schwertschule: "osten",
  valkurin: "grueneringe", hain: "grueneringe", amazonen: "grueneringe", wildtooth: "grueneringe",
  hornfurt: "steppe", orklager: "steppe",
  drokon: "daemonenreich", schwefelreich: "daemonenreich", ashkara: "daemonenreich",
};

/**
 * Der Name fuer diese Paarung: fest, sonst der erste freie aus dem Vorrat des Gebiets (Reihenfolge aus der Paarung), sonst aus
 * den anderen Gebieten. `vergeben` sind die Namen der Pokale, die es schon gibt.
 */
export function pokalName(gameState: GameState, teamA: string, teamB: string, vergeben: ReadonlySet<string> = new Set()): string {
  const paar = derbyPaar(teamA, teamB);
  const fest = POKAL_FEST[paar];
  if (fest && !vergeben.has(fest)) return fest;
  const [a, b] = paar.split("|") as [string, string];
  const ort = heimatVon(a);
  const gebiet = (ort && GEBIET[ort.id]) || "weitwelt";
  const listen = [POKAL_VORRAT[gebiet]!, ...Object.entries(POKAL_VORRAT).filter(([g]) => g !== gebiet).map(([, l]) => l)];
  for (const liste of listen) {
    const start = streu(paar) % liste.length;
    for (let i = 0; i < liste.length; i += 1) {
      const name = liste[(start + i) % liste.length]!;
      if (!vergeben.has(name)) return name;
    }
  }
  return `Der Pokal von ${klubName(gameState, a)} und ${klubName(gameState, b)}`;
}

/** „Der Blutige Kochlöffel“ im Satz: nom (klein), Nom, akk, dat und das Fuerwort im Akkusativ. */
export function pokalWort(name: string) {
  const [artikel, ...rest] = name.split(" ") as [string, ...string[]];
  const f = artikel === "Die";
  const n = artikel === "Das";
  // Eigenschaftswort vor dem Hauptwort („Der Eiserne Handschuh“ → „den Eisernen Handschuh“).
  const gebeugt = rest.length === 2 && rest[0]!.endsWith("e") ? `${rest[0]}n ${rest[1]}` : rest.join(" ");
  const grund = rest.join(" ");
  const nom = `${artikel.toLowerCase()} ${grund}`;
  return {
    Nom: name,
    nom,
    akk: f || n ? nom : `den ${gebeugt}`,
    dat: `${f ? "der" : "dem"} ${gebeugt}`,
    ihn: f ? "sie" : n ? "es" : "ihn",
  };
}

const waehle = <T>(schluessel: string, fassungen: T[]): T => fassungen[streu(schluessel) % fassungen.length]!;

function tagWort(gameState: GameState, grund: DerbyGrund): { am: string; Am: string } {
  const saison = grund.seasonId === gameState.season.id ? "" : ` der Saison ${/(\d+)$/.exec(grund.seasonId)?.[1] ?? "?"}`;
  const am = grund.spieltag ? `am ${grund.spieltag}. Spieltag${saison}` : "im direkten Duell";
  return { am, Am: am.charAt(0).toUpperCase() + am.slice(1) };
}

/** Warum diese beiden ein Derby oder Rivalen sind, in ganzen Saetzen; `null`, wenn es nichts zu erzaehlen gibt. */
export function derbyGrundText(gameState: GameState, teamA: string, teamB: string): Text | null {
  const paar = derbyPaar(teamA, teamB);
  const grund = gameState.seasonState.derbyLage?.paare[paar]?.grund;
  const [a, b] = paar.split("|") as [string, string];
  if (!grund) {
    const abneigung = Math.min(getTeamRelationship(a, b)?.value ?? 0, getTeamRelationship(b, a)?.value ?? 0);
    if (abneigung > -2) return null;
    const A = derbyKlub(gameState, a);
    const B = derbyKlub(gameState, b);
    return waehle(`${paar}:alt`, [
      satz`Zwischen ${A.dat} und ${B.dat} herrschte schon vor dem ersten Anpfiff dicke Luft.`,
      satz`${A.Nom} und ${B.nom} konnten sich noch nie ausstehen.`,
      satz`Diese Feindschaft ist älter als jede Tabelle, und weder ${A.nom} noch ${B.nom} wollen sie beenden.`,
    ]);
  }
  const V = derbyKlub(gameState, grund.vonTeamId);
  const G = derbyKlub(gameState, grund.gegenTeamId);
  const nachbarn = sindNachbarn(a, b);
  const { am, Am } = tagWort(gameState, grund);
  const schluessel = `${paar}:${grund.art}:${grund.seasonId}:${grund.spieltag ?? grund.playerId ?? ""}`;
  if (grund.art === "wortbruch") {
    return waehle(schluessel, [
      satz`${V.Nom} ${V.v("hat", "haben")} ${G.dat} etwas versprochen und nicht gehalten.`,
      satz`${G.Nom} ${G.v("glaubt", "glauben")} ${V.dat} kein Wort mehr, seit eine Zusage nichts wert war.`,
      satz`Ein gebrochenes Versprechen steht zwischen ${V.dat} und ${G.dat}, und gebrochen ${V.v("hat", "haben")} es ${V.nom}.`,
    ]);
  }
  if (grund.art === "weggeschnappt") {
    const spieler = gameState.players.find((p) => p.id === grund.playerId)?.name ?? "denselben Spieler";
    return waehle(schluessel, [
      satz`Seit ${V.nom} ${G.dat} ${spieler} vor der Nase weggeschnappt ${V.v("hat", "haben")}, ist Schluss mit Höflichkeiten.`,
      satz`Beide wollten ${spieler}, den Zuschlag ${V.v("bekam", "bekamen")} ${V.nom}, und ${G.bei} ist das nicht vergessen.`,
      satz`Im Rennen um ${spieler} ${G.v("zog", "zogen")} ${G.nom} gegen ${V.akk} den Kürzeren, und das wurmt bis heute.`,
    ]);
  }
  const [p1, p2] = grund.punkte ?? [0, 0];
  const stand = `${p1}:${p2}`;
  if (p1 === p2) {
    return waehle(schluessel, [
      satz`Keiner gab nach, als ${V.nom} und ${G.nom} sich ${am} ${stand} trennten.`,
      satz`Seit dem ${stand} ${am} haben ${V.nom} und ${G.nom} eine Rechnung offen.`,
      nachbarn
        ? satz`Unter Nachbarn wiegt ein ${stand} schwer, und das vom ${grund.spieltag ? `${grund.spieltag}. Spieltag` : "direkten Duell"} ist zwischen ${V.dat} und ${G.dat} noch nicht verdaut.`
        : satz`Das ${stand} ${am} hat weder ${V.dat} noch ${G.dat} gereicht.`,
    ]);
  }
  const ort = heimatVon(a);
  return waehle(schluessel, [
    satz`Seit dem ${stand} ${am} reden ${V.nom} und ${G.nom} nicht mehr miteinander.`,
    satz`${Am} ${V.v("hat", "haben")} ${V.nom} ${G.akk} mit ${stand} niedergerungen, und ${G.bei} brennt das noch immer.`,
    nachbarn && ort && ort.id === heimatVon(b)?.id
      ? satz`In ${ort.name} ist das ${stand} zwischen ${V.dat} und ${G.dat} noch immer Stadtgespräch.`
      : satz`Ein ${stand} ${am} genügte, und zwischen ${V.dat} und ${G.dat} ist Feuer unterm Dach.`,
  ]);
}

export function derbyGrundSatz(gameState: GameState, teamA: string, teamB: string): string | null {
  const text = derbyGrundText(gameState, teamA, teamB);
  return text ? klartext(text) : null;
}

/** Was mit dem Pokal dieser Paarung los ist; `null` ohne Pokal. */
export function pokalStandSatz(gameState: GameState, teamA: string, teamB: string): string | null {
  const pokal = derbyPokal(gameState, teamA, teamB);
  if (!pokal) return null;
  const P = pokalWort(pokal.name);
  const schluessel = `${derbyPaar(teamA, teamB)}:pokal:${pokal.halterTeamId ?? ""}`;
  if (!pokal.halterTeamId) {
    return waehle(schluessel, [
      `${P.Nom} wartet noch auf den ersten Sieger.`,
      `Noch hat keiner ${P.akk} gewonnen.`,
      `Um ${P.akk} wird noch gerungen, erst der erste Sieg vergibt ${P.ihn}.`,
    ]);
  }
  const H = derbyKlub(gameState, pokal.halterTeamId);
  return klartext(
    waehle(schluessel, [
      satz`${P.Nom} steht zurzeit ${H.bei}.`,
      satz`${H.Nom} ${H.v("hütet", "hüten")} ${P.akk} bis zum nächsten Duell.`,
      satz`Wer ${P.akk} will, muss ${P.ihn} ${H.dat} erst abnehmen.`,
    ]),
  );
}
