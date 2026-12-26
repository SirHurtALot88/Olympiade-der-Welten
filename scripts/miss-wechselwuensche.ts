/**
 * MESSHILFE ZU DEN WECHSELWUENSCHEN (Spur Menschen M9b): wie viele sind offen, seit wann, bei wem, und welche Moral-Gruende
 * unterscheiden die Wechselwilligen vom Rest. Liest nur, speichert nichts.
 *
 *   OLY_APP_SQLITE_PATH=/tmp/stand.sqlite npx tsx scripts/miss-wechselwuensche.ts [saveId]     (immer auf einer KOPIE)
 */
import type { PlayerMoraleState } from "@/lib/data/olyDataTypes";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { wunschSchwelle } from "@/lib/season/menschen/moral-verhalten";

const service = createPersistenceService();
const saveId = process.argv[2] ?? service.listSaves().find((s) => s.status === "active")?.saveId;
const gs = saveId ? service.getSaveById(saveId)?.gameState : null;
if (!gs) throw new Error("Kein Spielstand gefunden (OLY_APP_SQLITE_PATH auf eine Kopie richten).");

const r1 = (x: number) => Math.round(x * 10) / 10;
const mittel = (a: number[]) => (a.length ? r1(a.reduce((x, y) => x + y, 0) / a.length) : 0);
const spieler = new Map(gs.players.map((p) => [p.id, p]));
const moral = new Map((gs.playerMoraleState ?? []).map((z) => [z.playerId, z]));
const kader = gs.rosters.flatMap((r) => {
  const z = moral.get(r.playerId);
  const p = spieler.get(r.playerId);
  return z && p && z.teamId === r.teamId ? [{ teamId: r.teamId, z, p }] : [];
});
const imKader = new Set(gs.rosters.map((r) => `${r.teamId}|${r.playerId}`));
const offen = (gs.seasonState.wechselWuensche ?? []).filter((w) => w.seit && imKader.has(`${w.teamId}|${w.playerId}`));
const offenIds = new Set(offen.map((w) => w.playerId));
const gebucht = (gs.seasonState.matchdayResults ?? []).filter((m) => m.seasonId === gs.season.id).length;

console.log(`Spieltage gebucht: ${gebucht} | Kaderspieler: ${kader.length} | offene Wechselwuensche: ${offen.length} (${r1((offen.length / Math.max(1, new Set(kader.map((k) => k.teamId)).size)))} je Klub)`);
const seit: Record<string, number> = {};
for (const w of offen) seit[w.seit!.split(":")[1]!] = (seit[w.seit!.split(":")[1]!] ?? 0) + 1;
console.log("offen seit:", JSON.stringify(seit));
const jeKlub: Record<string, number> = {};
for (const w of offen) jeKlub[w.teamId] = (jeKlub[w.teamId] ?? 0) + 1;
console.log("je Klub:", JSON.stringify(Object.entries(jeKlub).sort((a, b) => b[1] - a[1]).slice(0, 10)), "Klubs mit Wunsch:", Object.keys(jeKlub).length);

const alle = kader.map((k) => k.z.morale).sort((a, b) => a - b);
const bei = (p: number) => alle[Math.floor((alle.length - 1) * p)];
console.log(`Moral Mittel ${mittel(alle)} | 5 % ${bei(0.05)}, 10 % ${bei(0.1)}, 25 % ${bei(0.25)}, Mitte ${bei(0.5)}, 75 % ${bei(0.75)}`);
console.log(`unter eigener Schwelle: ${kader.filter((k) => k.z.morale < wunschSchwelle(k.p)).length} | Wunsch offen, aber wieder ueber Schwelle: ${kader.filter((k) => offenIds.has(k.p.id) && k.z.morale >= wunschSchwelle(k.p)).length}`);

function gruende(auswahl: typeof kader) {
  const summe = new Map<string, { summe: number; n: number; label: string }>();
  for (const { z } of auswahl) {
    for (const g of (z as PlayerMoraleState).reasons) {
      const schluessel = g.reasonId.startsWith("player_demand_") ? g.reasonId : g.reasonId;
      const e = summe.get(schluessel) ?? { summe: 0, n: 0, label: g.label };
      e.summe += g.valueDelta;
      e.n += 1;
      summe.set(schluessel, e);
    }
  }
  return summe;
}
const will = gruende(kader.filter((k) => offenIds.has(k.p.id)));
const rest = gruende(kader.filter((k) => !offenIds.has(k.p.id)));
const nWill = offenIds.size;
const nRest = kader.length - nWill;
console.log("\nGrund | Wechselwillige: Anteil, Punkte je Spieler | Rest: Anteil, Punkte je Spieler | Beispiel");
const zeilen = [...new Set([...will.keys(), ...rest.keys()])]
  .map((id) => {
    const a = will.get(id);
    const b = rest.get(id);
    return { id, a, b, abstand: (a?.summe ?? 0) / Math.max(1, nWill) - (b?.summe ?? 0) / Math.max(1, nRest) };
  })
  .sort((x, y) => x.abstand - y.abstand);
for (const { id, a, b } of zeilen) {
  console.log(
    `${id} | ${Math.round((100 * (a?.n ?? 0)) / Math.max(1, nWill))} %, ${r1((a?.summe ?? 0) / Math.max(1, nWill))} | ${Math.round((100 * (b?.n ?? 0)) / Math.max(1, nRest))} %, ${r1((b?.summe ?? 0) / Math.max(1, nRest))} | ${(a ?? b)!.label.slice(0, 60)}`,
  );
}
const ansprachen = gs.seasonState.ansprachen ?? [];
console.log(`\nWechselwillige mit mindestens einer Ansprache: ${offen.filter((w) => ansprachen.some((e) => e.playerId === w.playerId && e.teamId === w.teamId)).length} von ${offen.length}`);
