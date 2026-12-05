export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";

import { meldeAutoFehler } from "@/lib/bug-report/auto-meldung";
import { resolveReporter } from "@/lib/bug-report/bug-report-reporter";
import { listBugReports, saveBugReport } from "@/lib/bug-report/bug-report-service";
import { koopSchreibkonfliktAntwort } from "@/lib/persistence/koop-schreibkonflikt-antwort";

/** Obergrenze fuer den Freitext — genug fuer eine Beschreibung, zu wenig zum Zumuellen. */
const MAX_NOTE_LENGTH = 4000;

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const note = typeof body.note === "string" ? body.note.slice(0, MAX_NOTE_LENGTH) : null;
    const viewport =
      body.viewport && typeof body.viewport === "object"
        ? {
            width: Number((body.viewport as Record<string, unknown>).width) || 0,
            height: Number((body.viewport as Record<string, unknown>).height) || 0,
          }
        : null;

    // Automatisches Browser-Protokoll: gleicher Eingang, eigener Zweig mit Filter, Entprellung und
    // Kappe. Der Absender kommt auch hier aus der Sitzung (`resolveReporter`), nie vom Client.
    if (body.quelle === "auto-browser") {
      const fehler = (body.fehler && typeof body.fehler === "object" ? body.fehler : {}) as Record<string, unknown>;
      const text = (wert: unknown, max: number) => (typeof wert === "string" ? wert.slice(0, max) : null);
      const ergebnis = await meldeAutoFehler({
        quelle: "auto-browser",
        art: text(fehler.art, 40) ?? "error",
        name: text(fehler.name, 80),
        message: text(fehler.message, 2000),
        stack: text(fehler.stack, 8000),
        url: text(body.url, 1000),
        view: text(body.view, 100),
        path: text(body.path, 300),
        tab: text(body.tab, 100),
        pageTitle: text(body.pageTitle, 300),
        userAgent: request.headers.get("user-agent"),
        viewport: viewport,
        clientTime: text(body.clientTime, 40),
      });
      return NextResponse.json({ ok: true, ...ergebnis });
    }

    const result = saveBugReport({
      note,
      view: typeof body.view === "string" ? body.view : null,
      path: typeof body.path === "string" ? body.path : null,
      tab: typeof body.tab === "string" ? body.tab : null,
      // Gedeckelt, weil der Titel aus dem Browser kommt und beliebig lang sein kann.
      pageTitle: typeof body.pageTitle === "string" ? body.pageTitle.slice(0, 300) : null,
      url: typeof body.url === "string" ? body.url : null,
      // Der Client schickt seinen User-Agent nicht mit; der Header ist die verlaessliche Quelle.
      userAgent: request.headers.get("user-agent"),
      viewport,
      clientTime: typeof body.clientTime === "string" ? body.clientTime : null,
      reporter: await resolveReporter(),
    });

    return NextResponse.json({
      ok: true,
      reportId: result.reportId,
      // Spielkontext, Seite und Melder gehen zurueck, damit die Oberflaeche zeigen kann, WAS
      // mitgeschickt wurde. Eine Meldung, bei der man nicht sieht, was rausging, vertraut man nicht.
      game: result.record.game,
      page: result.record.page,
      reporter: result.record.reporter,
      // Ob die Meldung den Rechner VERLASSEN hat. Genau daran ist die erste gescheitert: die
      // Datei lag da, gesehen hat sie nie jemand. Wer meldet, soll das sofort sehen.
      git: { pushed: result.git.pushed, unpushed: result.git.unpushed, error: result.git.error },
    });
  } catch (error) {
    const koopKonflikt = koopSchreibkonfliktAntwort(error);
    if (koopKonflikt) return koopKonflikt;
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : "bug_report_failed" },
      { status: 500 },
    );
  }
}

/** Zum Nachschauen ohne Dateizugriff: die letzten Meldungen. */
export function GET() {
  try {
    return NextResponse.json({ ok: true, reports: listBugReports() });
  } catch (error) {
    const koopKonflikt = koopSchreibkonfliktAntwort(error);
    if (koopKonflikt) return koopKonflikt;
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : "bug_report_list_failed" },
      { status: 500 },
    );
  }
}
