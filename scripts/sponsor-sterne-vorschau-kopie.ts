/**
 * SICHTPRUEFUNG SPONSOREN MIT STERNEN AUF EINER KOPIE (07.12.). Chris' laufender Spielstand bekommt die Sterne-Regel erst zum naechsten
 * Saisonwechsel; fuer die Aufnahmen wird der Stempel auf einer KOPIE des Abbilds vorgezogen. Nie auf dem echten Spielstand laufen lassen.
 *
 *   OLY_APP_SQLITE_PATH=/pfad/kopie.sqlite npx tsx scripts/sponsor-sterne-vorschau-kopie.ts <saveId> <teamId> [--unterschreiben] [--stichtag]
 *
 * Ablauf: Stempel der laufenden Saison auf "sterne", alle Vertraege und Angebote der Saison weg, Ruf und Vorab-Zusage neu, Angebote neu,
 * KI-Teams waehlen (wie beim Saisonwechsel). `--unterschreiben`: auch das Team <teamId> nimmt die Wahl der KI. `--stichtag`: Stichtag (Einfrieren).
 */
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { chooseSponsorOffer, chooseSponsorOfferForAiTeams, ensureSeasonSponsorOffers, getTeamSponsorOffers } from "@/lib/sponsor/sponsor-offer-service";
import { gueltigerSponsorStempel } from "@/lib/resolve/sponsor-regel";
import { kiSterneWahl } from "@/lib/sponsors/sponsor-sterne-angebote";
import { sichereSponsorTopf, stempleVorlaeufig } from "@/lib/sponsors/sponsor-topf-stichtag";

const [saveId, teamId] = process.argv.slice(2);
if (!saveId || !teamId) throw new Error("Aufruf: <saveId> <teamId> [--unterschreiben] [--stichtag]");
if (!process.env.OLY_APP_SQLITE_PATH || /\/app\/data\//.test(process.env.OLY_APP_SQLITE_PATH)) throw new Error("Nur auf einer Kopie (OLY_APP_SQLITE_PATH)!");

const p = createPersistenceService();
const save = p.getSaveById(saveId);
if (!save) throw new Error(`Spielstand ${saveId} fehlt`);
let g = save.gameState;
const s = gueltigerSponsorStempel(g);
if (!s) throw new Error("kein Sponsor-Stempel");
g = {
  ...g,
  seasonState: {
    ...g.seasonState,
    sponsorRegel: { ...s, version: "sterne", vorlaeufig: null, eingefroren: null, ruf: undefined, termine: [] },
    sponsorContractsByTeamId: {},
    sponsorOffersByTeamId: {},
    sponsorLeihgabenByTeamId: {},
  },
};
g = stempleVorlaeufig(g);
g = ensureSeasonSponsorOffers(g);
g = stempleVorlaeufig(chooseSponsorOfferForAiTeams(g));
if (process.argv.includes("--unterschreiben")) {
  const wahl = kiSterneWahl(g, teamId, getTeamSponsorOffers(g, teamId));
  if (!wahl) throw new Error("keine Angebote");
  const r = chooseSponsorOffer({ gameState: g, teamId, offerId: wahl.offerId, topf: { vertragsart: wahl.vertragsart, laufzeit: wahl.laufzeit, farben: wahl.farben, von: "mensch" } });
  if (r.error) throw new Error(r.error);
  g = r.gameState;
}
if (process.argv.includes("--stichtag")) g = sichereSponsorTopf(g);
p.saveSingleplayerState(saveId, g);
const st = gueltigerSponsorStempel(g)!;
console.log(`Kopie: ${saveId} Saison ${g.season.id} Version ${st.version}, Ruf ${teamId} ${st.ruf?.[teamId]?.wert} (Stufe ${st.ruf?.[teamId]?.stufe}), Angebote ${getTeamSponsorOffers(g, teamId).map((o) => `${o.name} ${o.sponsorSterne?.sterne}*`).join(", ")}, Vertrag ${g.seasonState.sponsorContractsByTeamId?.[teamId]?.name ?? "keiner"}, eingefroren ${Boolean(st.eingefroren)}`);
