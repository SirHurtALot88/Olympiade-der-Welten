/**
 * REGEL VERKAUFSWEGE (22.12., Doku `docs/regeln/spielervermittler.md`): Transferliste und Spielervermittler lohnen sich je nach Lage.
 *
 * Chris 22.12.: Wen ich wirklich loswerden will, den gebe ich dem Vermittler (guenstiger, ein paar Prozent fuer ihn, aber weg). Wen ich nur
 * probieren will, setze ich auf die Transferliste. Die Liste muss eine spuerbare Wirkung haben.
 *
 * NUR NEUE SPIELE (Muster `abloese-raten.ts`): Marke `ursprung: "neu"`. Rueckweg `OLY_VERKAUFS_WEGE=alt` ab dem naechsten gewerteten Spieltag.
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND (`seasonState.verkaufsWege`); Rechenstellen fragen `verkaufsWegeAktivFuer(gameState)`.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { normalPreisAktivFuer } from "@/lib/resolve/normal-preis";
import { neueVerkaufsSaat } from "@/lib/market/verkaufs-chance";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type VerkaufsWege = "alt" | "neu";

export type VerkaufsWegeWechsel = RegelWechsel<VerkaufsWege>;

/** `ursprung: "neu"` = das Spiel wurde als Verkaufswege-Spiel angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
/** `saat` = je Spiel gezogene Zahl fuer den Verkaufs-Wurf (`lib/market/verkaufs-chance.ts`), damit jedes Spiel anders laeuft. */
export type VerkaufsWegeStempel = RegelStempel<VerkaufsWege> & { ursprung?: "neu"; saat?: number };

export const VERKAUFS_WEGE_VORGABE: VerkaufsWege = "neu";

const kern = definiereRegelStempel<VerkaufsWege>({
  feld: "verkaufsWege",
  envName: "OLY_VERKAUFS_WEGE",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: VERKAUFS_WEGE_VORGABE,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const verkaufsWegeSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { verkaufsWege?: VerkaufsWegeStempel | null } | null };

/** Wurde dieses Spiel als Verkaufswege-Spiel angelegt? Die Marke wandert mit jedem Stempel in die naechste Saison. */
function istVerkaufsWegeSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.verkaufsWege?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie als Verkaufswege-Spiel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): VerkaufsWege {
  return istVerkaufsWegeSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function verkaufsWegeStempelNachLaden(gameState: Quelle, schalter?: VerkaufsWege): VerkaufsWegeStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<VerkaufsWege> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).verkaufsWege as VerkaufsWegeStempel | null | undefined;
  const saat = alt?.saat ?? (ursprungNeu ? neueVerkaufsSaat() : null);
  const neu: VerkaufsWegeStempel = { ...stempel, ...(ursprungNeu ? { ursprung: "neu" as const } : {}), ...(saat != null ? { saat } : {}) };
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, verkaufsWege: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.verkaufsWege`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleVerkaufsWege<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, verkaufsWegeStempelNachLaden(gameState as Quelle), istVerkaufsWegeSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleVerkaufsWegeNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.verkaufsWege) && !istVerkaufsWegeSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function verkaufsWegeFuer(gameState: Quelle, matchdayId?: string | null): VerkaufsWege {
  const stempel = gameState?.seasonState?.verkaufsWege;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** Gelten die neuen Verkaufswege (Chance, Gebuehr, Preise)? Nur zusammen mit dem Normalpreis (die Preise stehen auf dem Verkaufswert). */
export function verkaufsWegeAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState) return false;
  return verkaufsWegeFuer(gameState, matchdayId) === "neu" && normalPreisAktivFuer(gameState as Parameters<typeof normalPreisAktivFuer>[0]);
}
