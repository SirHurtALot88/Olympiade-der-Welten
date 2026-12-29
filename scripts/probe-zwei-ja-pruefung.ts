/**
 * PROBE ZWEI JA, Prüfpunkte (28.12.): Topstars zu kleinen Klubs nach Alter, KI-Verlängerungen trotz Nein, Wort des Managers.
 * Schreibt nichts. Nutzung: OLY_APP_SQLITE_PATH=<kopie> npx tsx scripts/probe-zwei-ja-pruefung.ts
 */
import { loadEnvConfig } from "@next/env";

loadEnvConfig(process.cwd());

import { alterVonSpieler } from "@/lib/alter/lebenslauf";
import { computeSeasonEndContractTick } from "@/lib/contracts/contract-renewal-service";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { pruefeZweiJa, spielerFaktenAus, wortDesKlubs } from "@/lib/wechsel/zwei-ja-spielstand";

const save = createPersistenceService().getActiveSave();
if (!save) process.exit(2);
const gs = save.gameState;

// 1) Topstars (oberstes Zehntel) zu Klubs im unteren Ansehens-Drittel.
const jung = { n: 0, ja: 0 };
const alt = { n: 0, ja: 0 };
const voll = { n: 0, ja: 0 };
for (const r of gs.rosters) {
  for (const t of gs.teams) {
    if (t.teamId === r.teamId) continue;
    const a = { playerId: r.playerId, teamId: t.teamId, gehaltNeu: (r.salary ?? 1) * 1.15, gehaltMarkt: r.salary ?? 1, abloese: 5, laufzeit: 3 };
    const f = spielerFaktenAus(gs, a);
    if (!f || (f.niveau ?? 0) < 0.9 || (f.ansehenNeu ?? 1) > 0.3) continue;
    const z = f.heimatklub && f.karriereende ? voll : (alterVonSpieler(gs, r.playerId) ?? 0) >= 32 ? alt : jung;
    z.n++;
    if (pruefeZweiJa(gs, a)?.spielerJa) z.ja++;
  }
}
console.log(`1) Topstar zu kleinem Klub: unter 32 Ja ${jung.ja}/${jung.n}, ab 32 ohne Heimatklub Ja ${alt.ja}/${alt.n}, Heimkehr zum Karriereende Ja ${voll.ja}/${voll.n}`);

// 2) Saisonende: alle Verträge laufen aus. Wie viele verlängert die KI, obwohl er Nein sagt?
const ausl = { ...gs, rosters: gs.rosters.map((r) => ({ ...r, contractLength: 1 })) };
const tick = computeSeasonEndContractTick({ ...save, gameState: ausl });
const zeilen = new Map(tick.preview.rows.map((z) => [`${z.teamId}|${z.playerId}`, z] as const));
let verl = 0;
let trotzNein = 0;
let proben = 0;
for (const r of tick.gameState.rosters) {
  const z = zeilen.get(`${r.teamId}|${r.playerId}`);
  if (!z || z.controlMode !== "ai") continue;
  verl++;
  const g = z.renewalSalaryPreview ?? r.salary ?? 1;
  const p = pruefeZweiJa(ausl, { playerId: r.playerId, teamId: r.teamId, gehaltNeu: g, gehaltMarkt: g, laufzeit: z.recommendedLength, verlaengerung: true });
  if (z.spielerSagtNein ?? (p && !p.spielerJa)) trotzNein++;
  if (p && !p.spielerJa && !z.spielerSagtNein) proben++;
}
const kader = gs.teams.map((t) => tick.gameState.rosters.filter((r) => r.teamId === t.teamId).length);
console.log(`2) KI-Verlängerungen ${verl}, davon trotz Spieler-Nein ${trotzNein} (nachgestellte Probe mit anderem Marktgehalt: ${proben}); Kader nach Vertragsende ${Math.min(...kader)} bis ${Math.max(...kader)}`);

// 3) Wort des Managers: Klubs im Minus und klare Nein bei Wechseln.
const worte = gs.teams.map((t) => wortDesKlubs(gs, t.teamId) ?? 0);
let n = 0;
let klarNein = 0;
gs.rosters.forEach((r, i) => {
  for (const k of [1, 7, 23]) {
    const ziel = gs.teams[(i + k) % gs.teams.length]!;
    if (ziel.teamId === r.teamId) continue;
    const p = pruefeZweiJa(gs, { playerId: r.playerId, teamId: ziel.teamId, gehaltNeu: (r.salary ?? 1) * 1.15, gehaltMarkt: r.salary ?? 1, abloese: 5, laufzeit: 3 });
    if (!p) continue;
    n++;
    if (p.spieler.antwort === "nein") klarNein++;
  }
});
console.log(`3) Klubs mit Wort im Minus ${worte.filter((w) => w < 0).length}/${worte.length}, auf Tiefstwert ${worte.filter((w) => w === Math.min(0, ...worte)).length} (${Math.min(0, ...worte)}), klare Nein bei Wechseln ${klarNein}/${n}`);
