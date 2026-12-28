"use client";

import { useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { andereVersionText, reichweiteText, type AusgelaufenZeile, type GelegenheitZeile, type Radar, type RadarZeile, type RennerListeZeile } from "@/lib/reorder/radar";
import type { HoechstEk } from "@/lib/pricing/hoechstEk";
import { useSortierung, type Col } from "./sortierung";
import "./einkauf.css";

const eur = (n: number | null) => (n === null ? "–" : `${n.toFixed(2).replace(".", ",")} €`);
/** „Höchstens zahlen“: der höchste Einkaufspreis, bei dem nach dem Verkauf netto noch etwas übrig bleibt (Inland, ohne Käuferversand), je Steuertopf. */
function HoechstZelle({ h }: { h: HoechstEk | null }) {
  if (!h) return <td className="n" title="Kein Marktwert bekannt">–</td>;
  const f = (n: number | null) => (n === null ? "nichts" : eur(n));
  const tip = `Bei Verkauf zu ${eur(h.vk)} (was der Markt hergibt, ohne Käuferversand im Inland). Netto übrig nach Einkaufs-Porto, Versand, Verpackung, Gebühren, Anzeigen und USt, vor Fixkosten. 19 % (Einkauf mit USt-Rechnung, brutto): ${f(h.topf19)}; § 25a (von privat): ${f(h.topf25a)}. Für 25 % Marge: 19 % ${f(h.marge19)}, § 25a ${f(h.marge25a)}.`;
  const gleich = h.topf19 === h.topf25a || (h.topf19 !== null && h.topf25a !== null && Math.abs(h.topf19 - h.topf25a) < 0.05);
  return (
    <td className="n" title={tip}>
      <b>{h.topf19 === null ? "lohnt nicht" : `bis ${eur(h.topf19)}`}</b>
      {!gleich && <small> · § 25a {f(h.topf25a)}</small>}
      {h.marge19 !== null && <small style={{ display: "block", opacity: 0.7 }}>25 % Marge: {eur(h.marge19)}</small>}
    </td>
  );
}

const eur0 = (n: number) => `${Math.round(n)} €`;

function Spark({ verlauf }: { verlauf: number[] }) {
  const max = Math.max(1, ...verlauf);
  return (
    <div className="eik-spark" role="img" aria-label={`Verkäufe je Monat, letzte ${verlauf.length} Monate: ${verlauf.join(", ")}`}>
      {verlauf.map((n, i) => (
        <i key={i} className={n === 0 ? "z" : undefined} style={{ height: `${n === 0 ? 8 : Math.max(12, (n / max) * 100)}%` }} />
      ))}
    </div>
  );
}

/** Kartenname als Link auf den Artikel (Sortiment mit geöffnetem Artikel: Kennzahlen, Markt, „Bei Cardmarket prüfen“). */
function Karte({ id, name, setCode, pack, zusatz }: { id: string; name: string; setCode: string | null; pack: number; zusatz?: ReactNode }) {
  return (
    <td className="eik-name">
      <a className="eik-link" href={`/sortiment?artikel=${encodeURIComponent(id)}`} title="Artikel öffnen">
        <b>{name}</b>
      </a>
      <small>
        {setCode ?? "ohne Set"}
        {pack > 1 ? ` · ${pack}er-Pack` : ""}
      </small>
      {zusatz}
    </td>
  );
}

/** Einkauf-Radar: Renner leer, Renner bald leer, ausgelaufen, Gelegenheiten; dazu die Top-Renner und die Regeln. */
export function EinkaufPage({ radar, regeln, gefragt }: { radar: Radar; regeln: { titel: string; text: string }[]; gefragt?: { anzahl: number; geladen: boolean } | null }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const k = radar.kennzahlen;

  async function senden(id: string, url: string, body?: unknown) {
    setBusy(id);
    setMsg(null);
    try {
      const r = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
      if (!r.ok) setMsg("Das hat nicht geklappt. Bitte noch einmal versuchen.");
      else router.refresh();
    } catch {
      setMsg("Das hat nicht geklappt. Bitte noch einmal versuchen.");
    } finally {
      setBusy(null);
    }
  }
  const bestellt = (z: RadarZeile) => senden(z.id, `/api/article-reordered/${encodeURIComponent(z.id)}`, { reordered: true, qty: z.menge });
  const spaeter = (id: string) => senden(id, `/api/article-reorder/${encodeURIComponent(id)}`, { days: 90 });
  const ausgelaufen = (id: string) => senden(id, `/api/article-discontinued/${encodeURIComponent(id)}`);

  const knoepfe = (z: RadarZeile) => (
    <div className="eik-btns">
      {z.cardmarketUrl && (
        <a className="eik-btn cm" href={z.cardmarketUrl} target="_blank" rel="noopener noreferrer">
          Cardmarket ↗
        </a>
      )}
      <button type="button" className="eik-btn ok" disabled={busy === z.id} onClick={() => bestellt(z)} title={`Markiert ${z.menge} Stück als nachbestellt`}>
        Bestellt
      </button>
      <button type="button" className="eik-btn" disabled={busy === z.id} onClick={() => spaeter(z.id)} title="Stellt die Karte 90 Tage zurück">
        Später
      </button>
      <button type="button" className="eik-btn x" disabled={busy === z.id} onClick={() => ausgelaufen(z.id)} title="Nicht mehr nachbestellen, bis sie wieder verkauft wird">
        Ausgelaufen
      </button>
    </div>
  );


  const colsJetzt: Col<RadarZeile>[] = [
    { key: "name", label: "Karte", value: (r) => r.name.toLowerCase() },
    { key: "verlauf", label: "12 Monate" },
    { key: "verk", label: "Verk. 90 T / Jahr", num: true, value: (r) => r.stueck365 },
    { key: "gewinn", label: "Gewinn je St.", num: true, value: (r) => r.unitProfit ?? -1 },
    { key: "hoechst", label: "höchstens zahlen", num: true, value: (r) => r.hoechst?.topf19 ?? -1 },
    { key: "entgeht", label: "entgeht je Woche", num: true, value: (r) => r.entgehtSortWert },
    { key: "status", label: "Status", value: (r) => r.leerSeitTage ?? -1, first: "desc" },
    { key: "menge", label: "Menge", num: true, value: (r) => r.menge },
    { key: "aktion", label: "" },
  ];
  const jetzt = useSortierung(radar.jetzt, colsJetzt, "entgeht", "desc");

  const colsBald: Col<RadarZeile>[] = [
    { key: "name", label: "Karte", value: (r) => r.name.toLowerCase() },
    { key: "verlauf", label: "12 Monate" },
    { key: "verk", label: "Verk. 90 T / Jahr", num: true, value: (r) => r.stueck365 },
    { key: "gewinn", label: "Gewinn je St.", num: true, value: (r) => r.unitProfit ?? -1 },
    { key: "hoechst", label: "höchstens zahlen", num: true, value: (r) => r.hoechst?.topf19 ?? -1 },
    { key: "bestand", label: "Bestand", num: true, value: (r) => r.stock },
    { key: "reicht", label: "reicht noch", num: true, value: (r) => r.reichweiteTage ?? Infinity, first: "asc" },
    { key: "menge", label: "Menge", num: true, value: (r) => r.menge },
    { key: "aktion", label: "" },
  ];
  const bald = useSortierung(radar.bald, colsBald, "reicht", "asc");

  const colsAus: Col<AusgelaufenZeile>[] = [
    { key: "name", label: "Karte", value: (r) => r.name.toLowerCase() },
    { key: "verlauf", label: "12 Monate" },
    { key: "frueher", label: "früher", num: true, value: (r) => r.frueher },
    { key: "letzte", label: "letzte 120 T", num: true },
    { key: "bestand", label: "Bestand", num: true, value: (r) => r.stock },
    { key: "letzter", label: "letzter Verkauf", num: true, value: (r) => r.letzterVerkaufTage ?? Infinity, first: "asc" },
    { key: "aktion", label: "" },
  ];
  const aus = useSortierung(radar.ausgelaufen, colsAus, "frueher", "desc");

  const colsGel: Col<GelegenheitZeile>[] = [
    { key: "name", label: "Karte", value: (r) => r.name.toLowerCase() },
    { key: "verlauf", label: "12 Monate" },
    { key: "verk", label: "Verk. Jahr", num: true, value: (r) => r.stueck365 },
    { key: "gewinn", label: "Gewinn je St.", num: true, value: (r) => r.unitProfit ?? -1 },
    { key: "hoechst", label: "höchstens zahlen", num: true, value: (r) => r.hoechst?.topf19 ?? -1 },
    { key: "bestand", label: "Bestand", num: true, value: (r) => r.stock },
    { key: "aktion", label: "" },
  ];
  const gel = useSortierung(radar.gelegenheit, colsGel, "verk", "desc");

  const colsRenner: Col<RennerListeZeile>[] = [
    { key: "rang", label: "#", value: (r) => r.rang, first: "asc" },
    { key: "name", label: "Karte", value: (r) => r.name.toLowerCase() },
    { key: "gewinn", label: "Gewinn/Jahr", num: true, value: (r) => r.gewinnJahr ?? -1 },
    { key: "lager", label: "Lager", value: (r) => r.statusSort, first: "asc" },
  ];
  const renner = useSortierung(radar.rennerListe, colsRenner, "rang", "asc");

  const alt = (z: RadarZeile) => {
    const t = andereVersionText(z.andereVersionen);
    return t ? <span className="eik-alt">{t} Deshalb weniger dringend.</span> : null;
  };

  return (
    <div className="eik">
      {msg && <div className="eik-msg" role="alert">{msg}</div>}
      <div className="eik-kpis">
        <div className="eik-kpi crit">
          <span>Renner ausverkauft</span>
          <b>{k.leer}</b>
          <span>{k.leer > 0 ? `entgeht dir ca. ${eur0(k.entgehtWoche)} Gewinn je Woche` : "kein Renner ist leer"}</span>
        </div>
        <div className="eik-kpi warn">
          <span>Renner bald leer</span>
          <b>{k.baldLeer}</b>
          <span>reichen unter 6 Wochen</span>
        </div>
        <div className="eik-kpi">
          <span>Ausgelaufen</span>
          <b>{k.ausgelaufen}</b>
          <span>liefen früher, jetzt nicht mehr</span>
        </div>
        <div className="eik-kpi good">
          <span>Renner vorrätig</span>
          <b>
            {k.rennerVorraetig} von {k.rennerGesamt}
          </b>
          <span>reichen über 6 Wochen</span>
        </div>
      </div>

      {gefragt && (
        <div className="eik-card eik-verweis">
          <span>
            <b>Gefragt und fehlt:</b> {gefragt.geladen ? `${gefragt.anzahl} beliebte Karten (Trend 1 bis 10 €) fehlen im Lager.` : "noch keine Daten geladen."}
          </span>
          <a href="/einkauf/gefragt">Zur Liste →</a>
        </div>
      )}

      <div className="eik-layout">
        <div className="eik-main">
          <section className="eik-card">
            <h2>
              Jetzt nachbestellen <span className={`eik-count ${k.leer > 0 ? "crit" : ""}`}>{k.leer}</span>
            </h2>
            <p className="eik-hint">Renner, die leer sind. Sortiert nach dem Gewinn, der dir jede Woche entgeht.</p>
            {radar.jetzt.length === 0 ? (
              <p className="eik-leer">Kein Renner ist leer.</p>
            ) : (
              <div className="eik-tw">
                <table>
                  <thead>
                    <tr>{colsJetzt.map(jetzt.kopf)}</tr>
                  </thead>
                  <tbody>
                    {jetzt.sorted.map((z) => (
                      <tr key={z.id}>
                        <Karte id={z.id} name={z.name} setCode={z.setCode} pack={z.pack} zusatz={alt(z)} />
                        <td>
                          <Spark verlauf={z.verlauf} />
                        </td>
                        <td className="n">
                          {z.stueck90} / {z.stueck365}
                        </td>
                        <td className="n">{eur(z.unitProfit)}</td>
                        <HoechstZelle h={z.hoechst} />
                        <td className="n" title={z.andereVersionen.length ? "Ehrlicher Wert; für die Reihenfolge zählt er wegen der anderen Version nur zur Hälfte." : undefined}>
                          {eur(z.entgehtWoche)}
                        </td>
                        <td>
                          <span className="eik-pill crit">{z.leerSeitTage !== null ? `leer seit ${z.leerSeitTage} ${z.leerSeitTage === 1 ? "Tag" : "Tagen"}` : "leer"}</span>
                        </td>
                        <td className="n">{z.menge}</td>
                        <td>{knoepfe(z)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="eik-card">
            <h2>
              Bald leer <span className={`eik-count ${k.baldLeer > 0 ? "warn" : ""}`}>{k.baldLeer}</span>
            </h2>
            <p className="eik-hint">Renner mit Bestand, der beim jetzigen Tempo keine 6 Wochen mehr reicht. Jetzt bestellen, dann sind sie nie leer.</p>
            {radar.bald.length === 0 ? (
              <p className="eik-leer">Kein Renner wird in den nächsten 6 Wochen leer.</p>
            ) : (
              <div className="eik-tw">
                <table>
                  <thead>
                    <tr>{colsBald.map(bald.kopf)}</tr>
                  </thead>
                  <tbody>
                    {bald.sorted.map((z) => (
                      <tr key={z.id}>
                        <Karte id={z.id} name={z.name} setCode={z.setCode} pack={z.pack} />
                        <td>
                          <Spark verlauf={z.verlauf} />
                        </td>
                        <td className="n">
                          {z.stueck90} / {z.stueck365}
                        </td>
                        <td className="n">{eur(z.unitProfit)}</td>
                        <HoechstZelle h={z.hoechst} />
                        <td className="n">{Math.round(z.stock)}</td>
                        <td className="n">
                          <span className={`eik-pill ${z.reichweiteTage !== null && z.reichweiteTage < 14 ? "crit" : "warn"}`}>{z.reichweiteTage !== null ? reichweiteText(z.reichweiteTage) : "–"}</span>
                        </td>
                        <td className="n">{z.menge}</td>
                        <td>{knoepfe(z)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="eik-card">
            <h2>
              Ausgelaufen: nicht mehr nachbestellen <span className="eik-count">{k.ausgelaufen}</span>
            </h2>
            <p className="eik-hint">Liefen früher gut, verkaufen sich aber seit über 4 Monaten nicht mehr, obwohl sie da waren. Ein Klick auf „Abhaken“ nimmt sie aus allen Nachkauf-Hinweisen; bei neuen Verkäufen tauchen sie von selbst wieder auf.</p>
            {radar.ausgelaufen.length === 0 ? (
              <p className="eik-leer">Keine Karte ist ausgelaufen.</p>
            ) : (
              <div className="eik-tw">
                <table>
                  <thead>
                    <tr>{colsAus.map(aus.kopf)}</tr>
                  </thead>
                  <tbody>
                    {aus.sorted.map((z) => (
                      <tr key={z.id}>
                        <Karte id={z.id} name={z.name} setCode={z.setCode} pack={z.pack} />
                        <td>
                          <Spark verlauf={z.verlauf} />
                        </td>
                        <td className="n">{Math.round(z.frueher)} St.</td>
                        <td className="n">0 St.</td>
                        <td className="n">{Math.round(z.stock)}</td>
                        <td className="n">{z.letzterVerkaufTage !== null ? `vor ${z.letzterVerkaufTage} ${z.letzterVerkaufTage === 1 ? "Tag" : "Tagen"}` : "–"}</td>
                        <td>
                          <div className="eik-btns">
                            <button type="button" className="eik-btn" disabled={busy === z.id} onClick={() => ausgelaufen(z.id)}>
                              Abhaken
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <details className="eik-card eik-details">
            <summary>
              Gelegenheitsverkäufe <span className="eik-count">{radar.gelegenheit.length}</span>
              <span className="eik-hint">Kein Renner: wenige Verkäufe im Jahr, gerade leer oder knapp. Kein Nachkauf nötig; nur mitnehmen, wenn du beim selben Verkäufer sowieso bestellst.</span>
            </summary>
            {radar.gelegenheit.length === 0 ? (
              <p className="eik-leer">Keine Gelegenheitskarte ist leer oder knapp.</p>
            ) : (
              <div className="eik-tw">
                <table>
                  <thead>
                    <tr>{colsGel.map(gel.kopf)}</tr>
                  </thead>
                  <tbody>
                    {gel.sorted.map((z) => (
                      <tr key={z.id}>
                        <Karte id={z.id} name={z.name} setCode={z.setCode} pack={z.pack} />
                        <td>
                          <Spark verlauf={z.verlauf} />
                        </td>
                        <td className="n">{z.stueck365}</td>
                        <td className="n">{eur(z.unitProfit)}</td>
                        <HoechstZelle h={z.hoechst} />
                        <td className="n">{Math.round(z.stock)}</td>
                        <td>
                          <div className="eik-btns">
                            {z.cardmarketUrl && (
                              <a className="eik-btn cm" href={z.cardmarketUrl} target="_blank" rel="noopener noreferrer">
                                Cardmarket ↗
                              </a>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </details>
        </div>

        <div className="eik-side">
          <section className="eik-card">
            <h2>Deine Renner</h2>
            <p className="eik-hint">Top {radar.rennerListe.length} nach Gewinn im letzten Jahr, mit Lagerstatus. Hier siehst du auf einen Blick, was wirklich läuft.</p>
            {radar.rennerListe.length === 0 ? (
              <p className="eik-leer">Noch kein Renner: mindestens 4 Verkäufe in 3 verschiedenen Monaten.</p>
            ) : (
              <table className="eik-fest">
                <colgroup>
                  <col style={{ width: 34 }} />
                  <col />
                  <col style={{ width: 92 }} />
                  <col style={{ width: 72 }} />
                </colgroup>
                <thead>
                  <tr>{colsRenner.map(renner.kopf)}</tr>
                </thead>
                <tbody>
                  {renner.sorted.map((r) => (
                    <tr key={r.id}>
                      <td>{r.rang}</td>
                      <td>
                        <a className="eik-link" href={`/sortiment?artikel=${encodeURIComponent(r.id)}`}>
                          {r.name}
                        </a>
                      </td>
                      <td className="n">{r.gewinnJahr === null ? "–" : eur0(r.gewinnJahr)}</td>
                      <td>
                        <span className={`eik-pill ${r.ton}`}>{r.statusText}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>

          <section className="eik-card">
            <details className="eik-einklapp">
              <summary>
                <h2>So wird sortiert</h2>
              </summary>
              <ul className="eik-rule">
                {regeln.map((r) => (
                  <li key={r.titel}>
                    <b>{r.titel}:</b> {r.text}
                  </li>
                ))}
              </ul>
            </details>
          </section>
        </div>
      </div>
    </div>
  );
}
