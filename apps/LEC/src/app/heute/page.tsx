import Link from "next/link";
import { AppShell } from "@/components/shell/AppShell";
import { MorningSettingsForm } from "@/components/report/MorningSettingsForm";
import "@/components/orders/bestellungen.css";
import "@/components/report/heute.css";
import { prisma } from "@/lib/db/client";
import { KIND_LABEL, type EntryKind, type MorningEntry } from "@/lib/report/morning";
import { liveMorningReport } from "@/lib/report/load";
import { loadLastReport, loadMorningSettings } from "@/lib/report/store";

export const dynamic = "force-dynamic";

const KIND_ORDER: EntryKind[] = ["steuer", "kalender", "renner", "markt", "test", "kampagne"];
const dmy = (d: string) => `${d.slice(8, 10)}.${d.slice(5, 7)}.${d.slice(0, 4)}`;

function Entries({ entries }: { entries: MorningEntry[] }) {
  if (entries.length === 0) return <p className="bst-sub">Nichts Neues.</p>;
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
  const [settings, last, live] = await Promise.all([loadMorningSettings(prisma), loadLastReport(prisma), liveMorningReport(prisma).catch(() => null)]);
  return (
    <AppShell title="Heute" subtitle="Was am Morgen ansteht: ein Bericht statt vieler Meldungen aufs Handy">
      <div className="bst heute">
        <section className="bst-card">
          <h3>Einstellungen</h3>
          <MorningSettingsForm hour={settings.hour} marketAlertsInReport={settings.marketAlertsInReport} />
          <p className="bst-foot">Neue Bestellungen melden sich weiterhin einzeln. Ohne Einträge schickt LEC keinen Bericht.</p>
        </section>

        <section className="bst-card">
          <h3>Letzter Bericht{last ? ` · ${dmy(last.day)}` : ""}</h3>
          {last ? (
            <>
              <p className="heute-summary">{last.summary}</p>
              {last.entries.length > 0 && !last.pushed && <p className="bst-sub">Kein Handy erreicht (keine Anmeldung für Meldungen).</p>}
              <Entries entries={last.entries} />
            </>
          ) : (
            <p className="bst-sub">Noch kein Bericht verschickt. Der erste kommt zur eingestellten Stunde ({String(settings.hour).padStart(2, "0")}:00 Uhr).</p>
          )}
        </section>

        <section className="bst-card">
          <h3>Stand jetzt</h3>
          {live ? (
            <>
              <p className="heute-summary">{live.summary}</p>
              <Entries entries={live.entries} />
              <p className="bst-foot">Dieselbe Rechnung wie der Bericht, nur ohne „schon gemeldet“: Renner, die noch ausverkauft sind, stehen hier, auch wenn sie diese Woche schon im Bericht waren.</p>
            </>
          ) : (
            <p className="bst-sub">Die Berechnung ist gerade nicht möglich.</p>
          )}
        </section>
      </div>
    </AppShell>
  );
}
