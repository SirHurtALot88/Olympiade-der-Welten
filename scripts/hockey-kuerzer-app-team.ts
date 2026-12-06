/**
 * HOCKEY KUERZER, APP-ABNAHME (05.12., docs/design/hockey-kuerzer-01-12.md Abschnitt 9): auf der SPIELSTAND-KOPIE (nie auf dem Server) ein Team des
 * gebuchten Hockey-Spieltags dem lokalen Menschen geben, damit die Foundation-Seite mit `team=<id>` schreiben darf (sonst 403 beim Flow-Schritt
 * und weisse Seite). Die Buchung bleibt unberuehrt: die Arena spielt das gebuchte Spiel ab (gezeigt = gebucht).
 *
 *   OLY_APP_SQLITE_PATH=<kopie> HK_SAVE_ID=<saveId> npx tsx scripts/hockey-kuerzer-app-team.ts
 */
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { applyGameModeOwnership } from "@/lib/foundation/team-control-settings";

if (!process.env.OLY_APP_SQLITE_PATH || !process.env.HK_SAVE_ID) throw new Error("Nutzung: OLY_APP_SQLITE_PATH=<kopie> HK_SAVE_ID=<saveId> tsx scripts/hockey-kuerzer-app-team.ts");

const persistence = createPersistenceService();
persistence.bootstrapSingleplayerSave();
const saveId = process.env.HK_SAVE_ID;
const gs = persistence.getSaveById(saveId)!.gameState;
const matchdayId = gs.matchdayState.matchdayId;
const ergebnis = (gs.seasonState.matchdayResults ?? []).find((r) => r.matchdayId === matchdayId) as unknown as Record<string, unknown> | undefined;
const text = JSON.stringify(ergebnis ?? {});
// Ein Team, das an diesem Spieltag Hockey gespielt hat: aus den Ergebnis-Kennungen `..._<TEAM>__hockey__...`.
const treffer = [...text.matchAll(/__([A-Z]-[A-Z])__hockey__/g)].map((m) => m[1]);
// Ohne Treffer in den Ergebnis-Kennungen: HK_TEAM setzen (z. B. aus der Kopie: grep -a -o "<spieltag>__[A-Z]-[A-Z]__hockey__d1").
const teamId = process.env.HK_TEAM || treffer[0];
if (!teamId) throw new Error(`kein Hockey-Team an ${matchdayId} gefunden`);
persistence.saveSingleplayerState(saveId, applyGameModeOwnership(gs, { saveMode: "solo_1", chrisTeamIds: [teamId], frankyTeamIds: [] }));
console.log(`team=${teamId} (Hockey-Teams an ${matchdayId}: ${[...new Set(treffer)].join(", ")})`);
