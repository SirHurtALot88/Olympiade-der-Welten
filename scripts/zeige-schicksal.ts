/**
 * Schicksalstage an einem FRISCHEN Spiel pruefen (keine Saisonlaeufe): ist der Teil an, was steht in jedem Brief, was bucht jede Antwort.
 *   OLY_APP_SQLITE_PATH=/tmp/schicksal.sqlite npx tsx scripts/zeige-schicksal.ts texte.md
 *   ... --brief <art> [team]   legt Ereignis und Brief in den gespeicherten Spielstand (fuer Bildschirmfotos)
 */
import { writeFileSync } from "node:fs";

import { beantworteEreignis } from "@/lib/ereignisse/anwenden";
import { ereignisEintraege } from "@/lib/ereignisse/buch";
import { ziehEreignisse } from "@/lib/ereignisse/takt";
import { folgenMarkenVon } from "@/lib/ereignisse/texte";
import { markenVorDerWahl } from "@/lib/ereignisse/vor-der-wahl";
import { createSchnellstartSave } from "@/lib/game/new-game-setup-service";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { ereignisseAktivFuer } from "@/lib/resolve/ereignisse";
import { menschenTeilAktiv } from "@/lib/resolve/menschen-regel";
import { istDaemon, istGoettlich, istNachtwesen, SCHICKSAL_ARTEN, SCHICKSAL_NAME, schicksalEintraege, type SchicksalArt } from "@/lib/schicksal/schicksal-kern";
import { kaderVon } from "@/lib/schicksal/schicksal-briefe";
import { legeSchicksalAn } from "@/lib/schicksal/schicksal-takt";
import type { GameState, TeamControlSettings } from "@/lib/data/olyDataTypes";

const persistence = createPersistenceService();

/** FRISCHES SPIEL: ist der Teil an, und kommt ueber den normalen Takt wirklich ein Schicksalstag an? (Kader: je Klub 12 aus dem Pool.) */
function pruefeFrischesSpiel() {
  const frisch = createSchnellstartSave({ name: "Schicksalstage-Probe" }, persistence).gameState;
  const rosters = frisch.teams.flatMap((t, i) => frisch.players.slice(i * 12, i * 12 + 12).map((p) => ({ id: `probe-${p.id}`, teamId: t.teamId, playerId: p.id, contractLength: 2, salary: 1 })));
  const voll = { ...frisch, rosters } as unknown as GameState;
  console.log("frisches Spiel: Teil schicksal", menschenTeilAktiv(voll, "schicksal"), "| Ereignisse", ereignisseAktivFuer(voll));
  for (let n = 0; n < 200; n += 1) {
    let stand = voll;
    for (let tag = 2; tag <= 18; tag += 1) {
      stand = ziehEreignisse({ ...stand, matchdayState: { ...stand.matchdayState, matchdayId: stand.season.matchdayIds![tag - 1]! } }, { saveId: `probe-${n}`, spieltag: tag });
      const e = schicksalEintraege(stand)[0];
      if (!e) continue;
      const briefe = ereignisEintraege(stand).filter((x) => x.platz === "schicksal").length;
      console.log(`  ueber den normalen Takt (Kennung probe-${n}): ${e.art} vor Spieltag ${tag}, ${briefe} Briefe an ${stand.teams.length} Klubs`);
      return;
    }
  }
  console.log("  kein Schicksalstag in 200 Versuchen");
}

/** Texte und Bilder am aktuellen Spielstand (Kopie): echte Kader, nur die Stempel fuer die Probe dazu. */
const save = persistence.getActiveSave() ?? persistence.getSaveById(persistence.listSaves()[0]!.saveId)!;
const roh = save.gameState;
const stempel = { seasonId: roh.seasonState.seasonId, wechsel: [{ ab: null, format: "neu" as const }], ursprung: "neu" as const };
const gs: GameState = { ...roh, seasonState: { ...roh.seasonState, ereignisse: stempel, menschenRegel: { ...stempel, teile: ["schicksal"] } } };

const TAG = 5;
/** Ein Klub wird zum Menschen-Team und steht vor Spieltag 5, mit einem laufenden Bau. */
function vorbereitet(teamId: string): GameState {
  const settings = { ...gs.seasonState.teamControlSettings?.[teamId], teamId, controlMode: "manual", ownerId: "user_local" } as TeamControlSettings;
  return {
    ...gs,
    gamePhase: "season_active",
    matchdayState: { ...gs.matchdayState, matchdayId: gs.season.matchdayIds![TAG - 1]! },
    season: { ...gs.season, currentMatchday: TAG },
    teams: gs.teams.map((t) => (t.teamId === teamId ? { ...t, humanControlled: true } : t)),
    seasonState: {
      ...gs.seasonState,
      newGameFlow: undefined,
      ereignisBuch: { version: 1 as const, eintraege: [] },
      schicksal: null,
      teamControlSettings: { ...gs.seasonState.teamControlSettings, [teamId]: settings },
      gebaeudeBauten: { [teamId]: { training_center: { facilityId: "training_center", vonStufe: 0, zielStufe: 1, bauzeit: 4, startPos: 20, fertigPos: 27, kosten: 18, gestartetAm: "" } } },
    },
  };
}

const zahl = (teamId: string, f: typeof istDaemon) => kaderVon(gs, teamId).filter(f).length;
const beste = (f: typeof istDaemon) => [...gs.teams].sort((a, b) => zahl(b.teamId, f) - zahl(a.teamId, f))[0]!.teamId;
const ohne = gs.teams.find((t) => kaderVon(gs, t.teamId).length && !zahl(t.teamId, istDaemon) && !zahl(t.teamId, istGoettlich) && !zahl(t.teamId, istNachtwesen))?.teamId;
const nurNacht = gs.teams.find((t) => zahl(t.teamId, istNachtwesen) && !zahl(t.teamId, istGoettlich))?.teamId;

function zustellen(art: SchicksalArt, teamId: string) {
  const davor = vorbereitet(teamId);
  const stand = ziehEreignisse(legeSchicksalAn(davor, { saveId: save.saveId, spieltag: TAG, art }), { saveId: save.saveId, spieltag: TAG });
  return { stand, brief: ereignisEintraege(stand).find((x) => x.teamId === teamId && x.platz === "schicksal")! };
}

const [ziel, ...rest] = process.argv.slice(2);
if (ziel === "--brief") {
  const art = rest[0] as SchicksalArt;
  const teamId = rest[1] ?? "V-W";
  const { stand } = zustellen(art, teamId);
  persistence.saveSingleplayerState(save.saveId, stand);
  console.log(JSON.stringify({ saveId: save.saveId, teamId }));
} else {
  pruefeFrischesSpiel();
  const zeilen = ["# Schicksalstage: alle Texte", "", "Erzeugt an einer Kopie des Live-Spielstands (`scripts/zeige-schicksal.ts`). Der Brief liegt vor Spieltag 5.", ""];
  const faelle: Array<[SchicksalArt, string, string]> = [];
  for (const art of SCHICKSAL_ARTEN) {
    if (art === "finsternis") {
      faelle.push([art, "Klub mit Göttlichen", beste(istGoettlich)]);
      if (nurNacht) faelle.push([art, "Klub nur mit Nachtwesen", nurNacht]);
      if (ohne) faelle.push([art, "Klub ohne Betroffene", ohne]);
    } else if (art === "drokon") {
      faelle.push([art, "Klub mit Dämonen", beste(istDaemon)]);
      if (ohne) faelle.push([art, "Klub ohne Dämonen", ohne]);
    } else faelle.push([art, "Klub", beste(istGoettlich)]);
  }
  for (const [art, wer, teamId] of faelle) {
    const { stand, brief } = zustellen(art, teamId);
    const name = gs.teams.find((t) => t.teamId === teamId)!.name;
    zeilen.push(`## ${SCHICKSAL_NAME[art]}: ${wer} (${name})`, "", `**${brief.titel}**`, "", ...(brief.text ?? []).flatMap((t) => [t, ""]));
    for (const o of brief.optionen ?? []) {
      const antwort = beantworteEreignis(stand, { eintragId: brief.id, optionId: o.id, von: "mensch", saveId: save.saveId });
      const wirkung = ereignisEintraege(antwort.gameState).find((e) => e.id === brief.id)?.antwort?.wirkung ?? [];
      const vorher = markenVorDerWahl(o.folgen).map((m) => m.text).join("; ");
      zeilen.push(`- **${o.label}**${o.id === brief.standardOptionId ? " (gilt ohne Antwort)" : ""}: ${o.detail}${vorher ? ` [vor der Wahl sichtbar: ${vorher}]` : ""}`);
      zeilen.push(`  - danach: ${antwort.ok ? folgenMarkenVon(wirkung).map((m) => m.text).join("; ") : antwort.fehler}`);
    }
    zeilen.push("");
  }
  writeFileSync(ziel ?? "schicksal-texte.md", zeilen.join("\n"));
  const offeneKi = ereignisEintraege(zustellen("finsternis", beste(istGoettlich)).stand).filter((e) => e.platz === "schicksal" && !e.antwort);
  console.log("Briefe ohne Antwort (nur das Menschen-Team):", offeneKi.map((e) => e.teamId).join(", "));
}
