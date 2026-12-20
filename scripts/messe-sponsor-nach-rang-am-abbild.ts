/* eslint-disable no-console */
/**
 * MESSUNG (20.12.): Einnahmen aller Teams im ECHTEN Spielstand, sortiert nach Tabellenrang und Erwartungsrang, je Liga.
 * Nur Lesen, schreibt nur die JSON-Datei. Nutzung:
 *   OLY_APP_SQLITE_PATH=/tmp/abbild.sqlite npx tsx scripts/messe-sponsor-nach-rang-am-abbild.ts [--save <id>] [--aus datei.json]
 * Je Team: Garantie (Sterne-Garantie), Auszahlung der Vertragsart bei Rang 1/Erwartung/Letzter, Farb-Partner, Ziel-Höchstbetrag,
 * Tickets (jetzige Hochrechnung und bei Rang 1/n), Marketing, Gebäude, Medaillen-Plan, Kosten.
 */
import { writeFileSync } from "node:fs";
import { loadEnvConfig } from "@next/env";

loadEnvConfig(process.cwd());

import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { buildTeamSeasonOverviewRows } from "@/lib/foundation/team-management-overview";
import { getLeagueOf } from "@/lib/season/league-split";
import { konditionenAusBlock, topfStandFuer } from "@/lib/sponsors/sponsor-topf-buchung";
import { istErsteSaison, ligaGroesseVon, teamPlanPosten } from "@/lib/sponsors/sponsor-topf-eingaben";
import { sterneAuszahlung, sterneErwartung, sterneGarantie } from "@/lib/sponsors/sponsor-sterne-modell";
import { ticketsSaisonbetrag } from "@/lib/arena/arena-guv";
import { rechneHeimspiel } from "@/lib/arena/arena-modell";
import { anteilVonRang, heimSpieltage, holeArenaStand, istLiga1, sponsorStufen } from "@/lib/arena/arena-stand";
import { einnahmenFaktorFuer } from "@/lib/resolve/sponsor-regel";
import { summeSpieltagBuchungen } from "@/lib/finance/finanzen-je-spieltag";
import { baueSponsorUebersicht } from "@/lib/sponsors/sponsor-uebersicht";

const argv = process.argv.slice(2);
const ai = argv.indexOf("--save");
const oi = argv.indexOf("--aus");
const persistence = createPersistenceService();
const save = ai >= 0 ? persistence.getSaveById(argv[ai + 1]) : persistence.getActiveSave();
if (!save) {
  console.error("Kein Spielstand");
  process.exit(2);
}
const gs = save.gameState;
const stand = topfStandFuer(gs, { live: true })!;
const rows = buildTeamSeasonOverviewRows({ gameState: gs });
const rangVon = new Map(rows.map((r) => [r.teamId, r.rank as number | null]));
const spieltag = gs.season?.currentMatchday ?? 0;

const teams = gs.teams.map((t) => {
  const id = t.teamId;
  const s = stand.teams[id]!;
  const n = ligaGroesseVon(gs, id);
  const liga = getLeagueOf(gs, id) === "liga2" ? 2 : 1;
  const rang = rangVon.get(id) ?? null;
  const sterne = s.sterne;
  let spons: Record<string, number | string | null> = { art: s.vertragsart ?? null };
  if (sterne && s.vertragsart) {
    const k = konditionenAusBlock(sterne, s.grundbetrag, s.erwartungsrang, n, istErsteSaison(gs));
    const art = s.vertragsart;
    const aus = (r: number) => sterneAuszahlung(k, art, Math.max(1, Math.min(n, Math.round(r))));
    spons = {
      art,
      sterne: sterne.sterne,
      grund: s.grundbetrag,
      garantie: sterneGarantie(k, art),
      beiRang1: aus(1),
      beiErwartung: aus(s.erwartungsrang),
      beiLetzter: aus(n),
      beiJetzt: rang ? aus(rang) : null,
      erwartungswert: sterneErwartung(k, art),
      zielMax: sterne.zielMax,
    };
  }
  const plan = teamPlanPosten(gs, id);
  // Tickets: Saison-Hochrechnung heute und bei Rang 1 bzw. letztem Rang (nur der Tabellenanteil wechselt, Rest wie heute).
  const a = holeArenaStand(gs, id);
  const heim = heimSpieltage(gs, id).length;
  const gebucht = summeSpieltagBuchungen(gs, id);
  const ticketsBei = (r: number) => {
    const x = rechneHeimspiel({
      plaetze: a.plaetze, fanbasis: a.fanbasis, stimmung: a.stimmung, liga1: istLiga1(gs, id),
      sponsorStufe: sponsorStufen(gs).get(id) ?? 0.5, tabellenAnteil: anteilVonRang(r, n),
      dauer: a.dauerkarten?.seasonId === a.seasonId ? a.dauerkarten.plaetze : undefined, faktor: einnahmenFaktorFuer(gs, "arena"),
    });
    return x;
  };
  const t1 = ticketsBei(1), tn = ticketsBei(n), tm = ticketsBei(Math.round(s.erwartungsrang));
  const dauerGeld = a.dauerkarten?.seasonId === a.seasonId ? a.dauerkarten.geld : 0;
  const ueb = baueSponsorUebersicht(gs, id);
  return {
    teamId: id, name: t.name, liga, n, rang, erwartungsrang: s.erwartungsrang, beliebtheit: s.beliebtheit, kaderwert: s.kaderwert,
    faktor: stand.faktor, sponsor: spons, farben: s.farben,
    farbHeute: ueb?.vertrag?.zeilen.farbe.saison ?? 0, zielHeute: ueb?.vertrag?.zeilen.ziel.saison ?? 0,
    plaetze: a.plaetze, fanbasis: a.fanbasis,
    tickets: { saisonHeute: ticketsSaisonbetrag(gs, id), jeHeimspielBei1: t1.tickets, jeHeimspielBeErw: tm.tickets, jeHeimspielBeLetzter: tn.tickets, heimspiele: heim, dauerGeld, besucherBei1: t1.besucher, besucherBeErw: tm.besucher, besucherBeLetzter: tn.besucher },
    marketing: plan.zeilen.marketing * einnahmenFaktorFuer(gs, "marketing"),
    gebaeude: plan.zeilen.gebaeudeEinnahme, medaillenPlan: plan.zeilen.medaillen, kosten: plan.kosten,
    gebuchtBisher: gebucht,
  };
});
const farbTopf = stand.farbTopf;
const aus = { saveId: save.saveId, name: save.name, saison: gs.season?.id, spieltag, ligaFaktor: stand.faktor, sigma: stand.sigma, farbTopf, teams };
const datei = oi >= 0 ? argv[oi + 1]! : "/tmp/sponsor-echt.json";
writeFileSync(datei, JSON.stringify(aus, null, 1));
console.log("geschrieben", datei, teams.length, "Teams, Spieltag", spieltag, "Faktor", stand.faktor);
console.log(JSON.stringify(teams[0], null, 1).slice(0, 2500));
