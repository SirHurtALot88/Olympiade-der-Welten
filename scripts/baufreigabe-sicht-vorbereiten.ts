/**
 * SICHTPRUEFUNG BAUFREIGABE (13.12., docs/design/vorstand-baufreigabe-bau-13-12.md): arbeitet auf einer KOPIE des Live-Abbilds (nie auf dem Server-Stand).
 *
 *   OLY_APP_SQLITE_PATH=<kopie> npx tsx scripts/baufreigabe-sicht-vorbereiten.ts <saveId>
 *
 * Setzt den Stempel `seasonState.vorstandBaufreigabe` und bucht den Kassensturz fuer den Termin „nach Spieltag 5“ ueber dieselbe Funktion wie der
 * Spieltagsabschluss (`bucheKassensturzNachSpieltag`), damit die Seite eine echte Baufreigabe zeigt. Gibt je menschlichem Team die Zahlen aus.
 */
import { bucheKassensturzNachSpieltag, kassensturzSpieltage } from "@/lib/finance/vorstand-baufreigabe-kassensturz";
import { berechneVorstandBudgetStand } from "@/lib/finance/vorstand-budgetfreigabe";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { baufreigabeWirktFuer, stempleVorstandBaufreigabe } from "@/lib/resolve/vorstand-baufreigabe";

const [saveId] = process.argv.slice(2);
if (!process.env.OLY_APP_SQLITE_PATH?.startsWith("/tmp/") || !saveId) throw new Error("Nutzung: OLY_APP_SQLITE_PATH=/tmp/<kopie> tsx scripts/baufreigabe-sicht-vorbereiten.ts <saveId>");

const persistence = createPersistenceService();
const save = persistence.getSaveById(saveId);
if (!save) throw new Error(`Spielstand ${saveId} fehlt`);
// NUR FUER DIE SICHT: der Stempel gilt hier ab Saisonbeginn, damit der vergangene Termin „nach Spieltag 5“ gebucht werden kann (im Spiel wird nie nachgeholt).
let gs = stempleVorstandBaufreigabe(save.gameState);
gs = { ...gs, seasonState: { ...gs.seasonState, vorstandBaufreigabe: { seasonId: gs.season.id, wechsel: [{ ab: null, format: "neu" }] } } };
const ids = gs.season.matchdayIds ?? [];
const termin = kassensturzSpieltage(ids.length)[0]!;
gs = bucheKassensturzNachSpieltag(gs, ids[termin - 1]!).gameState;
persistence.saveSingleplayerState(saveId, gs);
console.log(`Stempel wirkt=${baufreigabeWirktFuer(gs)} · Termin nach Spieltag ${termin} gebucht`);
for (const t of gs.teams.filter((x) => x.humanControlled)) {
  const st = berechneVorstandBudgetStand(gs, t.teamId);
  console.log(`${t.shortCode} (${t.teamId}) Kasse ${t.cash} · Topf frei ${st.investition.frei} · Baufreigabe ${JSON.stringify({ ...st.bau, termine: st.bau.termine.length })}`);
}
process.exit(0);
