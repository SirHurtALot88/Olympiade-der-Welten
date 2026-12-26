/**
 * KLEINE RECHNUNG zu „Moral und Form zaehlen mehr“ (Spur Menschen M10): was Form + Moral je Spieler und je Klub auf die Eignung
 * bringen, einmal ohne und einmal mit dem Teil "staerke", ueber dieselbe Funktion, die Anzeige und Arena lesen. Keine Spiele,
 * liest nur.
 *
 *   OLY_APP_SQLITE_PATH=/tmp/abbild.sqlite npx tsx scripts/rechne-moral-form-staerke.ts [saveId]     (immer auf einer KOPIE)
 */
import { calculateFormMoralSignal } from "@/lib/morale/form-moral-modifikator";
import { createPersistenceService } from "@/lib/persistence/persistence-service";

const zahl = (n: number) => `${n >= 0 ? "+" : ""}${n.toFixed(1).replace(".", ",")} %`;
const mittel = (w: number[]) => w.reduce((a, b) => a + b, 0) / Math.max(1, w.length);
const wert = (form: number, morale: number, staerke: boolean) => calculateFormMoralSignal({ form, morale, staerke }).modifierPct;

console.log("Beispiele (Form / Moral je Spieler): bisher -> neu");
for (const [name, form, moral] of [["ganzer Kader obenauf", 75, 85], ["gute Laune", 65, 75], ["normal", 52, 62], ["schlechte Laune", 35, 45], ["ganz am Boden", 25, 30]] as const) {
  console.log(`  ${name} (${form} / ${moral}): ${zahl(wert(form, moral, false))} -> ${zahl(wert(form, moral, true))}`);
}

const service = createPersistenceService();
const saveId = process.argv[2] ?? service.listSaves().find((s) => s.status === "active")?.saveId;
const gs = saveId ? service.getSaveById(saveId)?.gameState : null;
if (!gs) throw new Error("Kein Spielstand gefunden (OLY_APP_SQLITE_PATH auf eine Kopie richten).");

const form = new Map((gs.playerFormState ?? []).map((z) => [z.playerId, z.form]));
const moral = new Map((gs.playerMoraleState ?? []).map((z) => [z.playerId, z.morale]));
const spieler = new Map(gs.players.map((p) => [p.id, p]));
const kader = gs.rosters.filter((r) => form.has(r.playerId) || moral.has(r.playerId));
console.log(`\n${saveId}: ${kader.length} Kaderspieler, Form Mittel ${mittel(kader.map((r) => form.get(r.playerId) ?? 50)).toFixed(1)}, Moral Mittel ${mittel(kader.map((r) => moral.get(r.playerId) ?? 60)).toFixed(1)}`);

// Neue Spiele liegen in der Form etwa 4 Punkte hoeher (52 statt 48, seit der Form zum Selberlenken).
for (const formVersatz of [0, 4]) {
  for (const staerke of [false, true]) {
    const jeSpieler = kader.map((r) => ({
      teamId: r.teamId,
      p: wert(Math.max(0, Math.min(100, (form.get(r.playerId) ?? 50) + formVersatz)), moral.get(r.playerId) ?? (staerke ? 60 : 50), staerke),
    }));
    const werte = jeSpieler.map((z) => z.p).sort((a, b) => a - b);
    const q = (x: number) => werte[Math.round(x * (werte.length - 1))]!;
    const teams = [...new Set(jeSpieler.map((z) => z.teamId))].map((t) => mittel(jeSpieler.filter((z) => z.teamId === t).map((z) => z.p))).sort((a, b) => a - b);
    console.log(
      `Form ${formVersatz ? "+4 (neues Spiel)" : "wie im Stand"}, ${staerke ? "neu" : "bisher"}: Liga ${zahl(mittel(werte))}; Spieler 5 % ${zahl(q(0.05))}, 95 % ${zahl(q(0.95))}; ` +
        `Klubs (Kader-Schnitt) schlechtester ${zahl(teams[0]!)}, bester ${zahl(teams.at(-1)!)}, Abstand ${(teams.at(-1)! - teams[0]!).toFixed(1).replace(".", ",")} Punkte`,
    );
  }
}

// Eignung und Attribute enden bei 100: wie oft verpufft ein Plus dort?
const attribute = kader.flatMap((r) => Object.values(spieler.get(r.playerId)?.disciplineRatings ?? {}) as number[]);
for (const grenze of [97.3, 91]) {
  console.log(`Disziplin-Eignungen ueber ${String(grenze).replace(".", ",")}: ${attribute.filter((v) => v > grenze).length} von ${attribute.length}`);
}
