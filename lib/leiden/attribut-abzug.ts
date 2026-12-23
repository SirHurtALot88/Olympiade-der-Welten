/**
 * ABZUG-KONTO (23.12.): vorübergehende oder bleibende Attributverluste. Der gespeicherte Attributbogen IST der wirksame Wert, damit Wertung, Arena,
 * Aufstellung, KI und Anzeige ohne eigene Rechnung dasselbe sehen; das Konto merkt sich, wie viel abgezogen wurde, und gibt genau das zurück.
 * Training und Entwicklung addieren auf den Bogen und bleiben davon unberührt. Langzeit-Leiden nutzen `quelle: "leiden"`, Verletzungsfolgen (V4) `"verletzung"`.
 */
import type { AttributAbzugRecord, Player, PlayerGeneratorAttributeName } from "@/lib/data/olyDataTypes";

type Werte = Partial<Record<PlayerGeneratorAttributeName, number>>;

const rund = (w: number) => Math.round(w * 100) / 100;
/** Kein Attribut fällt durch einen Abzug unter diesen Wert. */
const BODEN = 1;

/** Der Wert ohne jeden Abzug: heutiger Bogen plus alles, was im Konto steht (der Bogen ist schon um ALLE Zeilen vermindert). */
export function unbelasteterWert(player: Player, attribut: PlayerGeneratorAttributeName): number | null {
  const stats = player.attributeSheetStats as Record<string, unknown> | undefined;
  const jetzt = stats?.[attribut];
  if (typeof jetzt !== "number" || !Number.isFinite(jetzt)) return null;
  return (player.attributAbzuege ?? []).reduce((summe, zeile) => summe + (zeile.werte[attribut] ?? 0), jetzt);
}

/**
 * Setzt die Konto-Zeile `ref` auf `ziel` (Punkte Abzug je Attribut) und zieht die Differenz vom Bogen ab bzw. gibt sie zurück. `ziel` leer = Zeile
 * auflösen. Ohne Änderung kommt derselbe Spieler zurück.
 */
export function setzeAttributAbzug(player: Player, quelle: AttributAbzugRecord["quelle"], ref: string, ziel: Werte): Player {
  if (!player.attributeSheetStats) return player;
  const alt = (player.attributAbzuege ?? []).find((z) => z.ref === ref && z.quelle === quelle);
  const stats = { ...player.attributeSheetStats } as Record<string, number>;
  const gebucht: Werte = {};
  let geaendert = false;
  const attribute = new Set([...Object.keys(alt?.werte ?? {}), ...Object.keys(ziel)]) as Set<PlayerGeneratorAttributeName>;
  for (const a of attribute) {
    const jetzt = stats[a];
    if (typeof jetzt !== "number") continue;
    const vorher = alt?.werte[a] ?? 0;
    const nachher = rund(Math.max(0, Math.min(ziel[a] ?? 0, jetzt + vorher - BODEN)));
    if (nachher !== vorher) {
      stats[a] = rund(jetzt + vorher - nachher);
      geaendert = true;
    }
    if (nachher > 0) gebucht[a] = nachher;
  }
  if (!geaendert) return player;
  const rest = (player.attributAbzuege ?? []).filter((z) => !(z.ref === ref && z.quelle === quelle));
  const konto = Object.keys(gebucht).length > 0 ? [...rest, { quelle, ref, werte: gebucht }] : rest;
  const naechster: Player = { ...player, attributeSheetStats: stats as unknown as Player["attributeSheetStats"] };
  if (konto.length > 0) naechster.attributAbzuege = konto;
  else delete naechster.attributAbzuege;
  return naechster;
}

/** Alle Zeilen einer Quelle zurückgeben (Rückweg). */
export function gibAbzuegeZurueck(player: Player, quelle: AttributAbzugRecord["quelle"]): Player {
  return (player.attributAbzuege ?? []).filter((z) => z.quelle === quelle).reduce((p, z) => setzeAttributAbzug(p, quelle, z.ref, {}), player);
}
