"use client";

import type { Startseite } from "@/lib/dashboard/startseite";
import { cleanTitle } from "@/lib/dashboard/board";
import { AGE_GROUPS, type CapitalAge } from "@/lib/dashboard/kapitalAlter";
import { formatEuro, formatEuroCents, formatPercent } from "@/lib/format";

const nameOf = (r: { nameRaw: string }) => cleanTitle(r.nameRaw).name || r.nameRaw;
const open = (id: string) => `/sortiment?artikel=${encodeURIComponent(id)}`;
const eur0 = (v: number) => `${formatEuro(v)} €`;

/** Dashboard-Bloecke "Laeuft gut", "Laeuft schlecht", "Muss weg" (UX_KONZEPT_GESAMT.md, Entscheidungen 14.11.). Jede Zeile oeffnet den Drawer. */
export function DashboardBlocks({ data }: { data: Startseite }) {
  const age = data.age;
  const moversBad = data.moversBad;
  const lh = age.groups.find((g) => g.key === "ladenhueter")!;
  const slow = age.groups.find((g) => g.key === "langsam")!;
  const maxCap = Math.max(1, age.total);

  return (
    <section className="dash-3">
      <div className="card dash-go">
        <h3>
          <span className="hdot" style={{ background: "var(--good)" }} />
          Läuft gut <span className="r" title="Verkauf in den letzten 30 Tagen, Marge nicht negativ. Sortiert nach Gewinn zum heutigen Preis: Gewinn je Stück bei heutigem VK und EK (Regeln ab 2027, mit Umsatzsteuer) mal Stück in 30 Tagen. Das ist nicht der erzielte Gewinn.">Gewinn zum heutigen Preis · Stück 30 T</span>
        </h3>
        <div className="dash-sub" title="Klassen Champion und Solide, Anteil am Umsatz der letzten 365 Tage.">
          {data.top} Artikel (Champion + Solide) tragen {formatPercent(data.topShare)} % vom Umsatz 365 T
        </div>
        <div className="movers">
          {data.good.length === 0 && <div className="bd-none">Kein Verkauf mit Gewinn in 30 Tagen.</div>}
          {data.good.map(({ r, profit }) => (
            <a className="mover" key={r.articleId} href={open(r.articleId)} title={r.nameRaw}>
              <div className="nm">{nameOf(r)}</div>
              <div className="rev">€ {formatEuroCents(profit)}</div>
              <div className="meta">
                <span>{r.qty30} Stk</span>
                <span>{r.stock > 0 ? `${r.stock} auf Lager` : "ausverkauft"}</span>
              </div>
            </a>
          ))}
        </div>
        {data.soldOutGood > 0 && (
          <a className="dash-foot" href="/sortiment?aufgabe=nachbestellen" title="Aktive Artikel mit Bestand 0, die in den letzten 90 Tagen verkauft wurden.">
            Ausverkauft, lief gut: {data.soldOutGood} →
          </a>
        )}
      </div>

      <div className="card dash-bad">
        <h3>
          <span className="hdot" style={{ background: "var(--crit)" }} />
          Läuft schlecht <span className="r" title="Verlust: DB II unter 0 in 90 Tagen, nur mit bekanntem EK. Fällt ab: Klasse laut Tempo und Momentum.">Verlust · 90 Tage</span>
        </h3>
        <div className="dash-sub">
          <a href="/sortiment?klasse=faellt_ab">{data.fallingCount} fallen ab</a> · {data.lossCount} mit Verlust · <a href="/sortiment?aufgabe=preis">{data.cheap} zu günstig</a>
        </div>
        <div className="movers">
          {moversBad.length === 0 && data.fallingCount === 0 && <div className="bd-none">Nichts Auffälliges.</div>}
          {moversBad.slice(0, 3).map((m) => (
            <a className="mover" key={m.articleId} href={open(m.articleId)} title={m.nameRaw}>
              <div className="nm">{nameOf(m)}</div>
              <div className="rev down">−€ {formatEuroCents(Math.abs(m.dbIIEuro))}</div>
              <div className="meta">
                <span>{m.qty} verkauft</span>
                <span>EK € {formatEuroCents(m.ek)}</span>
              </div>
            </a>
          ))}
          {data.falling.map((r) => (
            <a className="mover" key={r.articleId} href={open(r.articleId)} title={r.nameRaw}>
              <div className="nm">{nameOf(r)}</div>
              <div className="rev">fällt ab</div>
              <div className="meta">
                <span>{r.qty90} Stk in 90 T</span>
                <span>{r.stock} auf Lager</span>
              </div>
            </a>
          ))}
        </div>
      </div>

      <div className="card dash-gone">
        <h3>
          <span className="hdot" style={{ background: "var(--warn)" }} />
          Muss weg <span className="r" title="Kapital in aktiven Artikeln mit Bestand und bekanntem EK (Bestand mal EK), nach Alter: Tage seit dem letzten Verkauf; bei nie verkauften das aus der eBay-Nummer geschätzte Mindestalter des Angebots.">Kapital nach Alter</span>
        </h3>
        <div className="dash-sub" title="Ladenhüter = seit über 365 Tagen nichts verkauft.">
          Ladenhüter: {lh.articles} Artikel · <b className="down">{eur0(lh.capital)}</b> gebunden · Langsam (181–365 T): {eur0(slow.capital)}
        </div>
        <div className="age-bar" role="img" aria-label={`Kapital nach Alter: ${age.groups.map((g) => `${g.label} ${eur0(g.capital)}`).join(", ")}`}>
          {age.groups.map((g) => (
            <i key={g.key} className={`age-${g.key}`} style={{ flexBasis: `${(g.capital / maxCap) * 100}%` }} title={`${g.label} (${g.range}): ${eur0(g.capital)} in ${g.articles} Artikeln`} />
          ))}
        </div>
        <div className="age-legend">
          {AGE_GROUPS.map((g) => {
            const x = age.groups.find((a) => a.key === g.key)!;
            return (
              <span key={g.key} title={`${g.label} (${g.range})`}>
                <i className={`age-${g.key}`} /> {g.label} <b>{eur0(x.capital)}</b>
              </span>
            );
          })}
        </div>
        <div className="movers">
          {data.mustGo.length === 0 && <div className="bd-none">Kein Kapital über 180 Tage.</div>}
          {data.mustGo.map(({ r, capital, days }) => (
            <a className="mover" key={r.articleId} href={open(r.articleId)} title={r.nameRaw}>
              <div className="nm">{nameOf(r)}</div>
              <div className="rev">{eur0(capital)}</div>
              <div className="meta">
                <span>{r.stock} Stk</span>
                <span>{days} T ohne Verkauf</span>
              </div>
            </a>
          ))}
        </div>
        <a className="dash-foot" href="/sortiment?aufgabe=auslisten" title="Alle Artikel mit Maßnahme: Preis senken, Auslaufen lassen oder Auslisten.">
          Alle Maßnahmen →
        </a>
        {(age.withoutEk > 0 || age.unknownAge.articles > 0) && (
          <div className="dash-note">
            {age.withoutEk > 0 && <a href="/sortiment?aufgabe=daten">{age.withoutEk} Artikel mit Bestand ohne EK fehlen</a>}
            {age.withoutEk > 0 && age.unknownAge.articles > 0 && " · "}
            {age.unknownAge.articles > 0 && <span title="Nie verkauft und ohne geschätztes Angebotsalter.">{age.unknownAge.articles} ohne Alter ({eur0(age.unknownAge.capital)})</span>}
          </div>
        )}
      </div>
    </section>
  );
}

