import Link from "next/link";
import { AppShell } from "@/components/shell/AppShell";
import { MorningSettingsForm } from "@/components/report/MorningSettingsForm";
import { MorningChecklist, type DoneItem } from "@/components/report/MorningChecklist";
import "@/components/orders/bestellungen.css";
import "@/components/report/heute.css";
import { prisma } from "@/lib/db/client";
import { dayKey } from "@/lib/orders/days";
import { KIND_LABEL, KIND_ORDER, type MorningEntry } from "@/lib/report/morning";
import { liveMorningReport } from "@/lib/report/load";
import { loadLastReport, loadMorningDone, loadMorningSettings } from "@/lib/report/store";

export const dynamic = "force-dynamic";

const dmy = (d: string) => `${d.slice(8, 10)}.${d.slice(5, 7)}.${d.slice(0, 4)}`;

function PlainEntries({ entries }: { entries: MorningEntry[] }) {
  return (
    <>
      {KIND_ORDER.map((kind) => {
        const list = entries.filter((e) => e.kind === kind);
        if (list.length === 0) return null;
        return (
          <div key={kind} className="heute-group">
            <h4>{KIND_LABEL[kind]}</h4>
            <ul className="heute-list">
              {list.map((e) => (
                <li key={e.key}>
                  <Link href={e.href}>{e.title}</Link>
                  <span className="bst-sub">{e.detail}</span>
                </li>
              ))}
            </ul>
          </div>
        );
      })}
    </>
  );
}

export default async function Page() {
  const today = dayKey(new Date().toISOString());
  const [settings, last, live, doneMap] = await Promise.all([loadMorningSettings(prisma), loadLastReport(prisma), liveMorningReport(prisma).catch(() => null), loadMorningDone(prisma, today).catch(() => ({}))]);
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
          <h3>Letzter Bericht{last ? ` · ${dmy(last.day)}` : ""}</h3>
          {last ? (
            <>
              <p className="heute-summary">{last.summary}</p>
              {last.entries.length > 0 && !last.pushed && <p className="bst-sub">Kein Handy erreicht (keine Anmeldung für Meldungen).</p>}
              {last.entries.length > 0 && (
                <details>
                  <summary>So stand es im Bericht ({last.entries.length})</summary>
                  <PlainEntries entries={last.entries} />
                </details>
              )}
            </>
          ) : (
            <p className="bst-sub">Noch kein Bericht verschickt. Der erste kommt zur eingestellten Stunde ({String(settings.hour).padStart(2, "0")}:00 Uhr).</p>
          )}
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
