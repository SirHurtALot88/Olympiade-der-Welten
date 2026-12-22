// Erwartung des HUD gegen die GEBUCHTEN Spielerpunkte aller gespielten Spieltage eines Spielstands (22.12., Chris: „alle unter der Erwartung“).
// Liest nur eine KOPIE (OLY_APP_SQLITE_PATH), rechnet die Erwartung mit denselben Funktionen wie das HUD und fasst je Disziplin zusammen.
//   OLY_APP_SQLITE_PATH=<kopie> npx tsx scripts/messe-erwartung-gegen-buchung.ts <saveId> [matchdayId]
// REFERENZ=1 rechnet wie vor dem 22.12. (gezogene Referenz), sonst wie das HUD heute (Verteilung des Spieltags). MINDEST setzt die Untergrenze, DETAIL=<teamId> listet die Spieler.
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import {
  eignungsLage,
  erwartungAusEignung,
  erwartungMitMindestwert,
  rangtreueFuer,
  tagesPpQuantile,
  typischerTagesFaktor,
} from "@/lib/foundation/battle-arena/arena-hud-erlebnis";
import { arenaErwartungsQuantile, ppFuerArenaBoxscoreEintrag } from "@/lib/resolve/arena-pp-referenz";
import { dauerWertFaktorFuer } from "@/lib/resolve/dauer-nach-kadergroesse";
import { ppSkalaModus } from "@/lib/resolve/pp-skala";
import { weicheKappe } from "@/lib/resolve/pp-tagesanker";

const [saveId, nurSpieltag] = process.argv.slice(2);
if (!saveId) throw new Error("Nutzung: <saveId> [matchdayId]");
const gs = createPersistenceService().getSaveById(saveId)!.gameState;
const ss = gs.seasonState!;
const byId = new Map(gs.players.map((p) => [p.id, p] as const));
type Leistung = { matchdayResultId: string; disciplineId: string; playerId: string; teamId: string; scoreContribution: number };
const alle = (ss.playerDisciplinePerformances ?? []) as unknown as Leistung[];

const spiele = new Map<string, Leistung[]>();
for (const l of alle) {
  const md = l.matchdayResultId.split("__").pop()!;
  if (nurSpieltag && md !== nurSpieltag) continue;
  const k = `${md}|${l.disciplineId}`;
  spiele.set(k, [...(spiele.get(k) ?? []), l]);
}

const mittel = (a: number[]) => a.reduce((s, x) => s + x, 0) / Math.max(1, a.length);
const f2 = (x: number) => x.toFixed(2).padStart(6);
let gesImp: number[] = [];
let gesErw: number[] = [];
let gesUnter = 0;
const drittel: Array<Array<[number, number]>> = [[], [], []];
console.log("Spieltag / Disziplin            n  Impact  Erw.   Diff  unter Erw.  Top3 gebucht  Top3 Erw.");
for (const [k, liste] of [...spiele].sort()) {
  const [md, disc] = k.split("|") as [string, string];
  const reihe = (ss.disciplineSchedule ?? []).find((e) => e.matchdayId === md);
  const slot = [reihe?.discipline1, reihe?.discipline2].find((x) => x?.disciplineId === disc);
  const pc = typeof slot?.playerCount === "number" ? slot.playerCount : null;
  const ppSkala = ppSkalaModus(gs, md);
  const dauer = dauerWertFaktorFuer(gs, disc, pc, md);
  const q = arenaErwartungsQuantile(disc, pc, "feld", "neu", dauer);
  if (!q) continue;
  const gruppe = liste.map((l) => byId.get(l.playerId)?.disciplineRatings?.[disc]).filter((w): w is number => typeof w === "number");
  const ppU = (w: number) => ppFuerArenaBoxscoreEintrag({ disciplineId: disc, wert: w, playerCount: pc, ppSkala, regel: "neu", deckel: false, ...(dauer ? { dauerFaktor: dauer } : {}) });
  const f = typischerTagesFaktor({ quantile: q, ppUngedeckelt: ppU, feldGroesse: gruppe.length });
  const ppAus = (w: number) => Math.round(weicheKappe(Math.max(0, ppU(w)) * f) * 100) / 100;
  const imp: number[] = [];
  const erw: number[] = [];
  const lagen: number[] = [];
  for (const l of liste) {
    const e = byId.get(l.playerId)?.disciplineRatings?.[disc];
    const lage = typeof e === "number" ? eignungsLage(e, gruppe) : 0.5;
    const tag = process.env.REFERENZ === "1" ? null : tagesPpQuantile(liste.map((x) => x.scoreContribution));
    const roh = tag
      ? erwartungAusEignung({ lage, rho: rangtreueFuer(disc), quantile: tag, ppAusWert: (w) => w })
      : erwartungAusEignung({ lage, rho: rangtreueFuer(disc), quantile: q, ppAusWert: ppAus });
    erw.push(process.env.MINDEST ? Math.max(Number(process.env.MINDEST), roh.pp) : erwartungMitMindestwert(roh).pp);
    lagen.push(lage);
    imp.push(l.scoreContribution);
  }
  const unter = imp.filter((x, i) => x < erw[i]! - 0.05).length;
  const top3 = (a: number[]) => mittel([...a].sort((x, y) => y - x).slice(0, 3));
  gesImp = gesImp.concat(imp);
  gesErw = gesErw.concat(erw);
  gesUnter += unter;
  liste.forEach((l, i) => {
    if (l.teamId === process.env.DETAIL) console.log(`    ${byId.get(l.playerId)?.name}: Impact ${imp[i]!.toFixed(2)} Erwartung ${erw[i]!.toFixed(2)}`);
  });
  imp.forEach((x, i) => drittel[Math.min(2, Math.floor(lagen[i]! * 3))]!.push([x, erw[i]!]));
  console.log(
    `${`${md} ${disc} (k=${pc})`.padEnd(30)} ${String(imp.length).padStart(3)} ${f2(mittel(imp))} ${f2(mittel(erw))} ${f2(mittel(imp) - mittel(erw))}  ${String(Math.round((100 * unter) / imp.length)).padStart(3)} %        ${f2(top3(imp))}      ${f2(top3(erw))}`,
  );
}
console.log(`GESAMT n=${gesImp.length} Impact ${mittel(gesImp).toFixed(3)} Erwartung ${mittel(gesErw).toFixed(3)} Diff ${(mittel(gesImp) - mittel(gesErw)).toFixed(3)} unter Erwartung ${Math.round((100 * gesUnter) / gesImp.length)} %`);

["schwaches", "mittleres", "starkes"].forEach((name, i) => {
  const d = drittel[i]!;
  console.log(`${name} Drittel nach Eignung: n=${d.length} Impact ${mittel(d.map((x) => x[0])).toFixed(2)} Erwartung ${mittel(d.map((x) => x[1])).toFixed(2)} unter Erwartung ${Math.round((100 * d.filter(([a, b]) => a < b - 0.05).length) / Math.max(1, d.length))} %`);
});
