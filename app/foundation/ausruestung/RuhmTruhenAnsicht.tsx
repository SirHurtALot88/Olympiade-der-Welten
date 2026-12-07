"use client";

/**
 * AUSRUESTUNG › RUHM UND TRUHEN (Ruhm-Regel 2, 05.12.). Vorlage: public/mockups/ruhm-truhen-modern-05-12.html, Erklaerung
 * docs/design/ruhm-truhen-mockup-05-12.md. Neu gebaut, nicht in die alte Seite eingehaengt.
 *
 * Die Seite rechnet nichts: Ruhm-Konto, Spieltags-Tafel, Truhen, Gutscheine kommen aus `baueRuhmSicht` (dieselben Funktionen wie die Buchung,
 * gezeigt = gebucht); geschrieben wird nur ueber `onOeffne` (POST /api/ausruestung).
 */
import {
  useMemo,
  useState,
  type CSSProperties,
  type ReactElement,
} from "react";

import { teilKurzzeile } from "@/lib/ausruestung/ausruestung-anzeige";
import {
  AUFWERTEN_TEILE,
  LAGER_PLAETZE,
  MATERIAL_LABEL,
  RUHM_ANTRITT,
  SELTENHEIT_LABEL,
  TRUHEN,
} from "@/lib/ausruestung/ausruestung-katalog";
import type {
  RuhmSicht,
  RuhmTagZeile,
} from "@/lib/ausruestung/ausruestung-ruhm-sicht";
import { verlaufAnzeige } from "@/lib/ausruestung/ausruestung-verlauf";
import { Delta } from "@/components/foundation/broadcast/Delta";
import type {
  LagerPlatz,
  TeamAusruestung,
  TruhenArt,
} from "@/lib/ausruestung/ausruestung-typen";

import "./ruhm-truhen.css";

const TRUHE_FARBE: Record<TruhenArt, string> = {
  holz: "#c98a4b",
  eisen: "#9fb0c8",
  gold: "#f0c35a",
};
const SELTENHEIT_FARBE: Record<string, string> = {
  standard: "#9aa7ba",
  selten: "#5aa2f0",
  episch: "#ac8af2",
  legendaer: "#f0c35a",
};

const ICONS: Record<string, ReactElement> = {
  ruhm: (
    <path d="M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6-5.4-3-5.4 3 1.2-6L3.3 9.3l6.1-.7z" />
  ),
  flag: <path d="M5 21V4M5 4h13l-3 4.5 3 4.5H5" />,
  pokal: (
    <path d="M7 4h10v5a5 5 0 01-10 0zM7 6H4c0 3 1 5 3.5 5M17 6h3c0 3-1 5-3.5 5M12 14v4M8 21h8M9 18h6" />
  ),
  auf: <path d="M12 20V5M5 12l7-7 7 7" />,
  hand: <path d="M3 12l4-4 4 3 3-3 7 5-4 5-4-2-3 2z" />,
};

function Ic({ name }: { name: string }) {
  return (
    <svg className="i" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      {ICONS[name]}
    </svg>
  );
}

/** Die Truhe des Mockups als SVG; Farbe ueber `--tf`. */
export function TruheBild({ art }: { art: TruhenArt }) {
  return (
    <svg
      viewBox="0 0 120 100"
      aria-hidden="true"
      style={{ "--tf": TRUHE_FARBE[art] } as CSSProperties}
    >
      <defs>
        <linearGradient id="rr-glanz" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="rgba(255,255,255,.34)" />
          <stop offset="1" stopColor="rgba(255,255,255,0)" />
        </linearGradient>
      </defs>
      <path d="M14 46 Q14 14 60 14 Q106 14 106 46 Z" fill="var(--tf)" />
      <path d="M14 46 Q14 14 60 14 Q106 14 106 46 Z" fill="url(#rr-glanz)" />
      <rect x="14" y="46" width="92" height="42" rx="3" fill="var(--tf)" />
      <rect
        x="14"
        y="46"
        width="92"
        height="42"
        rx="3"
        fill="rgba(0,0,0,.28)"
      />
      <rect x="12" y="42" width="96" height="8" rx="2" fill="rgba(0,0,0,.55)" />
      <path
        d="M30 18.5V88M90 18.5V88"
        stroke="rgba(0,0,0,.5)"
        strokeWidth="7"
      />
      <path
        d="M30 18.5V88M90 18.5V88"
        stroke="rgba(255,255,255,.22)"
        strokeWidth="1.5"
      />
      <rect
        x="52"
        y="38"
        width="16"
        height="20"
        rx="3"
        fill="#10141c"
        stroke="rgba(255,255,255,.4)"
        strokeWidth="1.5"
      />
      <circle cx="60" cy="46" r="2.6" fill="var(--tf)" />
      <path d="M60 47v6" stroke="var(--tf)" strokeWidth="2" />
      <rect x="14" y="84" width="92" height="5" rx="2" fill="rgba(0,0,0,.45)" />
    </svg>
  );
}

type SortSp = "tag" | "ant" | "pkt" | "fav" | "su";

export type RuhmTruhenAnsichtProps = {
  sicht: RuhmSicht;
  team: TeamAusruestung;
  matchdayIds: readonly string[] | null | undefined;
  darf: boolean;
  busy: boolean;
  onOeffne: (art: TruhenArt, aufwerten: boolean) => void;
  onZumLager: () => void;
  meldung: string | null;
};

function Chip({ c }: { c: RuhmTagZeile["chips"][number] }) {
  return (
    <span
      className={`chip ${c.art} to tll`}
      data-tip={c.favorit ? `${c.label}: Favorit geschlagen (+1)` : c.label}
    >
      <span>{c.label}</span>
      <b>{c.kurz}</b>
    </span>
  );
}

function Zahl({ n, plus }: { n: number; plus?: boolean }) {
  return n ? (
    <span className="z t">
      {plus ? <Delta wert={n} nk={0} /> : n}
    </span>
  ) : (
    <span className="z null t">0</span>
  );
}

export default function RuhmTruhenAnsicht({
  sicht,
  team,
  matchdayIds,
  darf,
  busy,
  onOeffne,
  onZumLager,
  meldung,
}: RuhmTruhenAnsichtProps) {
  const [sort, setSort] = useState<{ sp: SortSp; ab: boolean }>({
    sp: "tag",
    ab: true,
  });
  const [auf, setAuf] = useState<Partial<Record<TruhenArt, boolean>>>({});

  const tage = useMemo(() => {
    const zeilen = sicht.tage.map((t, i) => ({ t, i }));
    const wert: Record<SortSp, (x: { t: RuhmTagZeile; i: number }) => number> =
      {
        tag: (x) => x.i,
        ant: (x) => x.t.antritt,
        pkt: (x) => x.t.punkte,
        fav: (x) => x.t.favorit,
        su: (x) => x.t.summe,
      };
    return zeilen.sort(
      (a, b) =>
        (wert[sort.sp](a) - wert[sort.sp](b)) * (sort.ab ? -1 : 1) || b.i - a.i,
    );
  }, [sicht.tage, sort]);

  const h = sicht.herkunft;
  const verdient = h.antritt + h.punkte + h.favorit;
  const anteil = (x: number) =>
    `${((x / Math.max(1, verdient)) * 100).toFixed(1)}%`;
  const summe = sicht.tage.reduce(
    (a, t) => ({
      ant: a.ant + t.antritt,
      pkt: a.pkt + t.punkte,
      fav: a.fav + t.favorit,
      su: a.su + t.summe,
    }),
    { ant: 0, pkt: 0, fav: 0, su: 0 },
  );
  const kopf = (sp: SortSp, label: string, kl?: string) => (
    <button
      type="button"
      className={`${kl ?? ""}${sort.sp === sp ? " an" : ""}`}
      onClick={() => setSort((s) => ({ sp, ab: s.sp === sp ? !s.ab : true }))}
    >
      {label}
      {sort.sp === sp ? (sort.ab ? " ▾" : " ▴") : ""}
    </button>
  );

  const belegt = team.lager.length;
  const plaetze: Array<LagerPlatz | null> = Array.from(
    { length: LAGER_PLAETZE },
    (_, i) => team.lager[i] ?? null,
  );
  const kal = sicht.kalender;
  const g = sicht.gutscheine;
  const verlauf = [...team.verlauf].reverse();
  const lohn = (...arten: Array<TruhenArt | string>) => (
    <span className="lohn">
      {arten.map((a, i) =>
        a in TRUHE_FARBE ? (
          <i
            key={i}
            style={{ background: TRUHE_FARBE[a as TruhenArt] }}
            title={TRUHEN[a as TruhenArt].name}
          />
        ) : (
          <span key={i}>{a}</span>
        ),
      )}
    </span>
  );

  return (
    <div
      className="rr-work ruhm"
      data-testid="ruhm-truhen"
      data-regel2={sicht.regel2 ? "1" : "0"}
    >
      {/* ---------- links: Konto, Tafel ---------- */}
      <div className="sp-col">
        <section className="pan fest" aria-label="Ruhm-Konto">
          <div className="pk">
            <h2>Ruhm-Konto</h2>
            <span className="hin">woher dein Ruhm kommt</span>
            <span className="sp" />
            {sicht.regel2 ? (
              <span className="marke neu">Regel 2</span>
            ) : (
              <span className="marke leer">alte Regel</span>
            )}
          </div>
          <div className="konto">
            <div className="gross">
              <strong className="t" data-testid="ruhm-stand">
                {sicht.ruhm}
              </strong>
              <span>Ruhm auf dem Konto</span>
            </div>
            <div className="verg">
              {sicht.tageAnzahl > 0 ? (
                <>
                  In {sicht.tageAnzahl} Spielt
                  {sicht.tageAnzahl === 1 ? "ag" : "agen"} seit Regel 2{" "}
                  <strong className="t">{verdient}</strong> Ruhm verdient.
                  <br />
                  Davon <b>{h.antritt}</b> fürs Antreten, <b>{h.punkte}</b> aus
                  Duellpunkten, <b>{h.favorit}</b> für Favoritensiege.
                </>
              ) : sicht.regel2 ? (
                <>
                  Noch kein Spieltag unter Regel 2 gebucht.
                  <br />
                  Der nächste bringt dir <b>mindestens {RUHM_ANTRITT}</b> Ruhm,
                  auch ohne Punkte.
                </>
              ) : (
                <>
                  Nach der alten Regel bringt nur jeder Duellpunkt einen Ruhm.
                </>
              )}
              <div
                className="stapel"
                role="img"
                aria-label="Ruhm nach Herkunft"
              >
                <i
                  style={{
                    width: anteil(h.antritt),
                    background: "var(--q-antritt)",
                  }}
                />
                <i
                  style={{
                    width: anteil(h.punkte),
                    background: "var(--q-punkte)",
                  }}
                />
                <i
                  style={{
                    width: anteil(h.favorit),
                    background: "var(--q-favorit)",
                  }}
                />
              </div>
            </div>
          </div>
          <div className="quellen">
            <div className={`quelle${sicht.regel2 ? "" : " aus"}`}>
              <div className="kopf">
                <i style={{ background: "var(--q-antritt)" }} />
                <b>Antritt</b>
                <strong className="t">{h.antritt}</strong>
              </div>
              <small>
                {sicht.regel2
                  ? `+${RUHM_ANTRITT} je Spieltag, auch bei null Punkten`
                  : "gibt es in der alten Regel nicht"}
              </small>
            </div>
            <div className="quelle">
              <div className="kopf">
                <i style={{ background: "var(--q-punkte)" }} />
                <b>Duellpunkte</b>
                <strong className="t">{h.punkte}</strong>
              </div>
              <small>1 je Punkt: Sieg 2, Remis 1</small>
            </div>
            <div className={`quelle${sicht.regel2 ? "" : " aus"}`}>
              <div className="kopf">
                <i style={{ background: "var(--q-favorit)" }} />
                <b>Favoritensieg</b>
                <strong className="t">{h.favorit}</strong>
              </div>
              <small>
                {sicht.regel2
                  ? "+1, wenn der Gegner 4 Plätze besser erwartet war"
                  : "gibt es in der alten Regel nicht"}
              </small>
            </div>
          </div>
        </section>

        <section className="pan rest bil" aria-label="Ruhm je Spieltag">
          <div className="pk">
            <h2>Ruhm je Spieltag</h2>
            <span className="hin">
              {sicht.tageAnzahl} gebuchte Spieltage seit Regel 2
            </span>
          </div>
          <div className="tl">
            <div className="th">
              {kopf("tag", "Spieltag", "li")}
              <span className="li">Disziplinen</span>
              {kopf("ant", "Antritt")}
              {kopf("pkt", "Punkte")}
              {kopf("fav", "Favorit")}
              {kopf("su", "Ruhm")}
            </div>
            {sicht.regel2 &&
            sicht.naechsterSpieltag != null &&
            sort.sp === "tag" &&
            sort.ab ? (
              <div className="tz kommt">
                <span className="tag">
                  <small>kommt</small>Spieltag {sicht.naechsterSpieltag}
                </span>
                <span className="dis" />
                <span className="z t"><Delta wert={RUHM_ANTRITT} nk={0} /></span>
                <span className="z null">?</span>
                <span className="z null">?</span>
                <span className="su t">≥ {RUHM_ANTRITT}</span>
              </div>
            ) : null}
            {tage.length === 0 ? (
              <div className="leerh">
                Noch kein gebuchter Spieltag unter Regel 2. Die Tafel füllt sich
                nach dem nächsten Spieltag.
              </div>
            ) : null}
            {tage.map(({ t, i }) => (
              <div key={i} className="tz" data-testid="ruhm-tag">
                <span className="tag">
                  <small>{t.saison != null ? `Saison ${t.saison}` : ""}</small>
                  {t.nr != null ? `Spieltag ${t.nr}` : "Spieltag"}
                </span>
                <span className="dis">
                  {t.chips.map((c, j) => (
                    <Chip key={j} c={c} />
                  ))}
                </span>
                <Zahl n={t.antritt} plus />
                <Zahl n={t.punkte} plus />
                <Zahl n={t.favorit} plus />
                <span className="su t"><Delta wert={t.summe} nk={0} /></span>
              </div>
            ))}
            {tage.length > 0 ? (
              <div className="tz summe">
                <span className="tag">Summe</span>
                <span className="dis" />
                <span className="z t">{summe.ant}</span>
                <span className="z t">{summe.pkt}</span>
                <span className="z t">{summe.fav}</span>
                <span className="su t">{summe.su}</span>
              </div>
            ) : null}
          </div>
          <div className="kf">
            <span>
              <b>S</b> Sieg
            </span>
            <span>
              <b>R</b> Remis
            </span>
            <span>
              <b>N</b> Niederlage
            </span>
            <span>
              <b>1.</b> Platz in der Vierer-Runde
            </span>
            <span className="sp" />
            <span>Spalten zum Sortieren anklicken</span>
          </div>
        </section>
      </div>

      {/* ---------- Mitte: Truhen, Teile, Lager ---------- */}
      <div className="sp-col">
        <section className="pan rest" aria-label="Truhen">
          <div className="pk">
            <h2>Truhen</h2>
            <span className="hin">
              drei Funde, einer bleibt · Chance je Fund
              {sicht.regel2 ? " · Episch fällt ab sofort" : ""}
            </span>
            <span className="sp" />
            <span className="marke gold">nur für Ruhm · nie für Geld</span>
          </div>
          <div className="shop">
            {sicht.karten.map((k) => {
              const s = k.status;
              const aufOn = auf[k.art] === true && s.aufwerten != null;
              const info =
                k.gutscheine > 0 ? (
                  <b>
                    {k.gutscheine} Gutschein{k.gutscheine > 1 ? "e" : ""} liegt
                    bereit
                  </b>
                ) : s.grund === "kein_ruhm" ? (
                  <>
                    noch <em>{s.ruhmFehlt} Ruhm</em>
                    {k.spieltageBis
                      ? `, sicher in ${k.spieltageBis} Spieltag${k.spieltageBis > 1 ? "en" : ""}`
                      : ""}
                  </>
                ) : s.grund === "gold_abstand" ? (
                  <>
                    Gold für Ruhm wieder in{" "}
                    <em>{s.nochSpieltage} Spieltagen</em>
                  </>
                ) : s.grund === "kiste_offen" ? (
                  <>erst die offene Truhe wählen</>
                ) : (
                  <b>reicht: du hast {sicht.ruhm} Ruhm</b>
                );
              const ziel = s.aufwerten
                ? TRUHEN[s.aufwerten.ziel].name.replace("truhe", "")
                : "";
              return (
                <article
                  key={k.art}
                  className="truhe"
                  style={{ "--tf": TRUHE_FARBE[k.art] } as CSSProperties}
                  data-testid={`truhe-${k.art}`}
                >
                  <div className="bild">
                    <TruheBild
                      art={aufOn && s.aufwerten ? s.aufwerten.ziel : k.art}
                    />
                  </div>
                  <h3>{k.name}</h3>
                  <div className="preis">
                    <strong className="t">{k.ruhm}</strong>
                    <span>Ruhm</span>
                  </div>
                  <div className="fehlt">{info}</div>
                  <div className="chancen">
                    {k.chancen.map((c) => (
                      <div key={c.key} className="cz">
                        <span>{c.label}</span>
                        <span className="bahn">
                          <i
                            style={{
                              width: `${c.wert}%`,
                              background: `var(--s-${c.key})`,
                            }}
                          />
                        </span>
                        <b className="t">{c.wert} %</b>
                      </div>
                    ))}
                  </div>
                  <div className="akt">
                    {s.aufwerten ? (
                      <button
                        type="button"
                        className="aufw"
                        aria-pressed={aufOn}
                        disabled={!s.aufwerten.moeglich || busy}
                        onClick={() =>
                          setAuf((a) => ({ ...a, [k.art]: !aufOn }))
                        }
                        data-testid={`aufwerten-${k.art}`}
                      >
                        <span className="kaestchen">✓</span>
                        <span>
                          Aufwerten zu <b>{ziel}</b>
                        </span>
                        <span className="sp" />
                        <span className="t">
                          {Math.min(team.teile, s.aufwerten.teile)} /{" "}
                          {s.aufwerten.teile} Teile
                        </span>
                      </button>
                    ) : (
                      <span className="aufw leer">
                        {sicht.regel2
                          ? "die beste Truhe, nichts darüber"
                          : "Aufwerten gibt es erst mit Regel 2"}
                      </span>
                    )}
                    <button
                      type="button"
                      className="btn ja"
                      disabled={
                        !darf ||
                        busy ||
                        !s.moeglich ||
                        (aufOn && !s.aufwerten?.moeglich)
                      }
                      onClick={() => onOeffne(k.art, aufOn)}
                      data-testid={`oeffne-${k.art}`}
                    >
                      {s.bezahlung === "gutschein"
                        ? "Gutschein einlösen"
                        : `Für ${k.ruhm} Ruhm öffnen`}
                      {aufOn && s.aufwerten
                        ? ` + ${s.aufwerten.teile} Teile`
                        : ""}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
          {meldung ? (
            <div className="kf" role="status">
              <span>{meldung}</span>
            </div>
          ) : null}
        </section>

        {sicht.regel2 ? (
          <section className="pan fest" aria-label="Teile">
            <div className="pk">
              <h2>Teile: Truhe aufwerten</h2>
              <span className="hin">erste Verwendung der Teile</span>
              <span className="sp" />
              <span className="marke neu">neu</span>
            </div>
            <div className="teile">
              <div className="gross">
                <strong className="t" data-testid="teile-stand">
                  {team.teile}
                </strong>
                <span>Teile</span>
              </div>
              <div className="stufen">
                {(["holz", "eisen"] as const).map((von) => {
                  const zu: TruhenArt = von === "holz" ? "eisen" : "gold";
                  const n = AUFWERTEN_TEILE[von];
                  return (
                    <div key={von} className="stufe">
                      <span className="weg">
                        <i style={{ background: TRUHE_FARBE[von] }} />
                        {TRUHEN[von].name.replace("truhe", "")}{" "}
                        <span className="null">wird</span>{" "}
                        <i style={{ background: TRUHE_FARBE[zu] }} />
                        {TRUHEN[zu].name.replace("truhe", "")}
                      </span>
                      <span className="bahn">
                        <i
                          style={
                            {
                              width: `${Math.min(100, (team.teile / n) * 100)}%`,
                              "--von": TRUHE_FARBE[von],
                              "--zu": TRUHE_FARBE[zu],
                            } as CSSProperties
                          }
                        />
                      </span>
                      <span className="st t">
                        {team.teile >= n ? (
                          <>
                            <b>bereit</b> · {n} Teile
                          </>
                        ) : (
                          `${team.teile} von ${n} Teilen`
                        )}
                      </span>
                    </div>
                  );
                })}
              </div>
              <p>
                Teile kommen aus den zwei Funden, die du nicht nimmst, und vom
                Zerlegen. Beim Öffnen dazuzahlen: die bessere Truhe zum Preis
                der kleineren.
              </p>
            </div>
          </section>
        ) : null}

        <section className="pan fest" aria-label="Lager">
          <div className="pk">
            <h2>
              Lager · {belegt} von {LAGER_PLAETZE}
            </h2>
            <span className="hin">
              {belegt
                ? "im Reiter Lager im Detail"
                : "noch leer: Truhen füllen es"}
            </span>
            <span className="sp" />
            <button type="button" className="btn klein" onClick={onZumLager}>
              Zum Lager
            </button>
          </div>
          <div className="plaetze">
            {plaetze.map((p, i) =>
              !p ? (
                <div key={i} className="platz" />
              ) : p.art === "teil" ? (
                <button
                  key={i}
                  type="button"
                  className="platz voll"
                  style={
                    {
                      "--sf": SELTENHEIT_FARBE[p.teil.seltenheit],
                    } as CSSProperties
                  }
                  onClick={onZumLager}
                  title={`${p.teil.name}: ${teilKurzzeile(p.teil)}`}
                >
                  <span>{SELTENHEIT_LABEL[p.teil.seltenheit]}</span>
                </button>
              ) : (
                <button
                  key={i}
                  type="button"
                  className="platz voll"
                  style={{ "--sf": "var(--s-material)" } as CSSProperties}
                  onClick={onZumLager}
                  title={MATERIAL_LABEL[p.stapel.material]}
                >
                  <span className="mat">×{p.stapel.anzahl}</span>
                  <span>{MATERIAL_LABEL[p.stapel.material]}</span>
                </button>
              ),
            )}
          </div>
        </section>
      </div>

      {/* ---------- rechts: Gutscheine, Verlauf ---------- */}
      <div className="sp-col">
        <section className="pan fest" aria-label="Gutscheine">
          <div className="pk">
            <h2>Gutscheine</h2>
            <span className="hin">Truhen, die du dir erspielst</span>
          </div>
          <div className="guts">
            {(["holz", "eisen", "gold"] as const).map((art) => (
              <div
                key={art}
                className={`gut${g[art] ? "" : " null"}`}
                style={{ "--tf": TRUHE_FARBE[art] } as CSSProperties}
                data-testid={`gutschein-${art}`}
              >
                <TruheBild art={art} />
                <strong className="t">{g[art]}</strong>
                <span>{TRUHEN[art].name.replace("truhe", "")}</span>
              </div>
            ))}
          </div>
          <div className="kal">
            {sicht.regel2 ? (
              <>
                <div className="kz">
                  <span className="ic">
                    <Ic name="flag" />
                  </span>
                  <div>
                    <b>Halbzeit und Saisonende · je Liga</b>
                    <small>
                      Platz 1 Gold, Platz 2 und 3 Eisen.{" "}
                      {kal.platz != null ? (
                        <>
                          Du:{" "}
                          <u>
                            Platz {kal.platz}
                            {kal.ligaGroesse ? ` von ${kal.ligaGroesse}` : ""}
                          </u>
                          ,{" "}
                        </>
                      ) : null}
                      {kal.halbzeitIn > 0
                        ? `Halbzeit in ${kal.halbzeitIn} Spieltag${kal.halbzeitIn === 1 ? "" : "en"}.`
                        : `Saisonende in ${kal.endeIn} Spieltag${kal.endeIn === 1 ? "" : "en"}.`}
                    </small>
                  </div>
                  {lohn("gold", "eisen", "eisen")}
                </div>
                <div className="kz">
                  <span className="ic">
                    <Ic name="auf" />
                  </span>
                  <div>
                    <b>
                      Überflieger · Halbzeit und Saisonende{" "}
                      <span className="marke neu">neu</span>
                    </b>
                    <small>
                      Die 3 Teams je Liga mit dem größten Plus zur Erwartung.{" "}
                      {kal.erwartung != null && kal.platz != null ? (
                        <>
                          Du: erwartet {Math.round(kal.erwartung)}., aktuell{" "}
                          {kal.platz}.,{" "}
                          <em>
                            {kal.ueberfliegerDabei
                              ? "derzeit dabei"
                              : "derzeit nicht dabei"}
                          </em>
                          .
                        </>
                      ) : null}
                    </small>
                  </div>
                  {lohn("eisen", "× 3")}
                </div>
                <div className="kz">
                  <span className="ic">
                    <Ic name="pokal" />
                  </span>
                  <div>
                    <b>
                      Saison-Award <span className="marke neu">neu</span>
                    </b>
                    <small>
                      Jeder Award bringt dem Team des Gewinners eine Eisentruhe,
                      höchstens eine je Team
                      {kal.awardsGebucht ? " (diese Saison schon gebucht)" : ""}
                      .
                    </small>
                  </div>
                  {lohn("eisen")}
                </div>
                <div className="kz">
                  <span className="ic">
                    <Ic name="hand" />
                  </span>
                  <div>
                    <b>
                      Sponsorentermin · 2 je Saison{" "}
                      <span className="marke neu">neu</span>
                    </b>
                    <small>
                      Neue Antwort: Eisentruhe statt 1,5 C. Kein Kauf, der
                      Sponsor zahlt in Ware.
                      {kal.sponsorOffen > 0
                        ? ` Bei dir wartet ${kal.sponsorOffen} Termin.`
                        : ""}
                    </small>
                  </div>
                  {lohn("eisen")}
                </div>
                <div className="kz">
                  <span className="ic">
                    <Ic name="ruhm" />
                  </span>
                  <div>
                    <b>Tagesbester einer Disziplin</b>
                    <small>
                      Bester der Liga in einer Disziplin des Spieltags,
                      höchstens einer je Spieltag.
                    </small>
                  </div>
                  {lohn("holz")}
                </div>
              </>
            ) : (
              <>
                <div className="kz">
                  <span className="ic">
                    <Ic name="flag" />
                  </span>
                  <div>
                    <b>Halbzeit und Saisonende</b>
                    <small>
                      Gold für die besten drei von allen Teams, beide Ligen
                      gemischt.
                    </small>
                  </div>
                  {lohn("gold", "gold", "gold")}
                </div>
                <div className="kz">
                  <span className="ic">
                    <Ic name="ruhm" />
                  </span>
                  <div>
                    <b>Tagesbester einer Disziplin</b>
                    <small>
                      Bester der Liga in einer Disziplin des Spieltags,
                      höchstens einer je Spieltag.
                    </small>
                  </div>
                  {lohn("holz")}
                </div>
              </>
            )}
          </div>
        </section>

        <section className="pan rest" aria-label="Verlauf">
          <div className="pk">
            <h2>Verlauf</h2>
            <span className="hin">Spieltage beim Namen, das Neueste oben</span>
          </div>
          <div className="vl">
            {verlauf.length === 0 ? (
              <div className="leerh">Noch nichts passiert.</div>
            ) : null}
            {verlauf.map((v, i) => {
              const a = verlaufAnzeige(v, matchdayIds);
              const farbe = /Gold/.test(a.text)
                ? "var(--gold)"
                : /Eisen/.test(a.text)
                  ? "var(--eisen)"
                  : /Holz/.test(a.text)
                    ? "var(--holz)"
                    : "var(--gold)";
              return (
                <div
                  key={i}
                  className="vz"
                  style={{ "--vf": farbe } as CSSProperties}
                >
                  <i />
                  <small>{a.kopf}</small>
                  <div title={a.text}>{a.text}</div>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
