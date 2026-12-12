/**
 * Game Ranking (Reiter „Game Ranking“, Chris 05.12.2026): ein kleiner Dokumentenspeicher fuer die
 * Spiele-Rangliste unter public/game-ranking/. Die Seite spricht ihn ueber POST /api/ranking/db an,
 * mit denselben Verben wie vorher in der Claude-Fassung: get, list, set, update (merge).
 *
 * Pfade: gerade Segmentzahl = Dokument ("spiele/coe"), ungerade = Sammlung ("spiele").
 */
import type { PrismaClient } from "@prisma/client";

export const MAX_DOC_BYTES = 256 * 1024;
const SEGMENT = /^[A-Za-z0-9_.~:@+-]{1,200}$/;

export type Json = null | boolean | number | string | Json[] | { [k: string]: Json };
export type JsonObject = { [k: string]: Json };

function segments(path: string): string[] | null {
  if (typeof path !== "string" || path.length === 0 || path.length > 1000) return null;
  const parts = path.split("/");
  if (parts.length > 16) return null;
  for (const p of parts) if (!SEGMENT.test(p) || p === "." || p === "..") return null;
  return parts;
}

export function isDocPath(path: string): boolean {
  const s = segments(path);
  return !!s && s.length % 2 === 0;
}

export function isCollectionPath(path: string): boolean {
  const s = segments(path);
  return !!s && s.length % 2 === 1;
}

export function isPlainObject(v: unknown): v is JsonObject {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

/** Merge wie in der Claude-Fassung: Objekte werden rekursiv gemischt, alles andere (auch Listen) ersetzt. */
export function deepMerge(base: JsonObject, patch: JsonObject): JsonObject {
  const out: JsonObject = { ...base };
  for (const [k, v] of Object.entries(patch)) {
    const cur = out[k];
    out[k] = isPlainObject(v) && isPlainObject(cur) ? deepMerge(cur, v) : v;
  }
  return out;
}

export type StoredDoc = { id: string; path: string; data: JsonObject; updatedAt: string };

function toDoc(row: { path: string; data: string; updatedAt: Date }): StoredDoc {
  return { id: row.path.split("/").pop() ?? row.path, path: row.path, data: JSON.parse(row.data) as JsonObject, updatedAt: row.updatedAt.toISOString() };
}

function checkSize(data: JsonObject): string {
  const s = JSON.stringify(data);
  if (Buffer.byteLength(s, "utf8") > MAX_DOC_BYTES) throw new RankingStoreError("Dokument zu groß (max. 256 KB)");
  return s;
}

export class RankingStoreError extends Error {}

type Db = Pick<PrismaClient, "rankingDoc">;

export async function getDoc(db: Db, path: string): Promise<StoredDoc | null> {
  if (!isDocPath(path)) throw new RankingStoreError("ungültiger Dokumentpfad");
  const row = await db.rankingDoc.findUnique({ where: { path } });
  return row ? toDoc(row) : null;
}

/**
 * Direkte Kinder einer Sammlung, optional sortiert nach einem Feld der obersten Ebene (fehlende Felder zuletzt).
 * Ohne orderBy: nach Pfad (dir asc/desc) und mit LIMIT direkt in der Datenbank; das Log ("log/l<ts>") kommt so
 * ohne Vollscan in zeitlicher Reihenfolge. Die Pfad-Spanne (>= "x/" und < "x0") nutzt den Index auf path, LIKE nicht.
 */
export async function listCollection(
  db: Db,
  path: string,
  opts: { orderBy?: string; dir?: "asc" | "desc"; limit?: number } = {}
): Promise<StoredDoc[]> {
  if (!isCollectionPath(path)) throw new RankingStoreError("ungültiger Sammlungspfad");
  const depth = path.split("/").length + 1;
  const limit = Math.max(1, Math.min(5000, Math.floor(opts.limit ?? 1000)));
  const where = { path: { gte: `${path}/`, lt: `${path}0` } };
  const direkt = (r: { path: string }) => r.path.split("/").length === depth;
  if (!opts.orderBy) {
    const dir = opts.dir === "desc" ? "desc" : "asc";
    const rows = await db.rankingDoc.findMany({ where, orderBy: { path: dir }, take: limit });
    const kinder = rows.filter(direkt);
    /* Unterdokumente (z. B. spiele/x/notizen/n) haben Plätze belegt: dann doch alles lesen */
    if (rows.length < limit || kinder.length === rows.length) return kinder.map(toDoc);
    const alle = await db.rankingDoc.findMany({ where, orderBy: { path: dir } });
    return alle.filter(direkt).slice(0, limit).map(toDoc);
  }
  const rows = await db.rankingDoc.findMany({ where, orderBy: { path: "asc" } });
  let docs = rows.filter(direkt).map(toDoc);
  const f = opts.orderBy;
  const sign = opts.dir === "desc" ? -1 : 1;
  docs = docs.sort((a, b) => {
    const x = a.data[f];
    const y = b.data[f];
    if (x === undefined || x === null) return y === undefined || y === null ? 0 : 1;
    if (y === undefined || y === null) return -1;
    if (typeof x === "number" && typeof y === "number") return (x - y) * sign;
    return String(x).localeCompare(String(y)) * sign;
  });
  return docs.slice(0, limit);
}

export async function setDoc(db: Db, path: string, data: unknown): Promise<void> {
  if (!isDocPath(path)) throw new RankingStoreError("ungültiger Dokumentpfad");
  if (!isPlainObject(data)) throw new RankingStoreError("Dokument muss ein Objekt sein");
  const s = checkSize(data);
  await db.rankingDoc.upsert({ where: { path }, create: { path, data: s }, update: { data: s } });
}

export async function updateDoc(db: Db, path: string, patch: unknown): Promise<void> {
  if (!isDocPath(path)) throw new RankingStoreError("ungültiger Dokumentpfad");
  if (!isPlainObject(patch)) throw new RankingStoreError("Änderung muss ein Objekt sein");
  const cur = await db.rankingDoc.findUnique({ where: { path } });
  if (!cur) throw new RankingStoreError("Dokument existiert nicht");
  const s = checkSize(deepMerge(JSON.parse(cur.data) as JsonObject, patch));
  await db.rankingDoc.update({ where: { path }, data: { data: s } });
}

export async function deleteDoc(db: Db, path: string): Promise<void> {
  if (!isDocPath(path)) throw new RankingStoreError("ungültiger Dokumentpfad");
  await db.rankingDoc.deleteMany({ where: { path } });
}
