import type { PrismaClient } from "@prisma/client";
import { laufBeginnt, laufEndet } from "../speicher/verlauf";
import { LAUF_NAMEN } from "./lauf-namen";
import { sendPushToAll, type PushMessage } from "../push/send";

/**
 * Protokoll der Hintergrundläufe (Chris 18.12.2026): Vorher verschluckten viele Takte ihre Fehler (`.catch(() => undefined)`),
 * ein ausgefallener Lauf fiel erst Tage später auf. Jetzt schreibt jeder Lauf eine Zeile (Name, Start, Dauer, Ergebnis, Fehler);
 * zwei Fehler in Folge desselben Laufs lösen eine Meldung aufs Handy aus. Das Protokoll selbst darf nie einen Lauf kippen.
 */

/** Wie viele Tage das Protokoll aufbewahrt wird. */
export const LAUF_AUFBEWAHRUNG_TAGE = 30;
/** So viele Fehler in Folge lösen die Meldung aus. */
export const FEHLER_IN_FOLGE_MELDUNG = 2;
/** Fehlertexte werden gekürzt, damit eine HTML-Fehlerseite die Tabelle nicht sprengt. */
export const FEHLER_MAX_ZEICHEN = 600;

export interface LaufZeile {
  ok: boolean;
}

/**
 * Meldung fällig? `neuesteZuerst` = die letzten Läufe desselben Namens, der neueste zuerst. Genau beim Übergang zu zwei Fehlern in Folge
 * (die Zeile davor war in Ordnung oder gibt es nicht), damit ein dauerhaft kaputter Lauf nicht jede Stunde meldet.
 */
export function meldungFaellig(neuesteZuerst: LaufZeile[], n = FEHLER_IN_FOLGE_MELDUNG): boolean {
  if (neuesteZuerst.length < n) return false;
  for (let i = 0; i < n; i++) if (neuesteZuerst[i].ok) return false;
  const davor = neuesteZuerst[n];
  return davor === undefined || davor.ok;
}

export function fehlerText(e: unknown): string {
  const t = e instanceof Error ? e.message : String(e);
  const flach = t.replace(/\s+/g, " ").trim();
  return flach.length > FEHLER_MAX_ZEICHEN ? `${flach.slice(0, FEHLER_MAX_ZEICHEN)} …` : flach || "unbekannter Fehler";
}

type Sender = Parameters<typeof sendPushToAll>[2];

export interface LaufOptionen<T> {
  /** Kurzsatz zum Ergebnis, steht in der Tabelle. */
  ergebnis?: (r: T) => string | null | undefined;
  /** true = der Takt hatte nichts zu tun (nicht fällig, nicht verbunden); dann kommt bei Erfolg keine Zeile ins Protokoll. Fehler werden immer eingetragen. */
  nichtsGetan?: (r: T) => boolean;
  /** Gibt ein Lauf ohne Ausnahme einen Fehler zurück (`ok: false`), steht hier sein Text; dann zählt der Lauf als Fehler. */
  fehlerAus?: (r: T) => string | null | undefined;
  /** Nur für Tests. */
  send?: Sender;
  jetzt?: () => Date;
}

/** Schreibt eine fertige Zeile, räumt auf und meldet bei zwei Fehlern in Folge. Wirft nie. */
export async function laufEintragen(
  prisma: PrismaClient,
  name: string,
  z: { startedAt: Date; dauerMs: number; ok: boolean; ergebnis?: string | null; fehler?: string | null },
  send?: Sender
): Promise<void> {
  try {
    await prisma.hintergrundlauf.create({
      data: { name, startedAt: z.startedAt, dauerMs: Math.max(0, Math.round(z.dauerMs)), ok: z.ok, ergebnis: z.ergebnis ?? null, fehler: z.fehler ?? null },
    });
    await prisma.hintergrundlauf.deleteMany({ where: { startedAt: { lt: new Date(Date.now() - LAUF_AUFBEWAHRUNG_TAGE * 86_400_000) } } });
    if (z.ok) return;
    const letzte = await prisma.hintergrundlauf.findMany({ where: { name }, orderBy: { startedAt: "desc" }, take: FEHLER_IN_FOLGE_MELDUNG + 1, select: { ok: true } });
    if (!meldungFaellig(letzte)) return;
    const msg: PushMessage = {
      title: `LEC: ${LAUF_NAMEN[name] ?? name} schlägt fehl`,
      body: `${FEHLER_IN_FOLGE_MELDUNG} Läufe in Folge: ${(z.fehler ?? "Fehler").slice(0, 140)}`,
      url: "/einstellungen/protokoll",
      tag: `lauf-${name}`,
    };
    await sendPushToAll(prisma, msg, send);
  } catch (e) {
    console.error(`[protokoll] ${name} konnte nicht protokolliert werden:`, e);
  }
}

/**
 * Führt einen Lauf aus und protokolliert ihn. Wirft nie: ein Fehler wird eingetragen, ins Server-Log geschrieben und als `undefined` zurückgegeben.
 */
export async function protokolliere<T>(prisma: PrismaClient, name: string, fn: () => Promise<T>, opt: LaufOptionen<T> = {}): Promise<T | undefined> {
  const jetzt = opt.jetzt ?? (() => new Date());
  const startedAt = jetzt();
  // Speicher je Lauf mitschreiben (src/lib/speicher/verlauf.ts), unabhängig davon, ob der Lauf ins Protokoll kommt.
  laufBeginnt(name);
  try {
    const r = await fn().finally(() => laufEndet(name));
    const weich = opt.fehlerAus?.(r);
    if (weich) {
      console.error(`[${name}] Lauf meldet Fehler:`, weich);
      await laufEintragen(prisma, name, { startedAt, dauerMs: jetzt().getTime() - startedAt.getTime(), ok: false, fehler: fehlerText(weich) }, opt.send);
      return r;
    }
    if (opt.nichtsGetan?.(r)) return r;
    await laufEintragen(prisma, name, { startedAt, dauerMs: jetzt().getTime() - startedAt.getTime(), ok: true, ergebnis: opt.ergebnis?.(r) ?? null }, opt.send);
    return r;
  } catch (e) {
    console.error(`[${name}] Lauf fehlgeschlagen:`, e);
    await laufEintragen(prisma, name, { startedAt, dauerMs: jetzt().getTime() - startedAt.getTime(), ok: false, fehler: fehlerText(e) }, opt.send);
    return undefined;
  }
}
