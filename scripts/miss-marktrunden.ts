/**
 * MESSUNG MARKTRUNDEN (`docs/regeln/ki-marktrunden.md`): EIN Sommerfenster ohne Spiele auf einer KOPIE eines Spielstands.
 * Vorbereitung: Markt-Stempel wie bei einem neuen Spiel, Restspieltage nur buchen, Saison abrechnen, Klub-Pläne neu. Dann die Schritte
 * abend, abschiede, auftakt, runde1..3. Gedruckt: Versuche und Geschäfte KI zu KI, Summe, Gründe des Scheiterns, kleinster Kader, Laufzeit.
 *
 *   OLY_APP_SQLITE_PATH=/tmp/meins.sqlite npx tsx scripts/miss-marktrunden.ts
 */
import { ladeServerSchalter, uebernimmServerSchalter } from "./server-schalter";
uebernimmServerSchalter(process.env, ladeServerSchalter());

import { alsPreseason, bereiteSommerVor } from "./miss-markt-vorbereitung";
import { kiMarktRunde, type KiMarktSchritt } from "@/lib/ai/ki-markt-runde";
import { istKiTeam } from "@/lib/ai/ki-merkliste";
import type { AngebotVorgangRecord } from "@/lib/data/olyDataTypes";

const SCHRITTE: KiMarktSchritt[] = ["abend", "abschiede", "auftakt", "runde1", "runde2", "runde3"];
/** Stand des Kalenders, während die KI den Schritt rechnet: Marktrunde 1 bis 3, `null` = nach dem Deadline Day. */
const KALENDER_STAND: Partial<Record<KiMarktSchritt, number | null>> = { auftakt: 1, runde1: 2, runde2: 3, runde3: null };
const r1 = (w: number) => Math.round(w * 10) / 10;

async function main() {
  const { persistence, saveId } = await bereiteSommerVor();
  const start = persistence.getSaveById(saveId)!.gameState;
  const alle = new Map<string, AngebotVorgangRecord>();
  const neuIn = new Map<string, KiMarktSchritt>();
  const vorhanden = new Set((start.seasonState.angebote ?? []).map((a) => a.id));
  const kiKi = (a: AngebotVorgangRecord) => istKiTeam(start, a.kaeuferTeamId) && istKiTeam(start, a.verkaeuferTeamId);
  const gesamt = { geschaefte: 0, summe: 0 };
  const auslandVorher = new Set((start.seasonState.auslandsAngebotListe ?? []).map((a) => a.id));
  const unsere = new Set(start.teams.map((t) => t.teamId));

  for (const schritt of SCHRITTE) {
    // Die Marktwoche liegt im echten Spiel schon in der neuen Saison (Spieltag 1 offen): dann bieten alle Klubs, nicht nur die, die am Saisonende kaufen.
    // Wie im Spiel: der Schritt läuft, nachdem die Woche bzw. Runde davor abgehakt ist.
    if (schritt in KALENDER_STAND) {
      const save = persistence.getSaveById(saveId)!;
      persistence.saveSingleplayerState(saveId, alsPreseason(save.gameState, KALENDER_STAND[schritt]!), { status: save.status });
    }
    const t0 = Date.now();
    const wechsel = kiMarktRunde({ saveId, persistence, schritt });
    const dauer = (Date.now() - t0) / 1000;
    const stand = persistence.getSaveById(saveId)!.gameState;
    let neu = 0;
    let anMensch = 0;
    for (const a of stand.seasonState.angebote ?? []) {
      if (vorhanden.has(a.id)) continue;
      if (!alle.has(a.id)) {
        neuIn.set(a.id, schritt);
        if (kiKi(a)) neu += 1;
        else anMensch += 1;
      }
      alle.set(a.id, a);
    }
    const ki = wechsel.filter((w) => istKiTeam(start, w.vonTeamId) && istKiTeam(start, w.zuTeamId));
    gesamt.geschaefte += ki.length;
    gesamt.summe += ki.reduce((s, w) => s + w.betrag, 0);
    const aus = (stand.seasonState.auslandsAngebotListe ?? []).filter((a) => !auslandVorher.has(a.id));
    for (const a of aus) auslandVorher.add(a.id);
    const ausAnMensch = aus.filter((a) => !istKiTeam(start, a.teamId)).length;
    console.log(`${schritt.padEnd(9)} neue Angebote KI→KI ${neu}, an Menschen ${anMensch} · Geschäfte KI→KI ${ki.length} (${r1(ki.reduce((s, w) => s + w.betrag, 0))} C) · Ausland bietet ${aus.length} (an Menschen ${ausAnMensch}) · ${dauer.toFixed(1)} s`);
  }

  const ende = persistence.getSaveById(saveId)!.gameState;
  const versuche = [...alle.values()].filter(kiKi);
  const gruende = new Map<string, number>();
  for (const a of versuche) {
    const schluessel = `${a.status}${a.grund ? ` (${a.grund})` : ""}`;
    gruende.set(schluessel, (gruende.get(schluessel) ?? 0) + 1);
  }
  const kader = ende.teams.map((t) => ({ id: t.teamId, n: ende.rosters.filter((r) => r.teamId === t.teamId).length, kasse: t.cash }));
  const kleinster = [...kader].sort((a, b) => a.n - b.n)[0]!;
  const tiefste = [...kader].sort((a, b) => a.kasse - b.kasse)[0]!;
  const kaeufer = new Set(versuche.filter((a) => a.status === "ausgefuehrt").map((a) => a.kaeuferTeamId));
  const altDurch = (ende.seasonState.angebote ?? []).filter((a) => vorhanden.has(a.id) && kiKi(a) && a.status === "ausgefuehrt" && start.seasonState.angebote?.find((b) => b.id === a.id)?.status !== "ausgefuehrt").length;
  console.log(`\nAus Angeboten, die schon vor dem Fenster lagen, zusätzlich durchgegangen: ${altDurch}`);
  console.log(`Versuche KI→KI: ${versuche.length} · Geschäfte: ${gesamt.geschaefte} (${kaeufer.size} Käufer) · Summe ${r1(gesamt.summe)} C`);
  console.log(`Ausgang: ${[...gruende].sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${n}`).join(" · ")}`);
  const startListe = new Set((start.seasonState.auslandsAngebotListe ?? []).map((a) => a.id));
  const hin = (ende.seasonState.auslandsAngebotListe ?? []).filter((a) => !startListe.has(a.id));
  const verkauft = hin.filter((a) => a.status === "vollzogen");
  const zurueck = (ende.seasonState.angebote ?? []).filter((a) => !vorhanden.has(a.id) && a.status === "ausgefuehrt" && !unsere.has(a.verkaeuferTeamId));
  const summe = (w: number[]) => r1(w.reduce((s, x) => s + x, 0));
  const jeTeam = new Map<string, number>();
  for (const a of verkauft) jeTeam.set(a.teamId, (jeTeam.get(a.teamId) ?? 0) + 1);
  console.log(`Liga → Ausland: ${hin.length} Angebote, ${verkauft.length} Wechsel, ${summe(verkauft.map((a) => a.betrag))} C (höchstens ${Math.max(0, ...jeTeam.values())} je Klub)`);
  console.log(`Ausland → Liga: ${zurueck.length} Wechsel, ${summe(zurueck.map((a) => a.preis ?? a.betrag))} C`);
  console.log(`Unsere Kader zusammen: ${start.rosters.length} → ${ende.rosters.length} · Kassen ${summe(start.teams.map((t) => t.cash))} → ${summe(ende.teams.map((t) => t.cash))} C`);
  console.log(`Kleinster Kader: ${kleinster.n} (${kleinster.id}) · tiefste Kasse ${r1(tiefste.kasse)} (${tiefste.id}) · Klubs im Minus: ${kader.filter((k) => k.kasse < 0).length}`);
}

void main();
