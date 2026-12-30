/**
 * STAMM HALTEN am gesicherten Stand, ohne Saisonlauf: legt allen KI-Klubs ihre auslaufenden Verträge vor (einmal alte, einmal neue Regel) und zählt, wer
 * verlängert würde. Aufruf: OLY_APP_SQLITE_PATH=<Kopie> npx tsx scripts/miss-stamm-halten-abbild.ts [spaetere-Kopie fuer die wirklich verlorenen Spieler]
 */
import Database from "better-sqlite3";
import { gunzipSync } from "node:zlib";
import { fuehreKiVerlaengerungenInSaisonAus } from "@/lib/contracts/ki-verlaengerung-in-saison";
import { freieSpieler, pruefeVerkaufStattAuslaufen } from "@/lib/contracts/vertrags-mitte";
import { abgabeMerker } from "@/lib/contracts/vertrags-mitte-merker";
import { festeEinnahmenNaechsteSaison } from "@/lib/contracts/gehaltsmasse";
import { createPersistenceService } from "@/lib/persistence/persistence-service";

const dec = (r: unknown) => JSON.parse(typeof r === "string" ? r : gunzipSync(r as Buffer).toString());
const spaeter = process.argv[2] ? new Database(process.argv[2], { readonly: true }) : null;
const historie = spaeter ? (spaeter.prepare("select payload_json p from transfer_history").all() as { p: unknown }[]).map((x) => dec(x.p)) : [];

const persistence = createPersistenceService();
const pfad = process.env.OLY_APP_SQLITE_PATH!;
const id = (new Database(pfad, { readonly: true }).prepare("select save_id s from season_states").get() as { s: string }).s;

for (const regel of ["alt", "neu"] as const) {
  const basis = persistence.getSaveById(id)!;
  const gs = basis.gameState;
  const seasonId = gs.season.id;
  const stempel = { seasonId, wechsel: [{ ab: null, format: regel }], ursprung: "neu" as const };
  // Kurz vor der Saisonmitte: so viele Spieltage als gebucht vormerken (ein Saisonstart-Stand hat keine).
  const gebucht = (gs.season.matchdayIds ?? []).slice(0, Math.floor((gs.season.matchdayIds ?? []).length / 2)).map((matchdayId) => ({ seasonId, matchdayId }));
  let stand = { ...gs, gamePhase: "season_active" as const, seasonState: { ...gs.seasonState, stammHalten: stempel, matchdayResults: [...(gs.seasonState.matchdayResults ?? []), ...gebucht] } } as typeof gs;
  // Nur im Speicher: der Lauf schreibt in eine Attrappe, die Kopie bleibt unverändert.
  let save = { ...basis, gameState: stand };
  const attrappe = {
    getSaveById: () => save,
    saveSingleplayerState: (_: string, g: typeof stand) => ((save = { ...save, gameState: g }), save),
  } as never;
  const auslaufend = stand.rosters.filter((r) => r.contractLength === 1);
  const e = fuehreKiVerlaengerungenInSaisonAus({ saveId: id, persistence: attrappe, nur: new Set(auslaufend.map((r) => r.id)) });
  const mw = new Map(gs.players.map((p) => [p.id, p.marketValue ?? 0] as const));
  const verlaengert = new Set(e.verlaengert.map((v) => v.playerId));
  const offen = auslaufend.filter((r) => (mw.get(r.playerId) ?? 0) >= 25);
  const verloren = historie.filter((h) => h.seasonId === seasonId && h.transferType === "contract_exit" && h.marketValue >= 25);
  const summe = (t: string) => save.gameState.rosters.filter((r) => r.teamId === t).reduce((s, r) => s + (r.inSaisonVerlaengerung?.seasonId === seasonId ? r.inSaisonVerlaengerung.neuesGehalt : (r.salary ?? 0)), 0);
  const quoten = save.gameState.teams.map((t) => summe(t.teamId) / Math.max(1, festeEinnahmenNaechsteSaison(save.gameState, t.teamId)));
  const gruende = verloren.filter((h) => !verlaengert.has(h.playerId)).map((h) => [...e.gescheitert, ...e.abgelehnt].find((g) => g.playerId === h.playerId)?.grund ?? abgabeMerker(save.gameState).find((m) => m.playerId === h.playerId)?.grund ?? "?");
  // Letzter Ausweg Spielervermittler je Merker (nur gefragt, nicht gebucht). Angebote anderer Klubs von der Liste sind nicht nachgestellt.
  const freie = freieSpieler(save.gameState);
  const urteil = new Map(abgabeMerker(save.gameState).map((m) => { const u = pruefeVerkaufStattAuslaufen(save.gameState, m, freie, new Set()); return [m.playerId, u.verkaufen ? "ja" : u.warum] as const; }));
  console.log("  Vermittler bei den verlorenen:", verloren.filter((h) => urteil.has(h.playerId)).map((h) => urteil.get(h.playerId)).join(",") || "-");
  console.log("  offen:", gruende.join(","));
  console.log(
    seasonId, regel,
    "auslaufend", auslaufend.length, "verlaengert", e.verlaengert.length,
    "| ab25: auslaufend", offen.length, "verlaengert", offen.filter((r) => verlaengert.has(r.playerId)).length,
    "| spaeter wirklich ablösefrei ab25:", verloren.length, "davon verlaengert", verloren.filter((h) => verlaengert.has(h.playerId)).length,
    "davon angeboten", verloren.filter((h) => abgabeMerker(save.gameState).some((m) => m.playerId === h.playerId)).length,
    "| auf Liste", e.zurListe.length,
    "| Gehalt/Einnahmen Schnitt", (quoten.reduce((a, b) => a + b, 0) / quoten.length).toFixed(2), "ueber 1.2:", quoten.filter((q) => q > 1.2).length,
  );
}
