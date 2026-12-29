import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/db/client";
import { deleteDoc, getDoc, listCollection, RankingStoreError, setDoc, updateDoc } from "@/lib/ranking/store";
import { alleFilme } from "@/lib/ranking/filme";
import { filmAusClaude, filmeEigeneListe } from "@/lib/ranking/filmeEigen";
import { steamIdAus } from "@/lib/ranking/forecast";
import { BIBLIOTHEK_PFAD, RAMONA_BIB_PFAD } from "@/lib/ranking/bibliothek";
import { abendeAnwenden, fcPruefungAnwenden, koopStartAnwenden, CHAT_WISSEN_PFAD, chatWissenAnwenden, claudePatch, exportSpiel, MAX_UPDATES, tokenGleich, ZUGANG_PFAD } from "@/lib/ranking/zugang";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Game Ranking: Zugang für Claude über den geheimen Link (?t=…), den Chris im Profil erzeugt.
 * Öffentlicher Pfad in der Middleware, geschützt allein durch den Schlüssel.
 * GET  → { spiele, profil }  (lesen)
 * POST { updates: [{ id, claude?, report?, merkmale?, steam?, … }] } → nur Claude-Felder (siehe CLAUDE_FELDER).
 * POST { chatWissen: { upsert: [...], entfernen: [id] } } → Chat-Wissen (meta/chatwissen), siehe zugang.ts.
 * POST { filme: [{ id | titel(+jahr, typ:"s"), chris?, ramona?, watchlist? }] } → Filme: Noten 1 bis 10 (null löscht) für Chris und Ramona, Watchlist (Reiter „Filme“, siehe filmeEigen.ts).
 * POST { steamId: "<Profil-Link, Wishlist-Link oder Steam-ID>" } → nur meta/profil.steamId (Chris 06.12.2026: Wishlist für
 *   Forecast und Widget; er hatte Claude seinen Wishlist-Link gegeben). Sonst bleibt das Profil für den Link gesperrt.
 */
async function pruefe(req: NextRequest): Promise<boolean> {
  const t = req.nextUrl.searchParams.get("t") ?? "";
  const z = await getDoc(prisma, ZUGANG_PFAD);
  if (!z || !tokenGleich(z.data.token, t)) return false;
  await updateDoc(prisma, ZUGANG_PFAD, { letzterZugriff: new Date().toISOString() }).catch(() => undefined);
  return true;
}

const NICHT_DA = () => NextResponse.json({ error: "Link ungültig oder abgeschaltet" }, { status: 404 });

export async function GET(req: NextRequest) {
  if (!(await pruefe(req))) return NICHT_DA();
  const [spiele, profil, forecast, koop, chatWissen, bib, abende, bibR, filmeEigen, fcPr, nachspiel, koopStart] = await Promise.all([
    listCollection(prisma, "spiele", { limit: 5000 }),
    getDoc(prisma, "meta/profil"),
    listCollection(prisma, "forecast", { limit: 5000 }),
    listCollection(prisma, "koopentscheid", { limit: 5000 }),
    getDoc(prisma, CHAT_WISSEN_PFAD),
    getDoc(prisma, BIBLIOTHEK_PFAD),
    listCollection(prisma, "abende", { limit: 300 }),
    getDoc(prisma, RAMONA_BIB_PFAD),
    filmeEigeneListe(prisma),
    listCollection(prisma, "fcpruefung", { limit: 600 }),
    listCollection(prisma, "nachspiel", { limit: 600 }),
    listCollection(prisma, "koopstart", { limit: 600 }),
  ]);
  const p = profil?.data ?? {};
  return NextResponse.json({
    spiele: spiele.map(exportSpiel),
    profil: { notizen: p.notizen ?? "", vorlieben: p.vorlieben ?? [], dealbreaker: p.dealbreaker ?? [], gewichte: p.gewichte ?? null },
    /** Chris' Entscheidungen im Game Forecast (angenommen / abgelehnt mit Grund), zum Lernen. */
    forecast: forecast.map((d) => ({ appid: d.id, ...d.data })),
    /** Koop-Entscheidungen für Chris und Ramona (vorgemerkt / abgehakt / abgelehnt, mit wer, Gründen und Stör-Tags). */
    koop: koop.map((d) => ({ appid: d.id, ...d.data })),
    /** Aussagen aus dem Projektchat (Claude-eigen, schreibbar), getrennt nach wer = chris | ramona | beide. */
    chatWissen: chatWissen?.data.eintraege ?? [],
    /** Eigene Filmnoten und Watchlist-Änderungen (chris, ramona, w); der IMDb-Startbestand liegt in filme.json. */
    filme: filmeEigen,
    /** Chris' echte Steam-Bibliothek: spiele = [appid, Name, Minuten gespielt, zuletzt gespielt]. Vor jedem Tipp prüfen. */
    bibliothek: bib ? { stand: bib.data.stand ?? null, status: bib.data.status ?? null, anzahl: bib.data.anzahl ?? 0, spiele: bib.data.spiele ?? [] } : null,
    /** Ramonas Steam-Bibliothek, gleiches Format; null, solange ihr Profil nicht hinterlegt ist. Nur für Koop-Tipps, nie ins Ranking. */
    bibliothekRamona: bibR ? { stand: bibR.data.stand ?? null, status: bibR.data.status ?? null, anzahl: bibR.data.anzahl ?? 0, spiele: bibR.data.spiele ?? [] } : null,
    /** Forecast-Prüfung des Nachtlaufs je Spiel (appid, delta, punkte, datum), von der Seite in „Passt zu Chris“ eingerechnet. */
    fcPruefung: fcPr.map((d) => d.data),
    /** Antworten auf „Wie war's?“ nach dem Spielen (appid, urteil mag|gemischt|stoert, gruende, name, datum); übersprungene tragen uebersprungen. */
    nachspiel: nachspiel.map((d) => ({ appid: d.id, ...d.data })),
    /** Koop-Startpaket je Spiel (figur für Ramona, vorbereitung, minuten, controller, hinweis, datum), von der Seite am Koop-Tipp gezeigt. */
    koopStart: koopStart.map((d) => d.data),
    /** Spieleabende (geplant, gespielt, verworfen) mit Vorbereitung und Urteil danach. */
    abende: abende.map((d) => ({ id: d.id, ...d.data })),
  });
}

export async function POST(req: NextRequest) {
  if (!(await pruefe(req))) return NICHT_DA();
  const body = (await req.json().catch(() => null)) as { updates?: unknown; steamId?: unknown; chatWissen?: unknown; filme?: unknown; abende?: unknown } | null;
  if (body && "filme" in body) {
    const liste = Array.isArray(body.filme) ? body.filme : null;
    if (!liste || liste.length === 0 || liste.length > 50) return NextResponse.json({ error: "filme: 1 bis 50 Einträge" }, { status: 400 });
    const bekannt = new Set((await alleFilme(prisma)).map((f) => f.id));
    const ergebnis = [];
    for (const e of liste) ergebnis.push(await filmAusClaude(prisma, e, bekannt).catch((x: Error) => ({ ok: false as const, grund: x.message })));
    return NextResponse.json({ ok: ergebnis.filter((r) => r.ok).length, ergebnis });
  }
  if (body && "chatWissen" in body) {
    const aktuell = await getDoc(prisma, CHAT_WISSEN_PFAD);
    const neu = chatWissenAnwenden(aktuell?.data, body.chatWissen);
    if (!neu) return NextResponse.json({ error: "chatWissen: nichts Gültiges oder zu viele Einträge" }, { status: 400 });
    if (aktuell) await updateDoc(prisma, CHAT_WISSEN_PFAD, neu);
    else await setDoc(prisma, CHAT_WISSEN_PFAD, neu);
    return NextResponse.json({ ok: neu.eintraege.length, fehler: [] });
  }
  if (body && "koopStart" in body) {
    const a = koopStartAnwenden(body.koopStart);
    if (!a) return NextResponse.json({ error: "koopStart: nichts Gültiges (appid und figur oder vorbereitung nötig)" }, { status: 400 });
    for (const e of a.upsert) await setDoc(prisma, `koopstart/${e.appid}`, e);
    return NextResponse.json({ ok: a.upsert.length });
  }
  if (body && "fcPruefung" in body) {
    const a = fcPruefungAnwenden(body.fcPruefung);
    if (!a) return NextResponse.json({ error: "fcPruefung: nichts Gültiges (appid und delta nötig)" }, { status: 400 });
    for (const e of a.upsert) await setDoc(prisma, `fcpruefung/${e.appid}`, e);
    return NextResponse.json({ ok: a.upsert.length });
  }
  if (body && "abende" in body) {
    const a = abendeAnwenden(body.abende);
    if (!a) return NextResponse.json({ error: "abende: nichts Gültiges (id und spiel nötig)" }, { status: 400 });
    for (const e of a.upsert) {
      const alt = await getDoc(prisma, `abende/${e.id}`);
      if (alt) await updateDoc(prisma, `abende/${e.id}`, e);
      else await setDoc(prisma, `abende/${e.id}`, e);
    }
    for (const id of a.entfernen) await deleteDoc(prisma, `abende/${id}`).catch(() => undefined);
    return NextResponse.json({ ok: a.upsert.length, entfernt: a.entfernen.length });
  }
  if (body && "steamId" in body) {
    const eingabe = typeof body.steamId === "string" ? body.steamId.trim().slice(0, 300) : "";
    if (!steamIdAus(eingabe)) return NextResponse.json({ error: "steamId: Profil-Link, Wishlist-Link oder Steam-ID" }, { status: 400 });
    const profil = await getDoc(prisma, "meta/profil");
    if (profil) await updateDoc(prisma, "meta/profil", { steamId: eingabe });
    else await setDoc(prisma, "meta/profil", { steamId: eingabe });
    return NextResponse.json({ ok: true, steamId: eingabe });
  }
  const updates = Array.isArray(body?.updates) ? body.updates : null;
  if (!updates || updates.length === 0 || updates.length > MAX_UPDATES)
    return NextResponse.json({ error: `updates: 1 bis ${MAX_UPDATES} Einträge` }, { status: 400 });
  const fehler: { id: unknown; grund: string }[] = [];
  let ok = 0;
  for (const u of updates) {
    const id = (u as { id?: unknown })?.id;
    const aktuell = typeof id === "string" ? await getDoc(prisma, `spiele/${id}`).catch(() => null) : null;
    const patch = claudePatch(u, aktuell?.data ?? null);
    if (typeof id !== "string" || !patch) {
      fehler.push({ id: id ?? null, grund: "keine id oder keine erlaubten Felder" });
      continue;
    }
    try {
      await updateDoc(prisma, `spiele/${id}`, patch);
      ok++;
    } catch (e) {
      fehler.push({ id, grund: e instanceof RankingStoreError ? e.message : "Fehler beim Speichern" });
    }
  }
  return NextResponse.json({ ok, fehler });
}
