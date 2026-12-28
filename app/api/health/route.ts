export const dynamic = "force-dynamic";

import { freemem, totalmem } from "node:os";
import { getHeapStatistics } from "node:v8";

import { NextResponse } from "next/server";

import { APP_BUILD_DATE, APP_BUILD_SHA_SHORT } from "@/lib/app-version";
import { isAuthEnabled } from "@/lib/auth/config";
import { getSessionUser } from "@/lib/auth/session";
import { draftVorrechnungStand } from "@/lib/draft/draft-vorrechnen-stand";
import { getDatabase, getDatabasePath } from "@/lib/persistence/sqlite";
import { speicherStandFuer } from "@/lib/persistence/speicher-stand";
import { spielstandSchutzStand } from "@/lib/persistence/spielstand-schutz";
import { letzterAbschluss } from "@/lib/season/abschluss-verlauf";
import { marktVorratStand } from "@/lib/season/markt-vorrat-stand";
import { koopSchreibkonfliktAntwort } from "@/lib/persistence/koop-schreibkonflikt-antwort";
import { leseSelftestStatusOhneZuWarten } from "@/lib/battle/arena-chromium-selftest";

const inGb = (bytes: number) => Math.round((bytes / 1024 ** 3) * 10) / 10;

function arbeitsspeicherStand() {
  const heap = getHeapStatistics();
  return {
    freiGb: inGb(freemem()),
    gesamtGb: inGb(totalmem()),
    heapGrenzeMb: Math.round(heap.heap_size_limit / 1024 ** 2),
    heapBelegtMb: Math.round(heap.used_heap_size / 1024 ** 2),
  };
}

export async function GET() {
  try {
    const database = getDatabase();
    const activeSave = database
      .prepare("SELECT save_id FROM saves WHERE status = 'active' ORDER BY updated_at DESC LIMIT 1")
      .get() as { save_id: string } | undefined;

    // OPUS-AUFLAGE (Plan `docs/design/battle-arena-auto-run-anbindung-plan-16-10.md` Abschnitt 9,
    // Punkt 3): `/api/health` darf NICHT bei jedem Aufruf Chromium starten. Der Selbsttest laeuft
    // genau EINMAL fuer die Lebensdauer dieses Node-Prozesses (gecacht in
    // `lib/battle/arena-chromium-selftest.ts`) — jeder weitere Aufruf dieser Route liest nur den
    // Cache bzw. haengt sich an den schon laufenden ersten Test an, startet aber NIE einen
    // zweiten Browser.
    //
    // OPUS-REVIEW (Merge-Bedingung "Kleinigkeit"): NICHT mehr `await` -- der Selbsttest laeuft seit
    // PR 3 unter dem globalen Chromium-Semaphor (`arena-chromium-semaphor.ts`) und kann deshalb
    // hinter einem echten, gerade laufenden Arena-Vorlauf warten (bis zu dessen Gesamt-Timeout,
    // s. `arena-headless-runner.ts` B2). Ein `await` hier wuerde `/api/health` fuer diese ganze
    // Zeit blockieren -- genau der Healthcheck, der am dringendsten SOFORT antworten soll, wenn
    // der Server gerade unter Last steht. `leseSelftestStatusOhneZuWarten()` stoesst den
    // Selbsttest bei Bedarf an, wartet aber nie: solange er (noch) laeuft, antwortet diese Route
    // sofort mit `arenaChromium: "pruefe"`, kein Hinweis auf einen Fehler.
    const arenaChromium = leseSelftestStatusOhneZuWarten();

    // Die Kennung des aktiven Spielstands nur für Angemeldete (und den Prüfer); der Healthcheck selbst bleibt frei.
    const darfKennungSehen = !isAuthEnabled() || Boolean(await getSessionUser());

    return NextResponse.json({
      ok: true,
      generatedAt: new Date().toISOString(),
      // Build-Stempel (Image-Build-Arg NEXT_PUBLIC_OLY_BUILD_SHA / _DATE): damit man von aussen sieht, welcher
      // Commit laeuft (scripts/pruefe-server-stand.ts). Ohne Stempel (alter oder lokaler Build) null.
      commit: APP_BUILD_SHA_SHORT,
      gebautAm: APP_BUILD_DATE,
      database: {
        ok: true,
        activeSaveId: darfKennungSehen ? (activeSave?.save_id ?? null) : null,
      },
      // Freier Platz auf dem Laufwerk des Spielstands (13.12.). `ok` oben bleibt bewusst true, auch wenn es knapp
      // wird: der Healthcheck soll den Container nicht neu starten lassen, nur warnen. Der Live-Save-Waechter
      // (.github/workflows/live-save-waechter.yml) wertet `speicher.knapp` aus und schlaegt rot an.
      speicher: speicherStandFuer(getDatabasePath()),
      // Arbeitsspeicher und letzter Spieltagsabschluss (23.12.): von außen sichtbar, ob der Abschluss im Nebenlauf greift.
      // `freemem` ist derselbe Wert, an dem der Nebenlauf seine Speichergrenze prüft.
      arbeitsspeicher: arbeitsspeicherStand(),
      // Vorrechnen im Draft (24.12.): nur Zähler seit dem Start des Prozesses.
      draftVorrechnung: { ...draftVorrechnungStand },
      // Marktrunden im Vorrat (28.12.): nur Zähler und Speicherzahlen seit dem Start des Prozesses.
      marktVorrat: { ...marktVorratStand },
      letzterAbschluss: letzterAbschluss(),
      // Spielstand-Schutz (24.12.): Stufe und Faelle aus dem Protokoll neben der Datenbank.
      spielstandSchutz: spielstandSchutzStand(),
      arenaChromium: "status" in arenaChromium ? "pruefe" : arenaChromium.ok ? "ok" : "fehlt",
      arenaChromiumDetail: "status" in arenaChromium ? null : arenaChromium.detail,
    });
  } catch (error) {
    const koopKonflikt = koopSchreibkonfliktAntwort(error);
    if (koopKonflikt) return koopKonflikt;
    return NextResponse.json(
      {
        ok: false,
        generatedAt: new Date().toISOString(),
        error: error instanceof Error ? error.message : "Unknown healthcheck error.",
      },
      { status: 500 },
    );
  }
}

