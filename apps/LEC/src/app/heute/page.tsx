import Link from "next/link";
import { AppShell } from "@/components/shell/AppShell";
import { MorningSettingsForm } from "@/components/report/MorningSettingsForm";
import { MorningChecklist, type DoneItem } from "@/components/report/MorningChecklist";
import { CalendarEditor } from "@/components/report/CalendarEditor";
import "@/components/orders/bestellungen.css";
import "@/components/report/heute.css";
import { prisma } from "@/lib/db/client";
import { dayKey } from "@/lib/orders/days";
import { liveMorningReport } from "@/lib/report/load";
import { loadLastReport, loadMorningCalendar, loadMorningDone, loadMorningSettings } from "@/lib/report/store";

export const dynamic = "force-dynamic";

const dmy = (d: string) => `${d.slice(8, 10)}.${d.slice(5, 7)}.${d.slice(0, 4)}`;

export default async function Page() {
  const today = dayKey(new Date().toISOString());
  const [settings, last, live, doneMap, calendar] = await Promise.all([loadMorningSettings(prisma), loadLastReport(prisma), liveMorningReport(prisma).catch(() => null), loadMorningDone(prisma, today).catch(() => ({})), loadMorningCalendar(prisma).catch(() => [])]);
  const done: DoneItem[] = Object.entries(doneMap)
    .filter(([, d]) => d.day >= new Date(Date.parse(`${today}T12:00:00Z`) - 14 * 86_400_000).toISOString().slice(0, 10))
    .map(([key, d]) => ({ key, ...d }))
    .sort((a, b) => b.day.localeCompare(a.day) || a.title.localeCompare(b.title, "de"));
  return (
    <AppShell title="Heute" subtitle="Was ansteht: ein Bericht am Morgen statt vieler Meldungen aufs Handy">
      <div className="bst heute">
        <section className="bst-card">
          <h3>Heute zu tun</h3>
          {live ? (
            <>
              <p className="heute-summary">{live.summary}</p>
              <MorningChecklist entries={live.entries} done={done} today={today} />
              <p className="bst-foot">Steuer, Termine und fertige Tests bleiben offen, bis du sie abhakst. Renner, Marktwerte und der Kampagnenbericht kommen nach dem Abhaken wieder, wenn die Lage nach der Ruhezeit noch besteht. Eine Voranmeldung abhaken heißt: abgegeben.</p>
            </>
          ) : (
            <p className="bst-sub">Die Berechnung ist gerade nicht möglich.</p>
          )}
        </section>

        <section className="bst-card heute-last">
          <h3>Letzter Bericht</h3>
          {last ? (
            <p className="heute-summary">
              Verschickt am {dmy(last.day)}{last.at ? ` um ${new Intl.DateTimeFormat("de-DE", { timeZone: "Europe/Berlin", hour: "2-digit", minute: "2-digit" }).format(new Date(last.at))} Uhr` : ""} · {last.entries.length === 0 ? "nichts offen, kein Handy benachrichtigt" : last.pushed ? "Handy erreicht: ja" : "Handy erreicht: nein (keine Anmeldung für Meldungen)"}
            </p>
          ) : (
            <p className="bst-sub">Noch kein Bericht verschickt. Der erste kommt zur eingestellten Stunde ({String(settings.hour).padStart(2, "0")}:00 Uhr).</p>
          )}
        </section>

        <section className="bst-card">
          <h3>Termine</h3>
          <CalendarEditor items={calendar} today={today} />
          <p className="bst-foot">Am Tag des Termins steht er im Morgenbericht und auf dieser Seite, bis du ihn abhakst. Fehlt dir ein Termin, trag ihn hier ein; gelöschte Vorgabe-Termine kommen nicht zurück.</p>
        </section>

        <section className="bst-card">
          <h3>Einstellungen</h3>
          <MorningSettingsForm hour={settings.hour} marketAlertsInReport={settings.marketAlertsInReport} />
          <p className="bst-foot">Neue Bestellungen melden sich weiterhin einzeln. Ohne offene Einträge schickt LEC keinen Bericht.</p>
        </section>
      </div>
    </AppShell>
  );
}
