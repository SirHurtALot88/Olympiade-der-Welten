/**
 * Nachweis Klassen-Ausgleich ohne neuen Lauf: spielt die Saisonwechsel über die Stände eines Mehr-Saisons-Laufs nach (Werte aus den Ständen, Klassen aus dieser Rechnung).
 * Aufruf: npx tsx scripts/klassen/nachweis.ts <0-start.sqlite> <s2-start.sqlite> ... (entpackte Kopien)
 */
import { DatabaseSync } from "node:sqlite";
import { ausgleicheKlassen, besetzungVon, klasseFuerNeueFigur, klassenGruppe, werteVektor, KLASSEN_AUSGLEICH_ZAHLEN, type KlassenSpieler } from "@/lib/training/klassen-balance";
import { normalizeProgressionClassName, type ProgressionClassName } from "@/lib/training/class-progression-config";

const staende = process.argv.slice(2).map((pfad) => {
  const db = new DatabaseSync(pfad, { readOnly: true });
  const spieler = (db.prepare("select payload_json from players").all() as { payload_json: string }[]).map((r) => {
    const d = JSON.parse(r.payload_json);
    return d.player ?? d;
  });
  const meta = JSON.parse((db.prepare("select payload_json from game_metadata").get() as { payload_json: string }).payload_json);
  const lifecycle = new Map<string, number>((meta.playerLifecycle ?? []).map((l: { playerId: string; leben?: number }) => [l.playerId, l.leben ?? 1]));
  const unsere = new Set((db.prepare("select payload_json from rosters").all() as { payload_json: string }[]).map((r) => JSON.parse(r.payload_json).playerId as string));
  return { spieler: new Map(spieler.map((p) => [p.id as string, p])), lifecycle, unsere };
});

const zeile = (klassen: Iterable<ProgressionClassName>) => {
  const z = new Map<string, number>();
  for (const k of klassen) z.set(klassenGruppe(k), (z.get(klassenGruppe(k)) ?? 0) + 1);
  const n = [...z.values()].reduce((a, b) => a + b, 0);
  const anteile = [...z.values()].map((v) => (v / (n / 12) - 1) * 100);
  return `min ${Math.min(...anteile).toFixed(0)} % / max ${Math.max(...anteile).toFixed(0)} %  ` + [...z].sort().map(([k, v]) => `${k.slice(0, 5)} ${v}`).join(" ");
};

const zustand = new Map<string, { klasse: ProgressionClassName; anker: number[]; gewechseltIn: number }>();
for (const [id, p] of staende[0]!.spieler) {
  const w = werteVektor(p.attributeSheetStats);
  const k = normalizeProgressionClassName(p.className);
  if (w && k) zustand.set(id, { klasse: k, anker: w, gewechseltIn: -9 });
}
console.log("Start      ", zeile([...zustand.values()].map((z) => z.klasse)));
console.log("Start (40) ", zeile([...zustand].filter(([id]) => staende[0]!.unsere.has(id)).map(([, z]) => z.klasse)));

for (let i = 1; i < staende.length; i++) {
  const st = staende[i]!;
  const vorher = staende[i - 1]!;
  const liste: KlassenSpieler[] = [];
  const neue: string[] = [];
  for (const [id, p] of st.spieler) {
    const w = werteVektor(p.attributeSheetStats);
    if (!w) continue;
    const z = zustand.get(id);
    if (!z || st.lifecycle.get(id) !== vorher.lifecycle.get(id)) neue.push(id);
    else liste.push({ id, klasse: z.klasse, werte: w, anker: z.anker, gesperrt: z.gewechseltIn === i - 1 });
  }
  const { wechsel, zuschlag } = ausgleicheKlassen(liste, { ...KLASSEN_AUSGLEICH_ZAHLEN, ...JSON.parse(process.env.ZAHLEN ?? "{}") });
  const werteVon = new Map(liste.map((s) => [s.id, s.werte] as const));
  for (const w of wechsel) zustand.set(w.id, { klasse: w.nach, anker: [...werteVon.get(w.id)!], gewechseltIn: i });
  const bestand = liste.map((s) => ({ klasse: zustand.get(s.id)!.klasse }));
  for (const id of neue) {
    const attr = st.spieler.get(id)!.attributeSheetStats;
    const k = klasseFuerNeueFigur(attr, besetzungVon(bestand.map((b) => b.klasse)), zuschlag);
    zustand.set(id, { klasse: k, anker: werteVektor(attr)!, gewechseltIn: -9 });
    bestand.push({ klasse: k });
  }
  const gefuehrt = wechsel.filter((w) => st.unsere.has(w.id)).length;
  const hin = wechsel.filter((w) => w.art === "klar").length;
  console.log(`Saison ${i}: Wechsel ${((wechsel.length / liste.length) * 100).toFixed(1)} % (${wechsel.length}, davon klar ${hin}; unsere Klubs ${gefuehrt} von ${st.unsere.size}), neue Figuren ${neue.length}`);
  console.log("  Welt     ", zeile(bestand.map((b) => b.klasse)));
  console.log("  unsere 40", zeile([...zustand].filter(([id]) => st.unsere.has(id)).map(([, z]) => z.klasse)));
}
