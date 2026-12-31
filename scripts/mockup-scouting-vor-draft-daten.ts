/**
 * Daten für das Mockup `public/mockups/scouting-vor-dem-draft-22-12.html` (Fable, 22.12.).
 * Liest den echten Spielerkatalog, rechnet Alter (Lebenslauf), Team-Fit und Söldner für ein Team und
 * schreibt eine kompakte Liste nach stdout bzw. in die Zieldatei. Nur fürs Mockup, kein Spielcode.
 *
 * Aufruf: npx tsx scripts/mockup-scouting-vor-draft-daten.ts W-D /tmp/svd-daten.json
 */
import { writeFileSync } from "node:fs";

import spielerRoh from "@/data/generated/oly-player-stats.json";
import portraitDateien from "@/data/generated/portrait-files.json";
import { erzeugeLebenslaeufe } from "@/lib/alter/lebenslauf";
import { calculateTransfermarktFit, hasMercenaryTrait } from "@/lib/market/transfermarkt-fit";
import {
  officialDisciplineWeightOrder,
  officialDisciplineWeightTable,
  playerGeneratorAttributeKeys,
} from "@/lib/player-generator/official-discipline-weights";

type Roh = {
  id: string;
  name: string;
  rating: number;
  marketValue: number;
  salaryDemand: number;
  className: string;
  race: string;
  alignment: string;
  subclasses: string[];
  traitsPositive: string[];
  traitsNegative: string[];
  disciplineRatings: Record<string, number>;
  coreStats: { pow: number; spe: number; men: number; soc: number };
  potential: number | null;
  attributeSheetStats: Record<string, number | null>;
};

const teamId = process.argv[2] ?? "W-D";
const ziel = process.argv[3] ?? "/tmp/svd-daten.json";
const spieler = spielerRoh as unknown as Roh[];

const portraitSchluessel = new Map<string, string>();
for (const datei of portraitDateien as string[]) {
  const punkt = datei.lastIndexOf(".");
  if (punkt > 0) portraitSchluessel.set(datei.slice(0, punkt).toLowerCase(), datei);
}
function portraitFuer(s: Roh): string {
  const ausId = s.id.replace(/^player-\d+-/, "").toLowerCase();
  const ausName = s.name
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return portraitSchluessel.get(ausId) ?? portraitSchluessel.get(ausName) ?? "";
}

const lebenslaeufe = erzeugeLebenslaeufe({
  saveId: "mockup-scouting-vor-draft",
  saisonNummer: 1,
  spieler: spieler.map((s) => ({ playerId: s.id, rating: s.rating, potenzial: s.potential ?? null })),
});
const alterVon = new Map(lebenslaeufe.map((l) => [l.playerId, l.alterBasis]));

const zeilen = spieler.map((s) => {
  const fit = calculateTransfermarktFit(
    {
      race: s.race,
      alignment: s.alignment,
      subclasses: s.subclasses ?? [],
      traitsPositive: s.traitsPositive ?? [],
      traitsNegative: s.traitsNegative ?? [],
    } as never,
    [],
    { teamId },
  ).teamFit;
  const soeldner = hasMercenaryTrait({ traitsPositive: s.traitsPositive ?? [], traitsNegative: s.traitsNegative ?? [] }) ? 1 : 0;
  return [
    portraitFuer(s),
    s.name,
    s.className,
    s.race,
    alterVon.get(s.id) ?? 26,
    Math.round(s.rating),
    Math.round(s.potential ?? s.rating),
    Math.round(s.marketValue * 10) / 10,
    Math.round(s.salaryDemand * 10) / 10,
    Math.round(fit ?? 0),
    soeldner,
    playerGeneratorAttributeKeys.map((k) => Math.round(Number(s.attributeSheetStats?.[k] ?? 0))),
    officialDisciplineWeightOrder.map((d) => Math.round(s.disciplineRatings?.[d] ?? 0)),
    [s.coreStats.pow, s.coreStats.spe, s.coreStats.men, s.coreStats.soc].map((w) => Math.round(w)),
  ];
});

const gewichte = officialDisciplineWeightOrder.map((d) => playerGeneratorAttributeKeys.map((k) => officialDisciplineWeightTable[k][d] ?? 0));

writeFileSync(
  ziel,
  JSON.stringify({ team: teamId, attribute: playerGeneratorAttributeKeys, disziplinen: officialDisciplineWeightOrder, gewichte, spieler: zeilen }),
);
const ohneBild = zeilen.filter((z) => !z[0]).length;
console.log(`${zeilen.length} Spieler für ${teamId} nach ${ziel}; ohne Porträt ${ohneBild}`);
