"use client";

/**
 * REITER "TV-GELDER" (22.12.): Weltwirtschaft, Topf der Liga, dein TV-Geld mit dem Stand der Korrektur, Platz fuer Platz (sortierbar) und die Verteilregel.
 * Vorlage: public/mockups/marketing-preisgeld-21-12.html (Ansicht "tv"). Zahlen nur aus `baueTvGelderSeite`.
 */

import OptimizedMediaImage from "@/app/foundation/OptimizedMediaImage";
import { zahlDe } from "@/lib/sponsors/sponsor-seite-modell";
import type { TvGelderKlub, TvGelderSeite } from "@/lib/sponsors/tv-gelder-seite";
import { TeamLink } from "@/components/foundation/broadcast";
import { useSeitenStand } from "@/lib/foundation/use-seiten-stand";

const C = (x: number, stellen = 1) => `${zahlDe(x, stellen)} C`;
const bis = (von: number, zu: number, stellen = 1) => `${zahlDe(von, stellen)} bis ${zahlDe(zu, stellen)}`;
const komma2 = (x: number) => zahlDe(x, 2);
const vorzeichen = (x: number) => (x >= 0.05 ? "+" : x <= -0.05 ? "−" : "±");
const ton = (x: number) => (x >= 0.05 ? "plus" : x <= -0.05 ? "minus" : "");

type SortKey = "rang" | "name" | "sockel" | "leistung" | "saison" | "jeSpieltag";

function sortiert(liste: TvGelderKlub[], key: SortKey, auf: boolean): TvGelderKlub[] {
  return [...liste].sort((a, b) => {
    const x = key === "rang" ? a.rang ?? 0 : a[key];
    const y = key === "rang" ? b.rang ?? 0 : b[key];
    const d = typeof x === "string" ? x.localeCompare(y as string) : x - (y as number);
    return (auf ? d : -d) || (a.rang ?? 0) - (b.rang ?? 0) || a.name.localeCompare(b.name);
  });
}

export function WeltwirtschaftKachel({ s }: { s: TvGelderSeite }) {
  const f = s.faktor.faktor;
  return (
    <div className="st-kpi" title={`Faktor der Weltwirtschaft in dieser Saison: er wirkt auf TV-Gelder und Sponsoren.`}>
      <span className="st-gk">Weltwirtschaft</span>
      <b className="bc-t">
        <span className={ton(f - 1)}>×{komma2(f)}</span>
        <small className="st-kpi-klein">{vorzeichen((f - 1) * 100)}{zahlDe(Math.abs((f - 1) * 100), 0)} % Geld</small>
      </b>
    </div>
  );
}

function Weltwirtschaft({ s }: { s: TvGelderSeite }) {
  const w = s.faktor;
  const pos = (x: number) => Math.min(100, Math.max(0, ((x - 0.7) / 0.6) * 100));
  const prozent = (w.faktor - 1) * 100;
  return (
    <section className="st-karte" data-testid="tv-welt">
      <header>
        <h2>Weltwirtschaft</h2>
        <span className="st-gk">gilt für alle Klubs</span>
      </header>
      <div className="st-inh">
        <div className="tv-gross-zeile">
          <div className={`tv-gross bc-t ${ton(w.faktor - 1)}`}>×{komma2(w.faktor)}</div>
          <p className="tv-klein">
            {s.restRegel ? (
              <>
                <b className={ton(w.faktor - 1)}>{vorzeichen(prozent)}{zahlDe(Math.abs(prozent), 0)} %</b> auf das Geld aller Klubs zusammen: so stark sollen ihre Kassen über die Saison wachsen oder schrumpfen
              </>
            ) : (
              <>
                <b className={ton(w.faktor - 1)}>{vorzeichen(prozent)}{zahlDe(Math.abs(prozent), 0)} %</b> auf TV-Gelder und Sponsoren
                <br />
                je Klub <b>{C(w.jeKlub)}</b> statt {C(w.jeKlubOhne)}
              </>
            )}
          </p>
        </div>
        <div>
          <div className="tv-skala">
            <u style={{ left: "50%" }} />
            <i style={{ left: `${pos(w.faktor)}%` }} />
          </div>
          <div className="tv-skala-text">
            <span>Krise ×0,70</span>
            <span>normal ×1,00</span>
            <span>Boom ×1,30</span>
          </div>
        </div>
        {w.fenster.length > 1 ? (
          <div className="tv-jahre" style={{ gridTemplateColumns: `repeat(${w.fenster.length}, minmax(0, 1fr))` }}>
            {w.fenster.map((e) => (
              <div key={e.saison} className={e.stand === "jetzt" ? "jetzt" : undefined}>
                <em>Saison {e.saison}</em>
                <b className={`bc-t ${ton(e.faktor - 1)}`}>{e.spanne?.replace(" bis ", "–") ?? `×${komma2(e.faktor)}`}</b>
                <span>{e.stand === "jetzt" ? "jetzt" : e.stand === "fest" ? "steht fest" : `Prognose: ${e.wort}`}</span>
              </div>
            ))}
          </div>
        ) : null}
        <p className="st-hinweis">
          {!w.aktiv
            ? "In diesem Spiel wirkt kein Liga-Faktor: TV-Gelder und Sponsoren bleiben gleich."
            : w.boerse
              ? "Wirkt voll auf TV-Gelder und Sponsoren, halb auf Tickets. Marketing fällt in der Krise doppelt."
              : "Wirkt voll auf TV-Gelder und Sponsoren, abgeschwächt auf Tickets und Marketing."}
        </p>
      </div>
    </section>
  );
}

function Topf({ s }: { s: TvGelderSeite }) {
  const [l1, l2] = s.ligen;
  return (
    <section className="st-karte" data-testid="tv-topf">
      <header>
        <h2>Der Topf der Liga</h2>
        <span className="st-gk">Saison {s.saison} · {s.klubsGesamt} Klubs</span>
      </header>
      <div className="st-inh">
        <div className="tv-topfkopf">
          {s.ligen.map((l) => (
            <span key={l.liga} style={{ flexGrow: l.summe }}>
              <b>Liga {l.liga}</b> {l.liga === 1 ? "bekommt " : ""}
              <b>{zahlDe(l.summe, 0)} C</b> · im Mittel <b>{C(l.summe / l.klubs)}</b>
            </span>
          ))}
        </div>
        <div className="tv-topf">
          {s.ligen.map((l) => (
            <FragmentBalken key={l.liga} liga={l.liga} sockelSumme={l.sockelSumme} leistungSumme={l.leistungSumme} sockel={l.sockelJeKlub} max={l.max - l.sockelJeKlub} />
          ))}
        </div>
        <p className="st-hinweis">
          TV-Gelder gesamt: <b>{zahlDe(s.gesamt, 0)} C</b>{" "}
          {s.restRegel
            ? `: TV-Geld und Sponsor zahlen, was den Klubs nach den eigenen Einnahmen zum Ausgleich fehlt (Kosten plus Weltwirtschaft ${komma2(s.faktor.faktor)} mal Kassen). ${s.restRegel.fest ? "Für diese Saison fest." : "Schätzung, wird vor dem ersten Spieltag festgelegt."}`
            : `= ${zahlDe(s.faktor.jeKlubOhne, 0)} C je Klub × ${s.klubsGesamt} Klubs × Weltwirtschaft ${komma2(s.faktor.faktor)}`}
        </p>
        <div className="tv-kz">
          {[l1, l2].filter(Boolean).map((l) => (
            <div key={l!.liga}>
              <em>Liga {l!.liga} je Klub</em>
              <b className="bc-t">{zahlDe(l!.min, 1)} bis {C(l!.max)}</b>
              <span>Platz {l!.klubs} bis Platz 1</span>
            </div>
          ))}
          {s.eigeneSponsoren != null ? (
            <div>
              <em>Getrennt davon</em>
              <b className="bc-t">{zahlDe(s.eigeneSponsoren, 0)} C</b>
              <span>eigene Sponsoren aller Klubs</span>
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}

function FragmentBalken({ liga, sockelSumme, leistungSumme, sockel, max }: { liga: 1 | 2; sockelSumme: number; leistungSumme: number; sockel: number; max: number }) {
  return (
    <>
      <i className={`s${liga}`} style={{ flexGrow: sockelSumme }}>
        <b className="bc-t">Sockel {zahlDe(sockelSumme, 0)} C</b>
        <small>je Klub {C(sockel)}</small>
      </i>
      <i className={`l${liga}`} style={{ flexGrow: leistungSumme }}>
        <b className="bc-t">Leistung {zahlDe(leistungSumme, 0)} C</b>
        <small>0 bis {C(max)}</small>
      </i>
    </>
  );
}

function DeinTvGeld({ s }: { s: TvGelderSeite }) {
  const t = s.team;
  // Ohne Tabelle und ohne gezahlten Spieltag gibt es weder Stand noch Korrektur.
  const k = s.offen ? null : t.korrektur;
  const spanne = Math.max(0.0001, t.max - t.min);
  const platz = t.rang == null ? null : Math.round(t.rang * 10) / 10;
  const stelle = Math.min(100, Math.max(0, ((t.saison - t.min) / spanne) * 100));
  return (
    <section className="st-karte" data-testid="tv-dein">
      <header>
        <h2>Dein TV-Geld</h2>
        <span className="st-gk">Liga {s.liga}{platz != null ? ` · Platz ${zahlDe(platz, Number.isInteger(platz) ? 0 : 1)}` : ""}</span>
      </header>
      <div className="st-inh">
        <div className="tv-gross-zeile">
          {s.offen ? (
            <>
              <div className="tv-gross bc-t" data-testid="tv-dein-saison">{bis(t.min, t.max)} <small>C</small></div>
              <p className="tv-klein">
                Sicher: Sockel <b>{C(t.sockel)}</b>
                <br />
                Leistung <b>0 bis {zahlDe(t.max - t.sockel, 1)} C</b>, je nach Tabelle
              </p>
            </>
          ) : (
            <>
              <div className="tv-gross bc-t" data-testid="tv-dein-saison">{zahlDe(t.saison, 1)} <small>C</small></div>
              <p className="tv-klein">
                {k?.gebucht ? "Endstand" : "Stand heute"} = Sockel <b>{C(t.sockel)}</b> + Leistung <b>{C(t.leistung)}</b>
                <br />
                {k?.gebucht ? "im Schnitt" : "heute"} <b>{C(t.jeSpieltag, 2)}</b> je Spieltag
              </p>
            </>
          )}
        </div>
        <div className="tv-spanne">
          <span>Platz {t.klubs}: {C(t.min)}</span>
          <div className="tv-skala gold">
            {s.offen ? null : <i style={{ left: `${stelle}%` }} />}
          </div>
          <span>Platz 1: {C(t.max)}</span>
          {/* Die Beschriftung steht unter der Marke; translateX um denselben Anteil haelt sie an beiden Enden im Balken. */}
          <div className="tv-du">
            <span data-testid="tv-du" style={s.offen ? { left: "50%", transform: "translateX(-50%)" } : { left: `${stelle}%`, transform: `translateX(-${stelle}%)` }}>
              {platz != null ? `du: Platz ${zahlDe(platz, Number.isInteger(platz) ? 0 : 1)}` : "noch keine Tabelle"}
            </span>
          </div>
        </div>
        <div className="tv-zl">
          <span>Jeder Platz besser bringt</span>
          <b className="bc-t plus">+{C(t.jePlatz)}</b>
        </div>
        {k ? (
          <>
            <div className="tv-zl">
              <span>Bisher gezahlt <small>{k.spieltage} {k.spieltage === 1 ? "Spieltag" : "Spieltage"}</small></span>
              <b className="bc-t" data-testid="tv-bisher">{C(k.bisher)}</b>
            </div>
            <div className="tv-zl">
              <span>{k.gebucht ? "Nach der Endtabelle stehen dir zu" : "Nach der Tabelle von heute stünden dir zu"}</span>
              <b className="bc-t" data-testid="tv-anspruch">{C(k.anspruch)}</b>
            </div>
            <div
              className="tv-zl summe"
              title={
                k.gebucht
                  ? "Am letzten Spieltag ist auf die Endtabelle abgerechnet worden."
                  : "Am letzten Spieltag wird auf die Endtabelle abgerechnet. Diese Zeile zeigt, was die Korrektur heute ausmachen würde: plus kommt noch dazu, minus wird abgebucht."
              }
            >
              <span>
                Korrektur am letzten Spieltag <small>{k.gebucht ? "gebucht" : "Stand heute"}</small>
              </span>
              <b className={`bc-t ${ton(k.betrag)}`} data-testid="tv-korrektur">
                {vorzeichen(k.betrag)}{C(Math.abs(k.betrag))}
              </b>
            </div>
          </>
        ) : (
          <>
            <div className="tv-zl">
              <span>Sicher, auch als Letzter</span>
              <b className="bc-t">{C(t.min)}</b>
            </div>
            <div className="tv-zl">
              <span>Wenn du {Math.min(10, t.klubs)}. wirst</span>
              <b className="bc-t">{C(t.beiPlatzZehn)}</b>
            </div>
          </>
        )}
      </div>
    </section>
  );
}

function Tabelle({ s }: { s: TvGelderSeite }) {
  const [liga, setLiga] = useSeitenStand<1 | 2>("tvgelder:liga", s.liga);
  const [sort, setSort] = useSeitenStand<{ key: SortKey; auf: boolean }>("tvgelder:sort", { key: "rang", auf: true });
  const l = s.ligen.find((x) => x.liga === liga) ?? s.ligen[0]!;
  const maxSaison = Math.max(...l.tabelle.map((k) => k.saison), s.offen ? l.max : 0.0001);
  const n = Math.max(1, s.spieltageGesamt);
  const klick = (key: SortKey) => setSort((x) => ({ key, auf: x.key === key ? !x.auf : key === "rang" || key === "name" }));
  const kopf = (key: SortKey, titel: string, rechts?: boolean) => (
    <button type="button" className={`${sort.key === key ? "an" : ""}${rechts ? " re" : ""}`} onClick={() => klick(key)} aria-label={`Nach ${titel} sortieren`}>
      {titel}
      {sort.key === key ? (sort.auf ? " ▴" : " ▾") : ""}
    </button>
  );
  return (
    <section className={`st-karte tv-tabkarte liga${liga}`} data-testid="tv-tabelle">
      <header>
        <h2>Liga {liga}: Platz für Platz</h2>
        <span className="tv-kopfrechts">
          <span className="st-gk" data-testid="tv-stand">
            {s.offen
              ? "Noch keine Tabelle · sicher ist nur der Sockel"
              : s.ohneTabelle
                ? "Noch keine Tabelle · Stand: Wertung der Vorjahre"
                : s.laufend
                  ? "Stand: Tabelle von heute · ändert sich mit jedem Spieltag"
                  : "Stand: Wertung der Vorjahre"}
          </span>
          {s.ligen.map((x) => (
            <button key={x.liga} type="button" className={`st-knopf${x.liga === liga ? " haupt" : ""}`} onClick={() => setLiga(x.liga)}>
              Liga {x.liga}
            </button>
          ))}
        </span>
      </header>
      <div className={`tv-tab${s.offen ? " offen" : ""}`}>
        <div className="tv-zeile tv-th">
          {kopf("rang", "Platz")}
          {kopf("name", "Klub")}
          <span>Sockel <i className="q so" /> + Leistung <i className="q le" /></span>
          {kopf("sockel", "Sockel", true)}
          {kopf("leistung", "Leistung", true)}
          {kopf("saison", "Diese Saison", true)}
          {kopf("jeSpieltag", "Je Spieltag", true)}
        </div>
        <div className="tv-koerper">
          {sortiert(l.tabelle, sort.key, sort.auf).map((k) => (
            <div key={k.teamId} className={`tv-zeile${k.eigen ? " ich" : ""}`}>
              <b className="bc-t">{k.rang == null ? "–" : `${zahlDe(k.rang, Number.isInteger(k.rang) ? 0 : 1)}.`}</b>
              <span className="tv-klub">
                {k.logo ? (
                  <TeamLink id={k.teamId} className="tv-bl">
                    <OptimizedMediaImage src={k.logo} alt="" className="tv-logo" fallbackLabel={k.name.slice(0, 2)} />
                  </TeamLink>
                ) : null}
                <TeamLink id={k.teamId}>{k.name}</TeamLink>
              </span>
              <span className="tv-balken">
                <i className="so" style={{ width: `${(k.sockel / maxSaison) * 100}%` }} />
                <i className={`le${s.offen ? " offen" : ""}`} style={{ width: `${(Math.max(0, s.offen ? l.max - k.sockel : k.leistung) / maxSaison) * 100}%` }} />
              </span>
              <span className="re st-leise">{C(k.sockel)}</span>
              <span className="re">{s.offen ? `0 bis ${zahlDe(l.max - k.sockel, 1)} C` : C(k.leistung)}</span>
              <b className="re bc-t">{s.offen ? `${bis(l.min, l.max)} C` : C(k.saison)}</b>
              <span className="re st-leise">{s.offen ? `${bis(l.min / n, l.max / n, 2)} C` : C(k.jeSpieltag, 2)}</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function Verteilung({ s }: { s: TvGelderSeite }) {
  const [l1, l2] = s.ligen;
  const k = s.team.korrektur;
  const verhaeltnis = l1 && l2 && l2.mitte > 0 ? l1.mitte / l2.mitte : null;
  const faktorBester = l1 && l1.min > 0 ? l1.max / l1.min : null;
  const anzahl = (x: number) => (Math.abs(x - Math.round(x)) < 0.05 ? String(Math.round(x)) : zahlDe(x, 1));
  const wort = (x: number) => (Math.abs(x - 2) < 0.05 ? "doppelt so viel" : Math.abs(x - 3) < 0.05 ? "das Dreifache" : `${anzahl(x)}-mal so viel`);
  return (
    <section className="st-karte" data-testid="tv-regel">
      <header>
        <h2>So wird verteilt</h2>
        <span className="st-gk">wie in der Bundesliga</span>
      </header>
      <div className="st-inh tv-schritte">
        {verhaeltnis ? (
          <Schritt n={1} titel={`Liga 1 bekommt je Klub ${wort(verhaeltnis)} wie Liga 2`}>
            Liga 1: {C(l1!.mitte)} im Mittel je Klub. Liga 2: {C(l2!.mitte)}.
          </Schritt>
        ) : null}
        <Schritt n={2} titel="Die Hälfte ist der Sockel">
          Jeder Klub einer Liga bekommt gleich viel, egal wie er spielt: <b>{C(l1?.sockelJeKlub ?? 0)}</b> in Liga 1{l2 ? <>, <b>{C(l2.sockelJeKlub)}</b> in Liga 2</> : null}.
        </Schritt>
        <Schritt n={3} titel="Die andere Hälfte gibt es für Leistung">
          {s.laufend ? (
            <>
              Es zählen die <b>laufende Saison</b> und die vier davor. Die laufende zählt {s.gewichte[0] === 10 ? "so viel wie die vier davor zusammen" : "am meisten"}: <Gewichte g={s.gewichte} />
              <br />
              In Saison 1 zählt nur die laufende, in Saison 2 die laufende und Saison 1, und so weiter.
            </>
          ) : (
            <>Es zählen die letzten fünf Saisons, die jüngste am meisten: <Gewichte g={s.gewichte} /></>
          )}
        </Schritt>
        {faktorBester && l1 ? (
          <Schritt n={4} titel={`Der Beste bekommt ${wort(faktorBester)} ${Math.abs(faktorBester - 3) < 0.05 ? "des Letzten" : "wie der Letzte"}`}>
            Liga 1: <b>{C(l1.max)}</b> für Platz 1 der Wertung, <b>{C(l1.min)}</b> für Platz {l1.klubs}. Dazwischen geht es gleichmäßig runter.
          </Schritt>
        ) : null}
        <Schritt n={5} titel={s.laufend ? "Gezahlt wird je Spieltag nach der Tabelle von heute" : "Gezahlt wird je Spieltag"}>
          {k && s.offen ? (
            <>Wer klettert, bekommt ab dem nächsten Spieltag mehr. Am <b>letzten Spieltag</b> gleicht eine <b>Korrekturbuchung</b> auf die Endtabelle aus.</>
          ) : k ? (
            <>
              Wer klettert, bekommt ab dem nächsten Spieltag mehr. Am <b>letzten Spieltag</b> gleicht eine <b>Korrekturbuchung</b> auf die Endtabelle aus. Was sie heute ausmachen würde, steht oben bei
              „Dein TV-Geld“.
            </>
          ) : (
            <>Wer klettert, bekommt ab dem nächsten Spieltag mehr. Was übrig bleibt, wird mit der Saisonabrechnung auf die Endtabelle ausgeglichen.</>
          )}
        </Schritt>
        <div
          className="tv-hinweisbox"
          title={`Ein Platz in Liga 2 zählt wie ${l1?.klubs ?? 20} plus Platz. Ein Aufsteiger bringt seine schwächeren Vorjahre mit${s.laufend ? ", aber die laufende Saison zählt am meisten: wer oben mitspielt, holt schnell auf" : ""}. Ein Absteiger steht in Liga 2 mit seinen guten Vorjahren weit oben.`}
          style={{ cursor: "help" }}
        >
          <b>Auf- und Absteiger</b> ⓘ
        </div>
      </div>
    </section>
  );
}

function Schritt({ n, titel, children }: { n: number; titel: string; children: React.ReactNode }) {
  return (
    <div className="tv-schritt">
      <span className="n">{n}</span>
      <div>
        <b>{titel}</b>
        <span>{children}</span>
      </div>
    </div>
  );
}

function Gewichte({ g }: { g: readonly number[] }) {
  return (
    <span className="tv-gewichte">
      {g.map((x) => (
        <i key={x}>{x}</i>
      ))}
    </span>
  );
}

export default function TvGelderAnsicht({ s }: { s: TvGelderSeite }) {
  return (
    <div className="st-sicht tv-sicht" data-testid="tv-gelder">
      <div className="tv-oben">
        <Weltwirtschaft s={s} />
        <Topf s={s} />
        <DeinTvGeld s={s} />
      </div>
      <Tabelle s={s} />
      <Verteilung s={s} />
    </div>
  );
}
