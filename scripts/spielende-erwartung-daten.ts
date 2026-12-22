// Spielende-Sichtprüfung „Erwartete Punkte erklären“ (13.12.): zieht aus einer SPIELSTAND-KOPIE (OLY_APP_SQLITE_PATH, nie der echte Stand) das GEBUCHTE
// Spiel eines Teams (echte Einsatzliste, gebuchte PP) und rechnet die Erwartung und den Erklär-Satz mit denselben Funktionen wie das HUD
// (Tagesfaktor, Gruppe = alle Eingesetzten des Tages, Nebel für Gegner). Ausgabe: `erwartung.json` für `scripts/spielende-harness.tsx` (?v=erwartung).
//   OLY_APP_SQLITE_PATH=<kopie> npx tsx scripts/spielende-erwartung-daten.ts <saveId> <teamId> <matchdayId> <disziplin> <ausgabe.json>
// Gebuchte PP aus `playerDisciplinePerformances` (geht auch am live-save-Abbild). REFERENZ=1 zeigt die Erwartung wie vor dem 22.12.
import { writeFileSync } from "node:fs";

import { createPersistenceService } from "@/lib/persistence/persistence-service";
import {
  eignungsLage,
  erwartungAusEignung,
  erwartungImNebel,
  erwartungMitMindestwert,
  erwartungsHinweis,
  rangtreueFuer,
  tagesPpQuantile,
  typischerTagesFaktor,
} from "@/lib/foundation/battle-arena/arena-hud-erlebnis";
import { arenaErwartungsQuantile, ppFuerArenaBoxscoreEintrag } from "@/lib/resolve/arena-pp-referenz";
import { dauerWertFaktorFuer } from "@/lib/resolve/dauer-nach-kadergroesse";
import { ppSkalaModus } from "@/lib/resolve/pp-skala";
import { weicheKappe } from "@/lib/resolve/pp-tagesanker";
import { nebelStufeFuer } from "@/lib/training/trainings-vorlieben-sicht";

const [saveId, teamId, matchdayId, disc, aus] = process.argv.slice(2);
if (!saveId || !teamId || !matchdayId || !disc || !aus) throw new Error("Nutzung: <saveId> <teamId> <matchdayId> <disziplin> <aus.json>");
const gs = createPersistenceService().getSaveById(saveId)!.gameState;
const ss = gs.seasonState!;
const fx = (ss.schedule ?? []).find((f) => f.matchdayId === matchdayId && (f.homeTeamId === teamId || f.awayTeamId === teamId))!;
const leistungen = ((ss.playerDisciplinePerformances ?? []) as unknown as Array<{ matchdayResultId: string; disciplineId: string; teamId: string; playerId: string; scoreContribution: number }>).filter(
  (l) => l.disciplineId === disc && l.matchdayResultId.endsWith(`__${matchdayId}`),
);
const byId = new Map(gs.players.map((p) => [p.id, p] as const));
const reihe = (ss.disciplineSchedule ?? []).find((e) => e.matchdayId === matchdayId);
const slot = [reihe?.discipline1, reihe?.discipline2].find((k) => k?.disciplineId === disc);
const pc = typeof slot?.playerCount === "number" ? slot.playerCount : null;
const ppSkala = ppSkalaModus(gs, matchdayId);
const dauer = dauerWertFaktorFuer(gs, disc, pc, matchdayId);
const q = arenaErwartungsQuantile(disc, pc, "feld", "neu", dauer)!;
const gruppe = leistungen.map((l) => byId.get(l.playerId)?.disciplineRatings?.[disc]).filter((w): w is number => typeof w === "number");
const tag = process.env.REFERENZ === "1" ? null : tagesPpQuantile(leistungen.map((l) => l.scoreContribution));
const ppU = (w: number) => ppFuerArenaBoxscoreEintrag({ disciplineId: disc, wert: w, playerCount: pc, ppSkala, regel: "neu", deckel: false, ...(dauer ? { dauerFaktor: dauer } : {}) });
const f = typischerTagesFaktor({ quantile: q, ppUngedeckelt: ppU, feldGroesse: gruppe.length });
const ppAus = (w: number) => Math.round(weicheKappe(Math.max(0, ppU(w)) * f) * 100) / 100;
const erwFuer = (eig: number | null) => {
  const lage = eig == null ? 0.5 : eignungsLage(eig, gruppe);
  const e = erwartungAusEignung({ lage, rho: rangtreueFuer(disc), quantile: q, ppAusWert: ppAus });
  const pp = tag ? erwartungAusEignung({ lage, rho: rangtreueFuer(disc), quantile: tag, ppAusWert: (w) => w }).pp : e.pp;
  return erwartungMitMindestwert({ pp, wert: e.wert });
};
const portrait = (p: { id: string; portraitUrl?: string | null }) => {
  if (typeof p.portraitUrl === "string" && p.portraitUrl.startsWith("/")) return p.portraitUrl;
  const slug = p.id.toLowerCase().match(/^player-\d+-(.+)$/)?.[1];
  return slug ? `/portraits/${slug}.jpg` : null;
};
const spieler: unknown[] = [];
for (const [seite, id] of [[0, fx.homeTeamId], [1, fx.awayTeamId]] as const) {
  for (const e of leistungen.filter((l) => l.teamId === id)) {
    const p = byId.get(e.playerId)!;
    const eignung = p.disciplineRatings?.[disc] ?? null;
    const stufe = id === teamId ? 2 : nebelStufeFuer(gs, teamId, e.playerId);
    const { erwartung, spanne, nebel } = erwartungImNebel(eignung, stufe, (x) => erwFuer(x));
    const impact = e.scoreContribution;
    spieler.push({
      key: `${seite}|${p.name}`, n: p.name, seite, playerId: p.id, portrait: portrait(p as never), klasse: p.className ?? null,
      impact, erwartung: erwartung.pp, erwartungSpanne: spanne,
      erwartungHinweis: erwartungsHinweis({ eignung, nebel, gruppe, erwartung: erwartung.pp, erwartungSpanne: spanne }),
      delta: Math.round((impact - erwartung.pp) * 10) / 10, nebel, gebucht: true,
    });
  }
}
console.log(`Tagesfaktor ${f.toFixed(3)}, Gruppe ${gruppe.length}, ${spieler.length} Spieler, ${fx.homeTeamId} gegen ${fx.awayTeamId}`);
writeFileSync(aus, JSON.stringify(spieler, null, 1));
process.exit(0);
