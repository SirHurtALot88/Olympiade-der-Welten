"use client";

/**
 * GELD IN DER LIGA (Chris 24.12.): TV-Geld je Platz, alle Klubs mit Einnahmen und Startkasse, das tragbare Gehalt und die beiden Apron-Linien.
 * Steht als erster Schritt vor dem Vorstand und als Fenster bei Sponsor und Draft. Nur Anzeige; die Zahlen kommen aus `lib/finance/liga-geld.ts`.
 */
import { useMemo } from "react";

import OptimizedMediaImage from "@/app/foundation/OptimizedMediaImage";
import type { GameState } from "@/lib/data/olyDataTypes";
import { getStaticTeamLogoUrl } from "@/lib/data/mediaAssets";
import { draftGeldLageFuer, geldLageFuer, ligaGeldFuer, saisonErgebnisGeschaetzt, stufenWert, type LigaKlubZeile, type StufenWert } from "@/lib/finance/liga-geld";

import "./liga-geld.css";
import { TeamLink } from "@/components/foundation/broadcast";
import { useSeitenStand } from "@/lib/foundation/use-seiten-stand";

const f1 = (v: number) => v.toLocaleString("de-DE", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const f0 = (v: number) => Math.round(v).toLocaleString("de-DE");
const f2 = (v: number) => v.toLocaleString("de-DE", { maximumFractionDigits: 2 });
const wertText = (w: StufenWert) => (w.exakt ? f1(w.von) : `${f0(w.von)}–${f0(w.bis)}`);
const vorzeichen = (v: number) => `${v > 0 ? "+" : ""}${f1(v)}`;

type Sortierung = { spalte: string; auf: boolean };

function Kopf({ id, name, sort, setSort, zahl = false, aufZuerst = false }: { id: string; name: string; sort: Sortierung; setSort: (s: Sortierung) => void; zahl?: boolean; aufZuerst?: boolean }) {
  const an = sort.spalte === id;
  return (
    <th className={zahl ? "z" : undefined} aria-sort={an ? (sort.auf ? "ascending" : "descending") : undefined}>
      <button type="button" onClick={() => setSort({ spalte: id, auf: an ? !sort.auf : aufZuerst })}>
        {name}
        <i aria-hidden="true">{an ? (sort.auf ? "▲" : "▼") : ""}</i>
      </button>
    </th>
  );
}

export default function LigaGeldAnsicht({ gameState, teamId }: { gameState: GameState; teamId: string }) {
  const daten = useMemo(() => ligaGeldFuer(gameState, teamId), [gameState, teamId]);
  const draftLage = useMemo(() => draftGeldLageFuer(gameState, teamId), [gameState, teamId]);
  const lage = useMemo(() => draftLage ?? geldLageFuer(gameState, teamId), [draftLage, gameState, teamId]);
  const [welche, setWelche] = useSeitenStand<"meine" | "andere" | "alle">("ligageld:welche", "meine");
  const [tvSort, setTvSort] = useSeitenStand<Sortierung>("ligageld:tvSort", { spalte: "platz", auf: true });
  // Rang nach der Startkasse (exakt und für alle sichtbar), ohne Startdraft nach den festen Einnahmen (fremde nur als Stufe).
  const mitKasse = daten.klubs.some((k) => k.startKasse != null);
  const [sort, setSort] = useSeitenStand<Sortierung>("ligageld:sort", { spalte: mitKasse ? "kasse" : "einnahmen", auf: false });

  const zweiLigen = daten.klubs.some((k) => k.liga !== daten.meineLiga);
  const tvMein = daten.tv.find((t) => t.liga === daten.meineLiga) ?? null;
  const tvAndere = daten.tv.find((t) => t.liga !== daten.meineLiga) ?? null;
  const plaetze = Math.max(tvMein?.jePlatz.length ?? 0, tvAndere?.jePlatz.length ?? 0);
  const mitte = tvMein ? Math.round((tvMein.klubs + 1) / 2) : 0;
  const tvZeilen = Array.from({ length: plaetze }, (_, i) => ({ platz: i + 1, meine: tvMein?.jePlatz[i] ?? null, andere: tvAndere?.jePlatz[i] ?? null })).sort((a, b) => {
    const wert = (z: typeof a) => (tvSort.spalte === "platz" ? z.platz : tvSort.spalte === "meine" ? (z.meine ?? 0) : (z.andere ?? 0));
    return (wert(a) - wert(b)) * (tvSort.auf ? 1 : -1) || a.platz - b.platz;
  });

  // Gleichstand = gleicher Rang. Die eigene Zeile zählt bei den Einnahmen mit derselben Stufe wie die anderen.
  const rangWert = (k: LigaKlubZeile) => (mitKasse ? (k.startKasse ?? 0) : stufenWert(k.einnahmen.sortWert, false).sortWert);
  const auswahl = daten.klubs.filter((k) => welche === "alle" || (k.liga === daten.meineLiga) === (welche === "meine"));
  const rang = new Map(auswahl.map((k) => [k.teamId, 1 + auswahl.filter((x) => rangWert(x) > rangWert(k)).length]));
  const sortWert = (k: LigaKlubZeile): number | string =>
    sort.spalte === "name" ? k.name : sort.spalte === "rang" ? rang.get(k.teamId)! : sort.spalte === "kasse" ? (k.startKasse ?? 0) : sort.spalte === "gehalt" ? k.gehalt.sortWert : sort.spalte === "kader" ? k.kader : k.einnahmen.sortWert;
  const klubs = [...auswahl].sort((a, b) => {
    const x = sortWert(a);
    const y = sortWert(b);
    const v = typeof x === "string" ? x.localeCompare(String(y), "de") : x - (y as number);
    return v * (sort.auf ? 1 : -1) || a.name.localeCompare(b.name, "de");
  });
  const mitGehalt = daten.klubs.some((k) => k.kader > 0);

  const linienMein = daten.linien.find((l) => l.liga === daten.meineLiga) ?? null;
  const linienAndere = daten.linien.find((l) => l.liga !== daten.meineLiga) ?? null;
  // Was am Saisonende bliebe: beim heutigen Gehalt, beim empfohlenen und beim höchstens möglichen.
  const faelle = draftLage
    ? [
        ...(draftLage.gehalt > 0 ? [{ id: "heute", name: "Gehalt wie heute", gehalt: draftLage.gehalt }] : []),
        { id: "empfohlen", name: draftLage.weicheGrenze ? "Wunsch des Vorstands" : "empfohlen", gehalt: draftLage.empfohlen },
        // Mit gemeinsamer Kasse ist die Obergrenze nie bindend und wird nicht gezeigt (Chris 24.12.).
        ...(draftLage.weicheGrenze ? [] : [{ id: "hoechstens", name: "höchstens möglich", gehalt: draftLage.hoechstens }]),
      ].map((f) => ({ ...f, ergebnis: saisonErgebnisGeschaetzt(draftLage, f.gehalt) }))
    : null;

  return (
    <div className="lgd" data-testid="liga-geld">
      <header className="lgd-kopf">
        <h2>Geld in der Liga</h2>
        <p>Was die Liga zahlt, was die anderen Klubs haben und wie viel Gehalt du dir leisten kannst. Alle Beträge in C je Saison.</p>
      </header>
      <div className="lgd-raster">
        <section className="lgd-tafel lgd-tv" aria-label="TV-Geld je Platz">
          <h3>TV-Geld je Platz</h3>
          {tvMein ? (
            <>
              <div className="lgd-rolle">
                <table>
                  <thead>
                    <tr>
                      <Kopf id="platz" name="Platz" sort={tvSort} setSort={setTvSort} aufZuerst />
                      <Kopf id="meine" name={zweiLigen ? `Deine Liga ${daten.meineLiga}` : "Deine Liga"} sort={tvSort} setSort={setTvSort} zahl />
                      {tvAndere ? <Kopf id="andere" name={`Liga ${tvAndere.liga}`} sort={tvSort} setSort={setTvSort} zahl /> : null}
                    </tr>
                  </thead>
                  <tbody>
                    {tvZeilen.map((z) => (
                      <tr key={z.platz} className={z.platz === mitte ? "mitte" : undefined}>
                        <td>{z.platz}.</td>
                        <td className="z">{z.meine != null ? f1(z.meine) : "–"}</td>
                        {tvAndere ? <td className="z leise">{z.andere != null ? f1(z.andere) : "–"}</td> : null}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="lgd-fuss">
                Davon {f1(tvMein.sockel)} C Sockel für jeden, der Rest nach dem Tabellenplatz. Gezahlt wird je Spieltag. Markiert ist der mittlere Platz, mit dem geplant wird.
              </p>
            </>
          ) : (
            <p className="lgd-fuss">In diesem Spielstand gibt es kein TV-Geld nach Platz.</p>
          )}
        </section>

        <section className="lgd-tafel lgd-klubs" aria-label="Alle Klubs">
          <div className="lgd-titelzeile">
            <h3>Die Klubs</h3>
            {zweiLigen ? (
              <div className="lgd-wahl" role="group" aria-label="Welche Liga">
                {(
                  [
                    ["meine", "Deine Liga"],
                    ["andere", "Andere Liga"],
                    ["alle", "Alle"],
                  ] as const
                ).map(([id, name]) => (
                  <button key={id} type="button" className={welche === id ? "an" : undefined} aria-pressed={welche === id} onClick={() => setWelche(id)}>
                    {name}
                  </button>
                ))}
              </div>
            ) : null}
          </div>
          <div className="lgd-rolle">
            <table>
              <thead>
                <tr>
                  <Kopf id="rang" name="#" sort={sort} setSort={setSort} aufZuerst />
                  <Kopf id="name" name="Klub" sort={sort} setSort={setSort} aufZuerst />
                  <Kopf id="einnahmen" name={daten.alleEinnahmen ? "Erwartete Einnahmen" : "Feste Einnahmen"} sort={sort} setSort={setSort} zahl />
                  {mitKasse ? <Kopf id="kasse" name="Startkasse" sort={sort} setSort={setSort} zahl /> : null}
                  {mitGehalt ? <Kopf id="kader" name="Kader" sort={sort} setSort={setSort} zahl /> : null}
                  {mitGehalt ? <Kopf id="gehalt" name="Gehalt jetzt" sort={sort} setSort={setSort} zahl /> : null}
                </tr>
              </thead>
              <tbody>
                {klubs.map((k) => {
                  const logo = getStaticTeamLogoUrl(k.teamId, "thumb");
                  return (
                    <tr key={k.teamId} className={k.eigen ? "eigen" : undefined} data-testid={k.eigen ? "liga-geld-eigen" : undefined}>
                      <td>{rang.get(k.teamId)}.</td>
                      <td className="klub">
                        <span>
                          <TeamLink id={k.teamId} className="lgd-bl">
                            <OptimizedMediaImage className="lgd-logo" src={logo} alt={`${k.name} Logo`} fallbackLabel={k.kuerzel} />
                          </TeamLink>
                          <TeamLink id={k.teamId}>{k.name}</TeamLink>
                          {welche === "alle" && zweiLigen ? <small>Liga {k.liga}</small> : null}
                        </span>
                      </td>
                      <td className="z">{wertText(k.einnahmen)}</td>
                      {mitKasse ? <td className="z">{k.startKasse != null ? f0(k.startKasse) : "–"}</td> : null}
                      {mitGehalt ? <td className="z">{k.kader}</td> : null}
                      {mitGehalt ? <td className="z">{k.kader > 0 ? wertText(k.gehalt) : "–"}</td> : null}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="lgd-fuss">{daten.alleEinnahmen ? "Erwartete Einnahmen sind alles, was diese Saison reinkommen soll (TV-Geld, Sponsor, Tickets, Marketing, Boni)." : "Feste Einnahmen sind TV-Geld und Sponsor, wie sie heute geplant werden."} Bei anderen Klubs kennt man nur die ungefähre Höhe.</p>
        </section>

        <section className="lgd-tafel lgd-mein" aria-label="Dein Geld">
          <h3>Dein Geld</h3>
          <div className="lgd-rolle">
            <dl className="lgd-rechnung">
              <div>
                <dt>TV-Geld und Sponsor</dt>
                <dd>{f1(lage.festeEinnahmen)}</dd>
              </div>
              <div>
                <dt>{daten.alleEinnahmen ? "Tickets, Marketing, Boni" : "Tickets und Marketing, vorsichtig"}</dt>
                <dd>+ {f1(lage.nebenEinnahmen)}</dd>
              </div>
              <div className="summe">
                <dt>Gehalt, das sich trägt</dt>
                <dd data-testid="liga-geld-tragbar">{f1(lage.einnahmen)} C</dd>
              </div>
            </dl>
            {draftLage ? (
              <div className="lgd-empfohlen">
                <span>{draftLage.weicheGrenze ? "Wunsch des Vorstands" : "Empfohlen"}</span>
                <b data-testid="liga-geld-empfohlen">{f1(draftLage.empfohlen)} C</b>
                <small>{draftLage.weicheGrenze ? "in Saison 1 keine harte Grenze" : `höchstens möglich ${f1(draftLage.hoechstens)} C`}</small>
              </div>
            ) : null}
            {linienMein ? (
              <div className="lgd-apron">
                <h4>Apron {linienMein.spanne ? "(geschätzt)" : ""}</h4>
                <table>
                  <thead>
                    <tr>
                      <th>Linie</th>
                      <th className="z">{zweiLigen ? `Liga ${linienMein.liga}` : "Deine Liga"}</th>
                      {linienAndere ? <th className="z">Liga {linienAndere.liga}</th> : null}
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td>1st Apron</td>
                      <td className="z">{linienMein.spanne ? `${linienMein.spanne.line1Von}–${linienMein.spanne.line1Bis}` : f1(linienMein.line1)}</td>
                      {linienAndere ? <td className="z leise">{linienAndere.spanne ? `${linienAndere.spanne.line1Von}–${linienAndere.spanne.line1Bis}` : f1(linienAndere.line1)}</td> : null}
                    </tr>
                    <tr>
                      <td>2nd Apron</td>
                      <td className="z">{linienMein.spanne ? `${linienMein.spanne.line2Von}–${linienMein.spanne.line2Bis}` : f1(linienMein.line2)}</td>
                      {linienAndere ? <td className="z leise">{linienAndere.spanne ? `${linienAndere.spanne.line2Von}–${linienAndere.spanne.line2Bis}` : f1(linienAndere.line2)}</td> : null}
                    </tr>
                  </tbody>
                </table>
                <p>
                  {daten.kosten.jeC1 > 0
                    ? `Über dem 1st Apron kostet jedes C Gehalt ${f2(daten.kosten.jeC1)} C extra, über dem 2nd Apron ${f2(daten.kosten.jeC2)} C. Die Abgabe ist höchstens die Hälfte deines Anteils am Wertungstopf.`
                    : "In dieser Saison ruht die Apron-Abgabe."}
                </p>
              </div>
            ) : null}
            {faelle ? (
              <div className="lgd-ergebnis" data-testid="liga-geld-ergebnis">
                <h4>Saison-Ergebnis geschätzt</h4>
                <table>
                  <tbody>
                    {faelle.map((f) => (
                      <tr key={f.id}>
                        <td>{f.name}</td>
                        <td className="z leise">{f1(f.gehalt)} C Gehalt</td>
                        <td className={`z ${f.ergebnis < 0 ? "minus" : "plus"}`}>
                          <b>{vorzeichen(f.ergebnis)}</b>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <small>Bei einem mittleren Platz, ohne Sponsor-Ziel, Farbpartner, Medaillen und Ablösen.</small>
              </div>
            ) : null}
          </div>
        </section>
      </div>
    </div>
  );
}
