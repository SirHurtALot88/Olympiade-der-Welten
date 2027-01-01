"use client";

/**
 * ARENA-BLOCK DER GEBAEUDE-SEITE (30.11., Mockup public/mockups/gebaeude-modern-30-11.html): Schema der Arena, je Platzart ein Balken mit
 * Schritt-Zaehler und das Blatt "Ausbau planen". Der Schreibweg ist derselbe wie auf der Finanzseite (`onAktion` = `POST /api/arena`,
 * Server: `bauArenaAus`, hart gegen die Vorstands-Freigabe). Zahlen aus `lib/arena/*` (gezeigt = gebucht).
 */
import { useMemo, useState } from "react";

import type { GameState } from "@/lib/data/olyDataTypes";
import type { ArenaAktionFn } from "@/lib/arena/arena-aktion-typen";
import { ausbauErlaubt, BEREICH_NAME } from "@/lib/arena/arena-ausbau";
import {
  obergrenze,
  SCHRITT_GROESSE,
  ausbauPreis,
  offeneSchritte,
  ausbauVorschau,
  gesamtPlaetze,
  maxSchritte,
  preisJePlatz,
  rechneHeimspiel,
  runde2,
  schritteGebaut,
  DAUERKARTEN_LABEL,
} from "@/lib/arena/arena-modell";
import { arenaAktiv } from "@/lib/arena/arena-regel";
import { heimSpieltage, heimspieleDerSaison, holeArenaStand, istLiga1, letzteDreiSchnitt, ligaTabellenAnteil, sponsorStufen } from "@/lib/arena/arena-stand";
import { ARENA_BEREICHE, type ArenaBereich } from "@/lib/arena/arena-typen";

import { C, ganz, sperrGrund, type FreigabeAnsicht } from "@/app/foundation/facilities-v2/gebaeude-modell";
import { FreigabeKarte } from "@/app/foundation/facilities-v2/gebaeude-bits";
import { Delta } from "@/components/foundation/broadcast/Delta";

const FARBE: Record<ArenaBereich, string> = { steh: "var(--bc-gut)", sitz: "var(--bc-gast)", loge: "var(--bc-gold)" };
const zahl = (v: number, st = 1) => v.toLocaleString("de-DE", { minimumFractionDigits: st, maximumFractionDigits: st });

export type ArenaModell = ReturnType<typeof useArenaModell>;

export function useArenaModell(gameState: GameState, teamId: string, f: FreigabeAnsicht, kannSchreiben: boolean, onAktion: ArenaAktionFn | undefined) {
  const aktiv = arenaAktiv(gameState);
  const stand = useMemo(() => holeArenaStand(gameState, teamId), [gameState, teamId]);
  const liga1 = istLiga1(gameState, teamId);
  const heim = heimspieleDerSaison(gameState, teamId);
  const sponsor = sponsorStufen(gameState).get(teamId) ?? 0.5;
  const tabelle = ligaTabellenAnteil(gameState, teamId);
  const [plan, setPlan] = useState<Record<ArenaBereich, number>>({ steh: 0, sitz: 0, loge: 0 });
  const [geprueft, setGeprueft] = useState(false);
  const [laeuft, setLaeuft] = useState(false);
  const [meldung, setMeldung] = useState<{ ok: boolean; text: string } | null>(null);

  const vorschau = useMemo(
    () => ausbauVorschau({ plaetze: stand.plaetze, schritte: plan, fanbasis: stand.fanbasis, stimmung: stand.stimmung, liga1, sponsorStufe: sponsor, tabellenAnteil: tabelle, heimspiele: heim, massstab: stand.massstab }),
    [stand, plan, liga1, sponsor, tabelle, heim],
  );
  const heute = useMemo(
    () => rechneHeimspiel({ plaetze: stand.plaetze, fanbasis: stand.fanbasis, stimmung: stand.stimmung, liga1, sponsorStufe: sponsor, tabellenAnteil: tabelle, massstab: stand.massstab }),
    [stand, liga1, sponsor, tabelle],
  );
  const schnitt = letzteDreiSchnitt(stand);
  const auslastung = schnitt?.auslastung ?? heute.auslastung;
  const kosten = vorschau.kosten;
  const geplant = ARENA_BEREICHE.some((b) => plan[b] > 0);
  const unterhaltPlan = vorschau.unterhalt;
  const erlaubt = ausbauErlaubt(gameState);
  const sperre = !aktiv ? "Die neue Arena gilt ab der nächsten Saison." : !erlaubt ? "Während der Saisonabrechnung wird nicht gebaut." : sperrGrund(f, kosten);
  const naechstesHeim = heimSpieltage(gameState, teamId).find((i) => i >= (gameState.season.currentMatchday ?? 1)) ?? null;
  const dauer = stand.dauerkarten?.seasonId === stand.seasonId ? stand.dauerkarten : null;
  const ticketsSaison = runde2(heute.tickets * heim);

  const setzeSchritt = (b: ArenaBereich, d: number) => {
    setGeprueft(false);
    setMeldung(null);
    setPlan((p) => ({ ...p, [b]: Math.max(0, Math.min(offeneSchritte(b, stand.plaetze[b], stand.massstab), p[b] + d)) }));
  };
  const kannBauen = kannSchreiben && Boolean(onAktion) && aktiv && erlaubt && geplant && !sperre && !laeuft;
  const bauen = async () => {
    if (!onAktion || !kannBauen) return;
    if (!geprueft) {
      setGeprueft(true);
      return;
    }
    setLaeuft(true);
    const r = await onAktion({ aktion: "ausbau", schritte: plan, teamId });
    setLaeuft(false);
    setMeldung({ ok: r.ok, text: r.meldung });
    setGeprueft(false);
    if (r.ok) setPlan({ steh: 0, sitz: 0, loge: 0 });
  };
  return {
    aktiv, stand, liga1, heim, plan, vorschau, auslastung, kosten, geplant, unterhaltPlan, sperre, naechstesHeim, dauer, ticketsSaison,
    geprueft, laeuft, meldung, kannBauen, setzeSchritt, bauen, f, gesamt: gesamtPlaetze(stand.plaetze),
  };
}

function ArenaSchema({ a, sel }: { a: ArenaModell; sel: string }) {
  const p = a.stand.plaetze;
  const schritt = SCHRITT_GROESSE;
  const hoechstens = obergrenze(a.stand.massstab);
  const r = (b: ArenaBereich, plus: number) => 20 + 60 * Math.sqrt(Math.min(hoechstens[b], p[b] + plus * schritt[b]) / hoechstens[b]);
  const font = { fontFamily: "var(--schrift-zahl)" } as const;
  return (
    <svg viewBox="0 0 240 190" role="img" aria-label="Schema der Arena">
      <ellipse cx="120" cy="100" rx="112" ry="84" fill="none" stroke="rgba(244,230,196,.13)" strokeDasharray="3 4" />
      {(["steh", "sitz"] as const).map((b, i) => {
        const fx = i ? 0.92 : 1.38;
        const fy = i ? 0.64 : 1.02;
        return (
          <g key={b}>
            <ellipse cx="120" cy="100" rx={r(b, a.plan[b]) * fx} ry={r(b, a.plan[b]) * fy} fill="none" stroke={FARBE[b]} strokeWidth="2" strokeDasharray="4 4" opacity=".6" />
            <ellipse cx="120" cy="100" rx={r(b, 0) * fx} ry={r(b, 0) * fy} fill={FARBE[b]} opacity={i ? 0.5 : 0.28} stroke={FARBE[b]} strokeWidth={sel === b ? 3 : 1} />
          </g>
        );
      })}
      <rect x="92" y="84" width="56" height="32" rx="4" fill="#0c1017" stroke="rgba(244,230,196,.4)" />
      <path d="M120 84v32" stroke="rgba(244,230,196,.3)" />
      <circle cx="120" cy="100" r="6" fill="none" stroke="rgba(244,230,196,.3)" />
      <rect x="84" y="20" width="72" height="12" rx="3" fill={p.loge || a.plan.loge ? FARBE.loge : "none"} opacity={p.loge ? 0.8 : 0.35} stroke={FARBE.loge} strokeDasharray={p.loge ? "0" : "3 3"} />
      <text x="120" y="13" textAnchor="middle" fill="#9aa7ba" fontSize="9" style={font}>
        Logen {ganz(p.loge)}
      </text>
      <text x="120" y="186" textAnchor="middle" fill="#9aa7ba" fontSize="9" style={font}>
        gestrichelt = nach dem geplanten Ausbau
      </text>
    </svg>
  );
}

/** Der Arena-Block unten links: Schema, drei Platzart-Zeilen mit Schritt-Zaehler, Fans. */
export function ArenaBlock({ a, sel, onWaehle, beliebtheit, onOpenFinances }: { a: ArenaModell; sel: string; onWaehle: (b: ArenaBereich) => void; beliebtheit: number | null; onOpenFinances?: () => void }) {
  if (!a.aktiv) {
    return (
      <div className="geb-leer" data-testid="gebaeude-arena-aus">
        <b>Die neue Arena gilt ab der nächsten Saison.</b> In dieser Saison zählt noch das Gebäude „Arena-Ausbau“ in der Liste; beim Saisonwechsel wird es auf Steh, Sitz und Loge abgebildet.
      </div>
    );
  }
  const { stand } = a;
  const schritt = SCHRITT_GROESSE;
  const hoechstens = obergrenze(stand.massstab);
  return (
    <div className="geb-arena" data-testid="gebaeude-arena">
      <div className="geb-arena__schema">
        <ArenaSchema a={a} sel={sel} />
      </div>
      <div className="geb-arena__ber">
        {ARENA_BEREICHE.map((b) => {
          const z = a.vorschau.zeilen.find((x) => x.bereich === b)!;
          const gebaut = schritteGebaut(b, stand.plaetze[b], stand.massstab);
          const alle = maxSchritte(b, stand.massstab);
          const pro = schritt[b] * preisJePlatz(b, a.liga1, stand.massstab) * a.heim;
          const nach = stand.plaetze[b] + a.plan[b] * schritt[b];
          return (
            <div
              key={b}
              role="button"
              tabIndex={0}
              className={`geb-bz${sel === b ? " is-wahl" : ""}`}
              style={{ ["--bf" as string]: FARBE[b] }}
              data-testid={`gebaeude-arena-${b}`}
              onClick={() => onWaehle(b)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onWaehle(b);
                }
              }}
            >
              <div>
                <h4>{BEREICH_NAME[b]}</h4>
                <small className="bc-t">
                  {offeneSchritte(b, stand.plaetze[b], stand.massstab) > 0 ? `Schritt +${ganz(schritt[b])} · ${zahl(ausbauPreis(b, stand.plaetze[b], 1, stand.massstab), 2)} C` : "Obergrenze erreicht"}
                </small>
              </div>
              <div>
                <div className="geb-bz__bal" title={`Ausbaustand: ${ganz(stand.plaetze[b])} Plätze gebaut, höchstens ${ganz(hoechstens[b])}. Der Balken zeigt den Ausbau, nicht die Auslastung.`}>
                  <b style={{ width: `${(stand.plaetze[b] / hoechstens[b]) * 100}%` }} />
                  <em style={{ left: `${(stand.plaetze[b] / hoechstens[b]) * 100}%`, width: `${((a.plan[b] * schritt[b]) / hoechstens[b]) * 100}%` }} />
                  <span className="bc-t">
                    {ganz(nach)} / {ganz(hoechstens[b])}
                  </span>
                </div>
                <small className="bc-t">
                  {stand.plaetze[b] > 0 ? `Heimspiel zu ${Math.round((a.auslastung[b] ?? 0) * 100)} % gefüllt · ` : ""}
                  {gebaut} von {alle} Schritten gebaut
                </small>
              </div>
              <div>
                <strong className="bc-t">{a.plan[b] > 0 ? <Delta wert={z.nettoErwartet} nk={2} suffix="C" /> : <>bis <Delta wert={pro} nk={2} suffix="C" /></>}</strong>
                <small>{a.plan[b] > 0 ? "bringt ca. netto je Saison" : "ein Schritt, voll"}</small>
              </div>
              <div>
                <strong className="bc-t">{a.plan[b] > 0 ? C(z.kosten, 2) : "–"}</strong>
                <small className="bc-t">{a.plan[b] > 0 ? `+${ganz(a.plan[b] * schritt[b])} · Unterhalt +${zahl(z.unterhalt, 2)} C` : "kein Ausbau geplant"}</small>
              </div>
              <span className="geb-step" onClick={(e) => e.stopPropagation()}>
                <button type="button" aria-label={`${BEREICH_NAME[b]} weniger`} disabled={a.plan[b] <= 0} onClick={() => {
                    onWaehle(b);
                    a.setzeSchritt(b, -1);
                  }}>
                  −
                </button>
                <span className="bc-t">{a.plan[b]}</span>
                <button type="button" aria-label={`${BEREICH_NAME[b]} mehr`} disabled={z.amLimit} onClick={() => {
                    onWaehle(b);
                    a.setzeSchritt(b, 1);
                  }}>
                  +
                </button>
              </span>
            </div>
          );
        })}
      </div>
      <div className="geb-fans">
        <div>
          <span>Fanbasis</span>
          <b className="bc-t">{ganz(stand.fanbasis)}</b>
        </div>
        <div>
          <span>Stimmung</span>
          <b className="bc-t">{Math.round(stand.stimmung)}</b>
        </div>
        {beliebtheit != null ? (
          <div>
            <span>Beliebtheit</span>
            <b className="bc-t">× {zahl(beliebtheit, 2)}</b>
          </div>
        ) : null}
        <div>
          <span>Dauerkarten</span>
          <b>{a.dauer ? DAUERKARTEN_LABEL[a.dauer.stufe] : "noch nicht gewählt"}</b>
        </div>
        <div>
          <span>Nächstes Heimspiel</span>
          <b>{a.naechstesHeim != null ? `Spieltag ${a.naechstesHeim}` : "–"}</b>
        </div>
        {onOpenFinances ? (
          <button type="button" className="bc-btn bc-btn--klein" onClick={onOpenFinances}>
            Dauerkarten und Fans: Finanzen · Arena
          </button>
        ) : null}
      </div>
    </div>
  );
}

/** Das Blatt "Ausbau planen" rechts, wenn eine Platzart gewaehlt ist. */
export function ArenaBlatt({ a, sel, onWaehle, delegiert, kasse }: { a: ArenaModell; sel: string; onWaehle: (b: ArenaBereich) => void; delegiert: boolean; kasse: number }) {
  const { stand, vorschau } = a;
  const schritt = SCHRITT_GROESSE;
  const hoechstens = obergrenze(stand.massstab);
  const bringt = vorschau.nettoErwartet;
  const label = !a.geplant ? "Erst Schritte wählen" : a.geprueft ? `Ausbau bestätigen · ${C(a.kosten, 2)}` : `Ausbau prüfen · ${C(a.kosten, 2)}`;
  return (
    <>
      <div className="geb-bk">
        <em>Arena · Ausbau von Hand</em>
        <h2>Ausbau planen</h2>
        <p>
          Stehplätze und Sitzplätze in Schritten zu {ganz(schritt.steh)}, Logen zu {ganz(schritt.loge)}. Obergrenzen {ganz(hoechstens.steh)} / {ganz(hoechstens.sitz)} / {ganz(hoechstens.loge)}. Die Plätze zählen ab dem nächsten gebuchten Heimspiel. Kein Rückbau.
        </p>
      </div>
      <div className="geb-bi">
        {delegiert ? <KiHinweis /> : null}
        <div className="geb-leiter">
          <div className="geb-leiter__kopf">
            <span />
            <span>Bereich</span>
            <i>Schritte</i>
            <i>Kosten</i>
          </div>
          {ARENA_BEREICHE.map((b) => {
            const z = vorschau.zeilen.find((x) => x.bereich === b)!;
            return (
              <button key={b} type="button" className={a.plan[b] > 0 ? "is-ziel" : sel === b ? "is-jetzt" : undefined} onClick={() => onWaehle(b)}>
                <b style={{ color: FARBE[b] }}>●</b>
                <span>
                  {BEREICH_NAME[b]}{" "}
                  <span className="bc-t geb-leise">
                    {ganz(stand.plaetze[b])} → {ganz(stand.plaetze[b] + a.plan[b] * schritt[b])}
                  </span>
                </span>
                <i className="bc-t">{a.plan[b]}</i>
                <i className="bc-t">{a.plan[b] > 0 ? C(z.kosten, 2) : "–"}</i>
              </button>
            );
          })}
        </div>
        <div className="geb-vn">
          <div>
            <small>Kosten einmalig</small>
            <strong className="bc-t">{C(a.kosten, 2)}</strong>
          </div>
          <div>
            <small>Kasse danach</small>
            <strong className="bc-t">
              <s>{C(kasse, 2)} →</s> {C(kasse - a.kosten, 2)}
            </strong>
          </div>
          <div>
            <small>Unterhalt je Saison</small>
            <strong className="bc-t"><Delta wert={-a.unterhaltPlan} nk={2} suffix="C" /></strong>
          </div>
          <div>
            <small>Bringt ca. netto je Saison</small>
            <strong className="bc-t">{a.geplant ? <Delta wert={bringt} nk={2} suffix="C" /> : "–"}</strong>
          </div>
          <div className="geb-vn__breit">
            <small>Rechnet sich nach</small>
            <strong className="bc-t">{a.geplant ? (vorschau.bezahltErwartet == null ? "nie" : `${zahl(vorschau.bezahltErwartet, 1)} Saisons`) : "–"}</strong>{" "}
            <span className="geb-leise geb-klein">
              {a.geplant ? `bei der Nachfrage von heute; bei vollem Haus ${vorschau.bezahltVoll == null ? "nie" : `${zahl(vorschau.bezahltVoll, 1)} Saisons`}` : "Nachfrage von heute: Fanbasis und Stimmung"}
            </span>
          </div>
        </div>
        <FreigabeKarte f={a.f} kosten={a.kosten} />
        {a.sperre && a.geplant ? <p className="geb-meld is-w" data-testid="gebaeude-arena-sperre">{a.sperre}</p> : null}
        {a.meldung ? (
          <p className={`geb-meld ${a.meldung.ok ? "is-g" : "is-w"}`} role="status">
            {a.meldung.text}
          </p>
        ) : null}
      </div>
      <div className="geb-bf">
        <button type="button" className={`bc-btn bc-btn--haupt${a.kannBauen ? "" : " is-zu"}`} data-testid="gebaeude-arena-tun" disabled={!a.kannBauen} onClick={() => void a.bauen()}>
          {a.laeuft ? "Wird gebaut …" : label}
        </button>
      </div>
    </>
  );
}

export function KiHinweis() {
  return (
    <p className="geb-meld is-a">
      Gebäude sind an die KI delegiert. Sie baut nach denselben Regeln und lässt stehen, was du selbst setzt.
    </p>
  );
}
