import { AppShell } from "@/components/shell/AppShell";
import "@/components/orders/bestellungen.css";
import "@/components/tax/tax.css";
import { prisma } from "@/lib/db/client";
import { ladeAbgleichStand, ladeBestandOhneAngebot } from "@/lib/ebay/angeboteAbgleich";
import { ladeLagerwertVerlauf } from "@/lib/ebay/lagerwertVerlauf";
import { AbgleichKnopf } from "@/components/ebay/AbgleichKnopf";

export const dynamic = "force-dynamic";

const eur = (v: number | null) => (v == null ? "–" : `${v.toFixed(2).replace(".", ",")} €`);
const zeit = (iso: string | null) => (iso ? new Date(iso).toLocaleString("de-DE", { timeZone: "Europe/Berlin", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "nie");
const datum = (d: Date | null) => (d ? d.toLocaleDateString("de-DE", { timeZone: "Europe/Berlin" }) : "–");
const angebot = (id: string) => `https://www.ebay.de/itm/${id}`;

export default async function Page() {
  const [stand, ohne, verlauf] = await Promise.all([ladeAbgleichStand(prisma), ladeBestandOhneAngebot(prisma), ladeLagerwertVerlauf(prisma)]);
  const lager = [...verlauf].reverse();
  return (
    <AppShell title="eBay-Abgleich" subtitle="Aktive Angebote, Preise und Angebotsnummern direkt aus eBay (nur lesen; stündlich und auf Knopfdruck).">
      <div className="bst tax bst-breit">
        <section className="bst-card">
          <h3>Letzter Abgleich</h3>
          <p className="bst-sub">
            Erfolgreich: {zeit(stand.lastOkAt)} · letzter Versuch: {zeit(stand.lastAttemptAt)}
            {stand.lastError ? <span style={{ color: "var(--bad, #f85149)" }}> · Fehler: {stand.lastError}</span> : null}
          </p>
          <p>
            {stand.angebote} aktive Angebote bei eBay, davon {stand.zugeordnet} einem Artikel zugeordnet · {stand.preiseGeaendert} Preise geändert ·{" "}
            {stand.nummernKorrigiert} Angebotsnummern korrigiert · {stand.beendet} Artikel mit nicht mehr aktiver Nummer
          </p>
          <AbgleichKnopf />
        </section>

        <section className="bst-card">
          <h3>Lagerwert der aktiven Angebote ({lager.length} Messpunkte)</h3>
          <p className="bst-sub">
            Einmal je Woche (Montag, Berliner Zeit) festgehalten, aus denselben eBay-Daten wie der Abgleich: Angebote, Gesamt (Preis × Menge, wie im eBay-Cockpit) und Stückzahl. Nichts wird gelöscht.
          </p>
          <div className="tax-scroll">
            <table className="tax-table">
              <thead>
                <tr>
                  <th>Zeit</th>
                  <th>Quelle</th>
                  <th className="num">Angebote</th>
                  <th className="num">Gesamt</th>
                  <th className="num">Stück</th>
                  <th className="num">Änderung zur Vorwoche</th>
                </tr>
              </thead>
              <tbody>
                {lager.map((p, i) => {
                  const vor = lager[i + 1];
                  const diff = vor ? p.gesamt - vor.gesamt : null;
                  return (
                    <tr key={p.at}>
                      <td>{zeit(p.at)}</td>
                      <td>{p.quelle === "auto" ? "automatisch" : "von Hand"}{p.notiz ? ` (${p.notiz})` : ""}</td>
                      <td className="num">{p.angebote}</td>
                      <td className="num">{eur(p.gesamt)}</td>
                      <td className="num">{p.stueck}</td>
                      <td className="num">{diff == null ? "–" : `${diff >= 0 ? "+" : ""}${eur(diff)}`}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        <section className="bst-card">
          <h3>Bestand ohne aktives eBay-Angebot ({ohne.length})</h3>
          <p className="bst-sub">
            Artikel im Billbee-Stamm mit Bestand, für die eBay kein aktives Angebot meldet (auch nicht unter einer anderen Nummer). Entweder neu einstellen oder das Angebot hat
            einen Titel, den LEC nicht zuordnen kann (dann steht es unten bei „Angebote ohne Artikel“). Ausgeblendete und zum Auslisten vorgemerkte zählen mit.
          </p>
          <div className="tax-scroll">
            <table className="tax-table">
              <thead>
                <tr>
                  <th>Artikel</th>
                  <th>Set-Code</th>
                  <th className="num">Bestand</th>
                  <th className="num">VK Billbee</th>
                  <th>alte eBay-Nr.</th>
                  <th>nicht aktiv seit</th>
                  <th>Hinweis</th>
                </tr>
              </thead>
              <tbody>
                {ohne.map((z) => (
                  <tr key={z.id}>
                    <td>{z.name}</td>
                    <td>{z.setCode ?? "–"}</td>
                    <td className="num">{z.bestand}</td>
                    <td className="num">{eur(z.billbeeVk)}</td>
                    <td>{z.ebayItemId ? <a href={angebot(z.ebayItemId)} target="_blank" rel="noreferrer">{z.ebayItemId}</a> : "–"}</td>
                    <td>{datum(z.ebayEndedAt)}</td>
                    <td>{[z.ausgeblendet ? "ausgeblendet" : null, z.auslistenVorgemerkt ? "Auslisten vorgemerkt" : null].filter(Boolean).join(", ") || ""}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="bst-card">
          <h3>Angebotsnummer korrigiert ({stand.wechsel.length})</h3>
          <p className="bst-sub">Die in LEC gespeicherte Nummer war nicht mehr aktiv; eBay hat dasselbe Angebot unter einer neuen Nummer.</p>
          <div className="tax-scroll">
            <table className="tax-table">
              <thead>
                <tr>
                  <th>Artikel</th>
                  <th>alt</th>
                  <th>neu</th>
                  <th>gefunden über</th>
                  <th>wann</th>
                </tr>
              </thead>
              <tbody>
                {stand.wechsel.map((w) => (
                  <tr key={`${w.articleId}:${w.neu}`}>
                    <td>{w.name}</td>
                    <td>{w.alt}</td>
                    <td>
                      <a href={angebot(w.neu)} target="_blank" rel="noreferrer">{w.neu}</a>
                    </td>
                    <td>{w.weg === "name" ? "Titel" : w.weg === "alias" ? "Namensvariante" : w.weg === "set_code" ? "Set-Code" : "Nummer"}</td>
                    <td>{zeit(w.at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="bst-card">
          <h3>Aktive Angebote ohne Artikel in LEC ({stand.ohneArtikel.length})</h3>
          <p className="bst-sub">Bei eBay aktiv, aber keinem LEC-Artikel zuzuordnen (Titel weicht ab, kein eindeutiger Set-Code oder zwei Angebote für denselben Artikel).</p>
          <div className="tax-scroll">
            <table className="tax-table">
              <thead>
                <tr>
                  <th>Titel bei eBay</th>
                  <th>Nummer</th>
                  <th className="num">Preis</th>
                  <th className="num">Menge</th>
                </tr>
              </thead>
              <tbody>
                {stand.ohneArtikel.map((l) => (
                  <tr key={l.itemId}>
                    <td>{l.title}</td>
                    <td>
                      <a href={angebot(l.itemId)} target="_blank" rel="noreferrer">{l.itemId}</a>
                    </td>
                    <td className="num">{eur(l.price)}</td>
                    <td className="num">{l.quantity ?? "–"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </AppShell>
  );
}
