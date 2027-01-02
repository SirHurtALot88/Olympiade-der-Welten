"use client";

/**
 * SCOUTING im neuen Stil (29.11.). Vorlage: public/mockups/scouting-modern-18-11.html, Bau docs/design/seiten-formbilanz-scouting-einstellungen-29-11.md.
 * Neu gebaut, nicht in die alte Seite eingehaengt (Chris, 18.11.): sie loest `ScoutingCenterV2NewLook` samt `ScoutingPriorityQueue`,
 * `ScoutingShortlistBoard`, `ScoutingReportPanel`, `ScoutingKnowledgeLadder`, `ScoutGradeRing` und `ScoutVerdictReport` ab.
 *
 * Zwei Ansichten (Reiter im Regieband der Shell, `activeTab`): UEBERSICHT (Office | Wunschliste | Kurzprofil) und SCOUTING REPORT
 * (Wunschliste | Bericht | Einordnung im Kader). Der dritte Reiter „Merkliste“ gehoert der Merkliste-Seite.
 * Gezeigt = gebucht: alle Zahlen kommen aus den Props der Shell (Scouting-Pipeline, Wunschliste mit Urteil, Scouting-Report des
 * gewaehlten Spielers). SCOUTING-NEBEL: Intel, Stufe, CA/PO und Spannen kommen schon vom Server gestuft (nie ein verdeckter Wert); sortiert
 * wird nach der SICHTBAREN Stufe, bei Gleichstand nach Name. Marktwert: eigene genau, Fremde je nach Wissen als Spanne (sortiert nach dem unteren Rand).
 * Mehrspieler: Team, Wunschliste und Pipeline gehoeren dem aktiven Manager-Team (kommt vom Aufrufer), nichts ist fest verdrahtet.
 */
import { useMemo, useState } from "react";

import DisciplineIcon from "@/app/foundation/DisciplineIcon";
import { getClassIconSrc } from "@/app/foundation/classVisuals";
import { klassenKartenfarbe } from "@/app/foundation/KlassenFarbTag";
import { SkalaSchild, WertBalken, WertKaestchen } from "@/components/foundation/broadcast/WertKaestchen";
import { NamenLink } from "@/components/foundation/broadcast/NamenLink";
import { getPlayerPortraitBrowserUrl } from "@/lib/data/mediaAssets";
import { formatTransfermarktCurrency } from "@/lib/market/transfermarkt-formatting-contract";
import { formatScoutedImpactDelta } from "@/lib/market/transfermarkt-scouting";
import { scoutNoteFarbe } from "@/lib/scouting/scout-plan-note";
import type { GescouteterSpieler } from "@/lib/scouting/scout-uebersicht-gescoutet";
import type { ScoutVerdict } from "@/lib/scouting/scout-verdict-service";
import type { ScoutingReportData } from "@/lib/scouting/scouting-report-service";

import type {
  ScoutingHubV2ClientProps,
  ScoutingHubV2WatchTarget,
  ScoutingQueueRow,
} from "./scouting-modern-types";
import "./scouting-modern.css";
import { traitAnzeige } from "@/lib/traits/trait-anzeige";
import { tastenBereich, tastenListe } from "@/lib/foundation/tastatur-fenster";
import { useSeitenStand } from "@/lib/foundation/use-seiten-stand";
import { SpielerLink } from "@/components/foundation/broadcast";

const STUFEN = [
  { level: 0, label: "Gesichtet" },
  { level: 1, label: "Beobachtet" },
  { level: 2, label: "Analysiert" },
  { level: 3, label: "Vertieft" },
  { level: 4, label: "Durchleuchtet" },
  { level: 5, label: "Vollständig" },
] as const;

const ACHSEN = [
  ["pow", "POW"],
  ["spe", "SPE"],
  ["men", "MEN"],
  ["soc", "SOC"],
] as const;

const POTENTIAL_BAND_LABEL: Record<string, string> = { elite: "Elite", high: "Hoch", medium: "Mittel", low: "Niedrig", unknown: "Unbekannt" };

/** Glossar-Tooltips der Spaltenkoepfe (Audit „markt" S2: unerklaerte Kuerzel). */
const KOPF_TIPP: Partial<Record<string, string>> = {
  intel: "Scouting-Fortschritt für diesen Spieler: 100 % = vollständig gescoutet, echte Werte statt Stufen.",
  stufe: "Erkenntnisstufe 0 bis 5 (Büro-Stufe plus Intel / 25).",
  ca: "Stärke heute (gestuft nach Scouting-Stand), dieselbe Skala wie im Profil.",
  po: "Potenzial, wie weit die Entwicklung reicht (gestuft nach Scouting-Stand). 100 = Attribut-Schnitt 78.",
  fee: "Marktwert. Bei fremden Spielern je nach Scouting eine Spanne, sortiert nach dem unteren Wert.",
};

type SortKey = "rang" | "name" | "status" | "intel" | "stufe" | "ca" | "po" | "fee";

const de = (v: number, nk = 1) => v.toLocaleString("de-DE", { minimumFractionDigits: nk, maximumFractionDigits: nk });

/** Fuehrende Zahl aus einer Anzeige-Spanne („12–14“, „3,5★“), nur zum SORTIEREN der bereits gestuften Anzeige. */
function fuehrendeZahl(text: string | null | undefined): number | null {
  if (!text) return null;
  const m = text.replace(",", ".").match(/(\d+(?:\.\d+)?)/);
  return m ? Number(m[1]) : null;
}
function geldZahl(text: string | null | undefined): number | null {
  if (!text || text === "—") return null;
  // Eine Spanne („6 bis 12 C“) sortiert nach dem unteren Wert.
  const bereinigt = text.split(" bis ")[0].replace(/[^\d,.-]/g, "").replace(/\./g, "").replace(",", ".");
  const n = Number(bereinigt);
  return Number.isFinite(n) ? n : null;
}

type Status = { id: "fokus" | "fertig" | "aktiv" | "wartet"; label: string; klasse: string; rang: number };
function statusVon(e: ScoutingQueueRow): Status {
  if (e.isFocusTarget && !e.isFullyScouted) return { id: "fokus", label: "Fokus", klasse: "g", rang: 0 };
  if (e.isFullyScouted) return { id: "fertig", label: "Kaufbereit", klasse: "p", rang: 1 };
  const q = e.queueState ?? (e.isActiveSlot ? "active" : "waiting");
  if (q === "active") return { id: "aktiv", label: "Aktiv", klasse: "n", rang: 2 };
  return { id: "wartet", label: "Wartet", klasse: "", rang: 3 };
}

function tonVon(v: ScoutVerdict | null | undefined): string {
  const farbe = scoutNoteFarbe(v?.displayWholeGrade);
  return farbe ? `var(--stufe-${farbe})` : "var(--bc-stumm)";
}

/* ------------------------------------------------------------------ Bausteine */

function Ring({ e, gross = false }: { e: ScoutingQueueRow; gross?: boolean }) {
  const v = e.verdict;
  const pr = Math.max(0, Math.min(100, v?.scoutingPercent ?? e.certainty));
  const u = 2 * Math.PI * 16;
  const farbe = tonVon(v);
  return (
    <span className={`scm-ring${gross ? " g" : ""}`} title={v ? `Scout-Urteil: ${v.recommendation}` : "Noch kein Urteil"} data-testid="scout-grade-ring">
      <svg viewBox="0 0 40 40" aria-hidden="true">
        <circle cx="20" cy="20" r="16" fill="none" stroke="rgba(255,255,255,.1)" strokeWidth={gross ? 3.4 : 4} />
        <circle
          cx="20"
          cy="20"
          r="16"
          fill="none"
          stroke={farbe}
          strokeWidth={gross ? 3.4 : 4}
          strokeLinecap="round"
          strokeDasharray={`${((u * pr) / 100).toFixed(1)} ${u.toFixed(1)}`}
          transform="rotate(-90 20 20)"
        />
      </svg>
      <b style={{ color: farbe }}>{v?.gradeDisplay ?? "?"}</b>
      {gross ? <small>{pr} %</small> : null}
    </span>
  );
}

function St5({ n }: { n: number }) {
  return (
    <span className="scm-st5" title={`Erkenntnisstufe ${n} von 5`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <i key={i} className={i <= n ? "a" : undefined} />
      ))}
    </span>
  );
}

function Portrait({ id, name, gross = false }: { id: string; name: string; gross?: boolean }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img className={`scm-ptr${gross ? " g" : ""}`} src={getPlayerPortraitBrowserUrl(id, null, null) ?? undefined} alt={name} loading="lazy" />
  );
}

function KlasseZeile({ klasse, rasse }: { klasse: string; rasse: string }) {
  const f = klassenKartenfarbe(klasse);
  const ik = getClassIconSrc(klasse);
  return (
    <small className="scm-kl" style={f ? { color: f.farbe } : undefined}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {ik ? <img src={ik} alt="" /> : null}
      {klasse} · {rasse}
    </small>
  );
}

function Mk({ klasse = "", children }: { klasse?: string; children: React.ReactNode }) {
  return <span className={`scm-mk ${klasse}`}>{children}</span>;
}

/* ------------------------------------------------------------------ Seite */

export default function ScoutingModern(props: ScoutingHubV2ClientProps) {
  const {
    teamName,
    scoutingFacilityLevel,
    scoutingFacilityLabel,
    disclosureLevel,
    visibleAtTier,
    hiddenAtTier,
    baseInfoAlwaysVisible,
    activeScoutTargets = [],
    bookmarkedTargets = [],
    scoutPipeline = null,
    activeTab = "overview",
    onActiveTabChange,
    scoutingNebelAus = false,
    onOpenMarket,
    onOpenFacilities,
    onOpenPlayer,
    queueEntries = [],
    gescoutete = [],
    focusEtaLabel = null,
    wishlistSlotLimit = null,
    onReorderQueue,
    onRemoveFromQueue,
    report = null,
    selectedReportPlayerId = null,
    onSelectReportPlayer,
    stufenGrenzen = {},
  } = props;
  const ansicht = activeTab === "reports" ? "report" : "uebersicht";

  const [sortKey, setSortKey] = useSeitenStand<SortKey>("scouting:sortKey", "rang");
  const [sortAuf, setSortAuf] = useSeitenStand("scouting:sortAuf", true);
  const [lokalSel, setLokalSel] = useSeitenStand<string | null>("scouting:lokalSel", null);

  const targets = useMemo(() => new Map([...activeScoutTargets, ...bookmarkedTargets].map((t) => [t.playerId, t] as const)), [activeScoutTargets, bookmarkedTargets]);
  const gewaehlteId = selectedReportPlayerId ?? lokalSel ?? queueEntries[0]?.playerId ?? null;
  const gewaehlt = queueEntries.find((e) => e.playerId === gewaehlteId) ?? queueEntries[0] ?? null;
  const reportGewaehlt = report && gewaehlt && report.playerId === gewaehlt.playerId ? report : null;

  const waehle = (id: string) => {
    setLokalSel(id);
    onSelectReportPlayer?.(id);
  };

  const kaufbereit = queueEntries.filter((e) => e.isFullyScouted).length;
  const belegt = scoutPipeline?.occupiedSlots ?? queueEntries.filter((e) => !e.isFullyScouted && (e.queueState ?? (e.isActiveSlot ? "active" : "waiting")) === "active").length;
  const maxSlots = scoutPipeline?.maxSlots ?? wishlistSlotLimit ?? null;
  const fokus = queueEntries.find((e) => e.isFocusTarget && !e.isFullyScouted) ?? null;

  const zeilen = useMemo(() => {
    const wert = (e: ScoutingQueueRow, i: number): number | string => {
      const t = targets.get(e.playerId);
      switch (sortKey) {
        case "name":
          return e.playerName;
        case "status":
          return statusVon(e).rang;
        case "intel":
          return e.certainty;
        case "stufe":
          return e.effectiveScoutingLevel;
        case "ca":
          return fuehrendeZahl(t?.caDisplay) ?? -1;
        case "po":
          return fuehrendeZahl(t?.poDisplay) ?? -1;
        case "fee":
          return geldZahl(t?.marketValue) ?? -1;
        default:
          return i;
      }
    };
    const mitRang = queueEntries.map((e, i) => ({ e, rang: i + 1 }));
    if (sortKey === "rang") return sortAuf ? mitRang : [...mitRang].reverse();
    return [...mitRang].sort((a, b) => {
      const x = wert(a.e, a.rang);
      const y = wert(b.e, b.rang);
      const d = typeof x === "string" ? x.localeCompare(y as string, "de") : (x as number) - (y as number);
      return (sortAuf ? d : -d) || a.e.playerName.localeCompare(b.e.playerName, "de");
    });
  }, [queueEntries, sortKey, sortAuf, targets]);
  const klickSort = (k: SortKey) => {
    if (k === sortKey) setSortAuf((a) => !a);
    else {
      setSortKey(k);
      setSortAuf(k === "rang" || k === "name" || k === "status");
    }
  };
  const kopf = (k: SortKey, text: string, rechts = false) => (
    <button type="button" className={`${sortKey === k ? "is-an" : ""}${rechts ? " r" : ""}`} title={KOPF_TIPP[k]} onClick={() => klickSort(k)} data-testid={`scouting-sort-${k}`}>
      {text}
      {sortKey === k ? (sortAuf ? " ▲" : " ▼") : ""}
    </button>
  );
  const umordnen = sortKey === "rang" && sortAuf;

  const nebelBand = scoutingNebelAus ? (
    <div className="scm-nb" data-testid="scouting-nebel-aus">
      <b>Scouting-Nebel ist für diesen Spielstand aus.</b> Alle Werte sind exakt, Slots und Tempo haben keine Wirkung. Umschalten: Einstellungen → Spielregeln.
    </div>
  ) : null;

  /* ---- Kopf */
  const kopfzeile = (
    <header className="scm-kopf" data-testid="scouting-kopf">
      <span className="scm-dach">
        Scouting › {teamName} · {scoutingFacilityLevel > 0 ? `${scoutingFacilityLabel} Stufe ${scoutingFacilityLevel} von 5` : `${scoutingFacilityLabel} nicht gebaut`}
      </span>
      <div className="scm-kpis">
        <div>
          <small>Slots</small>
          <strong className="bc-t">
            {belegt}
            {maxSlots != null ? <span> / {maxSlots}</span> : null}
          </strong>
        </div>
        <div>
          <small>Kaufbereit</small>
          <strong className={`bc-t${kaufbereit ? " plus" : ""}`}>{kaufbereit}</strong>
        </div>
        <div>
          <small>Fokus</small>
          <strong className="bc-t scm-fokusname">{fokus?.playerName ?? "—"}</strong>
        </div>
        <div>
          <small>Nebel</small>
          <strong className={`bc-t${scoutingNebelAus ? " gold" : ""}`}>{scoutingNebelAus ? "aus" : "an"}</strong>
        </div>
      </div>
    </header>
  );

  /* ---- Office */
  const office = (
    <section className="scm-pan" data-testid="scouting-office" aria-label="Scouting-Büro" {...tastenBereich()}>
      <div className="scm-pk">
        <h2>Scouting-Büro</h2>
        <span className="sp" />
        {scoutingFacilityLevel > 0 ? <Mk klasse="g">Stufe {scoutingFacilityLevel} von 5</Mk> : <Mk klasse="w">nicht gebaut</Mk>}
      </div>
      <div className="scm-pb">
        {scoutingFacilityLevel <= 0 ? (
          <>
            <p className="scm-hinw">Noch kein Scouting-Büro gebaut: die Warteschlange läuft ohne Fortschritt. Bau eins, damit Fokus-Ziele Intel sammeln.</p>
            {onOpenFacilities ? (
              <button type="button" className="scm-kn gold" onClick={onOpenFacilities}>
                Scouting-Büro bauen
              </button>
            ) : null}
          </>
        ) : (
          <>
            {scoutPipeline ? (
              <>
                <div className="scm-kas3">
                  <div className="ka">
                    <small>Slots</small>
                    <strong className="bc-t">
                      {scoutPipeline.draftSuspended ? scoutPipeline.occupiedSlots : `${scoutPipeline.occupiedSlots} / ${scoutPipeline.maxSlots}`}
                    </strong>
                    <small>{scoutPipeline.draftSuspended ? "ohne Limit (Draft)" : "belegt"}</small>
                  </div>
                  <div className="ka">
                    <small>Basis-Tempo</small>
                    <strong className="bc-t">+{scoutPipeline.tickGain}</strong>
                    <small>% je Spieltag</small>
                  </div>
                  <div className="ka">
                    <small>Passiv</small>
                    <strong className="bc-t">
                      {scoutPipeline.passiveActive} / {scoutPipeline.passiveSlots}
                    </strong>
                    <small>läuft nebenher</small>
                  </div>
                </div>
                <div className="scm-ab">
                  <b>Tempo je Spieltag</b>
                  <span>Fokus-Ziel fest, die anderen vom Basis-Tempo</span>
                </div>
                <div className="scm-tp">
                  <span>
                    Fokus-Ziel<small>ein Spieler, den du auswählst (Platz 1) · fest</small>
                  </span>
                  <b className="bc-t plus">+{scoutPipeline.focusTickGain} %</b>
                </div>
                <div className="scm-tp">
                  <span>
                    Wunschliste<small>die obersten nicht fertigen Einträge · Basis +{scoutPipeline.wishlistTickGain - scoutPipeline.tickGain}</small>
                  </span>
                  <b className="bc-t">+{scoutPipeline.wishlistTickGain} %</b>
                </div>
                <div className="scm-tp">
                  <span>
                    Passiv<small>das Büro wählt selbst · Basis −{scoutPipeline.tickGain - scoutPipeline.passiveTickGain}</small>
                  </span>
                  <b className="bc-t">+{scoutPipeline.passiveTickGain} %</b>
                </div>
              </>
            ) : null}
            {onOpenFacilities ? (
              <button type="button" className="scm-kn" onClick={onOpenFacilities}>
                {scoutingFacilityLevel < 5 ? "Gebäude öffnen: mehr Slots und Tempo ›" : "Gebäude öffnen ›"}
              </button>
            ) : null}
          </>
        )}
        <div className="scm-ab" title="Erkenntnisstufe = Büro-Stufe + Intel / 25">
          <b>Erkenntnisleiter</b>
        </div>
        <div className="scm-leiter" role="list" aria-label="Erkenntnisstufen" title={`Mit Büro-Stufe ${disclosureLevel} startet jeder Spieler schon auf Stufe ${disclosureLevel}. Eigene Spieler sind immer vollständig bekannt.`}>
          {STUFEN.map((s) => (
            <div key={s.level} role="listitem" className={`lt${s.level <= disclosureLevel ? " e" : ""}${s.level === disclosureLevel ? " j" : ""}`}>
              <i>{s.level}</i>
              <span>{s.label}</span>
            </div>
          ))}
        </div>
        <div className="scm-pillen">
          {baseInfoAlwaysVisible.map((t) => (
            <Mk key={`b${t}`}>{t}</Mk>
          ))}
          {visibleAtTier.map((t) => (
            <Mk key={`s${t}`} klasse="p">
              ✓ {t}
            </Mk>
          ))}
          {hiddenAtTier.map((t) => (
            <Mk key={`h${t}`} klasse="q">
              verdeckt: {t}
            </Mk>
          ))}
        </div>
      </div>
    </section>
  );

  /* ---- Wunschliste (Tabelle) */
  const liste = (
    <section className="scm-pan scm-pan-mitte" data-testid="scouting-wunschliste" aria-label="Wunschliste" {...tastenListe('[data-testid="scouting-queue-row"]', { haupt: true })}>
      <div className="scm-pk">
        <h2>Wunschliste</h2>
        <small title="Die Wunschliste ist die Scouting-Liste. Die Merkliste (Stern) ist ein eigenes Lesezeichen je Manager.">Reihenfolge = Priorität</small>
        <span className="sp" />
        <span className="zz">{kaufbereit} kaufbereit</span>
        <button type="button" className="scm-lk" onClick={onOpenMarket}>
          Transfermarkt öffnen ›
        </button>
      </div>
      <div className="scm-pb scm-pb-tab">
        {nebelBand}
        {queueEntries.length === 0 ? (
          <div className="scm-leer" data-testid="scouting-queue-empty">
            <h3>Noch niemand auf der Wunschliste</h3>
            <p>Merke Spieler im Transfermarkt vor: sie erscheinen hier und das Büro scoutet sie in der Reihenfolge der Liste.</p>
          </div>
        ) : (
          <>
            <div className="scm-wz kopf">
              {kopf("rang", "#", true)}
              <span />
              <span />
              {kopf("name", "Spieler")}
              <span>Team</span>
              {kopf("status", "Status")}
              {kopf("intel", "Intel")}
              {kopf("stufe", "Stufe")}
              {kopf("ca", "Stärke", true)}
              {kopf("po", "Potenzial", true)}
              <span>Note</span>
              {kopf("fee", "Marktwert", true)}
              <span className="r">Top-6</span>
            </div>
            <div className="scm-wl" data-testid="scouting-queue">
              {zeilen.map(({ e, rang }) => {
                const s = statusVon(e);
                const t: ScoutingHubV2WatchTarget | undefined = targets.get(e.playerId);
                const sel = gewaehlt?.playerId === e.playerId;
                const rep = report && report.playerId === e.playerId ? report : null;
                const delta = rep?.axisImpactComposite.delta ?? null;
                return (
                  <div
                    key={e.playerId}
                    role="button"
                    tabIndex={0}
                    aria-current={sel ? "true" : undefined}
                    className={`scm-wz${sel ? " an" : ""}${s.id === "wartet" ? " wa" : ""}`}
                    onClick={() => waehle(e.playerId)}
                    onKeyDown={(ev) => {
                      if (ev.key === "Enter" || ev.key === " ") {
                        ev.preventDefault();
                        waehle(e.playerId);
                      }
                    }}
                    data-testid="scouting-queue-row"
                    data-player-id={e.playerId}
                  >
                    <span className="r bc-t">{rang}</span>
                    <span className="zg">
                      <button
                        type="button"
                        title="Nach oben"
                        aria-label="Nach oben"
                        disabled={!umordnen || rang <= 1}
                        onClick={(ev) => {
                          ev.stopPropagation();
                          onReorderQueue?.(e.playerId, rang - 2);
                        }}
                      >
                        ▲
                      </button>
                      <button
                        type="button"
                        title="Nach unten"
                        aria-label="Nach unten"
                        disabled={!umordnen || rang >= queueEntries.length}
                        onClick={(ev) => {
                          ev.stopPropagation();
                          onReorderQueue?.(e.playerId, rang);
                        }}
                      >
                        ▼
                      </button>
                    </span>
                    <SpielerLink id={e.playerId} als="span" className="durch-link"><Portrait id={e.playerId} name={e.playerName} /></SpielerLink>
                    <span className="nm">
                      <b>
                        <NamenLink als="span" onOpen={() => onOpenPlayer(e.playerId)} titel={`${e.playerName} · Spielerprofil öffnen`} testId="scouting-name">
                          {e.playerName}
                        </NamenLink>
                      </b>
                      <KlasseZeile klasse={e.className} rasse={e.race} />
                    </span>
                    <span className="tm" title={e.teamName ? `Spielt gerade bei ${e.teamName}` : "Zurzeit ohne Team"}>{e.teamName ?? "ohne Team"}</span>
                    <span>
                      <Mk klasse={s.klasse}>{s.label}</Mk>
                    </span>
                    <span className="in">
                      <span className="bal">
                        <i className={e.isFullyScouted ? "g" : s.id === "wartet" ? "" : "b"} style={{ width: `${scoutingNebelAus ? 100 : e.certainty}%` }} />
                      </span>
                      <b className="bc-t">{scoutingNebelAus ? "exakt" : `${e.certainty} %`}</b>
                      {!scoutingNebelAus ? <small>{e.isFullyScouted ? "vollständig" : s.id === "fokus" && focusEtaLabel ? focusEtaLabel : s.id === "wartet" ? "wartet auf Slot" : "läuft"}</small> : null}
                    </span>
                    <St5 n={scoutingNebelAus ? 5 : e.effectiveScoutingLevel} />
                    <span className="z bc-t" title={t?.caDisplay ?? undefined}>{t?.caDisplay ?? "—"}</span>
                    <span className="z bc-t" title={t?.poDisplay ?? undefined}>{t?.poDisplay ?? "—"}</span>
                    <Ring e={e} />
                    <span className="z bc-t">{t?.marketValue ?? "—"}</span>
                    <span className={`z bc-t${delta != null && delta > 0.4 ? " plus" : ""}`}>
                      {rep ? formatScoutedImpactDelta(delta, rep.certainty, (v, nk = 1) => de(v, nk)) : <small>Report laden</small>}
                    </span>
                  </div>
                );
              })}
            </div>
            <p className="scm-hinw">
              {wishlistSlotLimit != null ? `${belegt} von ${wishlistSlotLimit} Slots belegt. ` : ""}Die Liste ist unbegrenzt; fertig gescoutete geben ihren Slot an den nächsten ab.
              {!umordnen ? " Umordnen geht nur in der Sortierung „#“ aufsteigend." : ""} Top-6: Wirkung auf den Schnitt deiner sechs Besten, sobald der Report des Spielers geladen ist (Zeile anklicken).
            </p>
          </>
        )}
      </div>
    </section>
  );


  /* ---- Gescoutete Spieler außerhalb der Wunschliste (21.12., Chris) */
  const ART_MARKE: Record<GescouteterSpieler["art"], { label: string; klasse: string; tipp: string }> = {
    fund: { label: "Fund", klasse: "p", tipp: "Fund eines Auftrags: passt zum Ziel" },
    knapp: { label: "Knapp", klasse: "g", tipp: "Knapp daneben: erfüllt den Auftrag nicht ganz" },
    kurz: { label: "Kurzbericht", klasse: "", tipp: "Vom Scout gesichtet, passt nicht zum Auftrag; das Wissen bleibt" },
    wunschliste: { label: "Beobachtet", klasse: "n", tipp: "Früher auf der Wunschliste" },
    allgemein: { label: "Allgemein", klasse: "n", tipp: "Das Büro sucht nebenher selbst, ohne Auftrag" },
  };
  const gescoutetPanel = (
    <section className="scm-pan scm-pan-gz" data-testid="scouting-gescoutete" aria-label="Gescoutete Spieler" {...tastenListe('[data-testid="scouting-gescoutet-zeile"]', { klickOeffnet: true })}>
      <div className="scm-pk">
        <h2>Gescoutet</h2>
        <small title="Alle Spieler, die ein Scout gesichtet hat und die nicht auf der Wunschliste stehen. Die Quelle sagt, aus welchem Auftrag der Spieler kommt.">
          aus Aufträgen und allgemeiner Suche
        </small>
        <span className="sp" />
        <span className="zz">{gescoutete.length}</span>
      </div>
      <div className="scm-pb scm-pb-tab">
        {gescoutete.length === 0 ? (
          <div className="scm-leer" data-testid="scouting-gescoutete-leer">
            <h3>Noch niemand gescoutet</h3>
            <p>Sobald ein Auftrag oder das Büro einen Spieler sichtet, steht er hier mit seiner Quelle.</p>
          </div>
        ) : (
          <>
            <div className="scm-wz scm-gz kopf">
              <span />
              <span>Spieler</span>
              <span>Team</span>
              <span>Quelle</span>
              <span>Art</span>
              <span>Intel</span>
              <span>Stufe</span>
              <span className="r">Marktwert</span>
            </div>
            <div className="scm-wl" data-testid="scouting-gescoutete-liste">
              {gescoutete.map((g) => {
                const marke = ART_MARKE[g.art];
                return (
                  <div
                    key={g.playerId}
                    role="button"
                    tabIndex={0}
                    className="scm-wz scm-gz"
                    onClick={() => onOpenPlayer(g.playerId)}
                    onKeyDown={(ev) => {
                      if (ev.key === "Enter" || ev.key === " ") {
                        ev.preventDefault();
                        onOpenPlayer(g.playerId);
                      }
                    }}
                    data-testid="scouting-gescoutet-zeile"
                    data-player-id={g.playerId}
                  >
                    <Portrait id={g.playerId} name={g.playerName} />
                    <span className="nm">
                      <b>{g.playerName}</b>
                      <KlasseZeile klasse={g.className} rasse={g.race} />
                    </span>
                    <span className="tm" title={g.teamName ? `Spielt gerade bei ${g.teamName}` : "Zurzeit ohne Team"}>{g.teamName ?? "ohne Team"}</span>
                    <span className="qu" title={g.quelle}>{g.quelle}</span>
                    <span>
                      <span title={marke.tipp}><Mk klasse={marke.klasse}>{marke.label}</Mk></span>
                    </span>
                    <span className="in">
                      <span className="bal">
                        <i className="b" style={{ width: `${scoutingNebelAus ? 100 : g.certainty}%` }} />
                      </span>
                      <b className="bc-t">{scoutingNebelAus ? "exakt" : `${g.certainty} %`}</b>
                    </span>
                    <St5 n={scoutingNebelAus ? 5 : g.effectiveScoutingLevel} />
                    <span className="z bc-t">{g.marketValueText}</span>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>
    </section>
  );

  /* ---- Kurzprofil / Bericht */
  const verdictBlock = (v: ScoutVerdict | null | undefined, name: string) =>
    v ? (
      <div className="scm-urteil" data-testid="scout-verdict">
        <p className="txt">
          <b style={{ color: tonVon(v) }}>
            Note {v.gradeDisplay}
            {v.sicherheit ? ` (${v.sicherheit})` : ""} · {v.recommendation}.
          </b>{" "}
          {v.summary}
        </p>
        <ul>
          {v.criteria.map((c) => (
            <li key={c.id} className={c.tone}>
              <b>{c.label}</b>
              <span>{c.text}</span>
            </li>
          ))}
        </ul>
        <span className="sr-only">{name}</span>
      </div>
    ) : (
      <p className="scm-hinw">Noch kein Urteil: zu wenig gesehen.</p>
    );

  const achsenBlock = (r: ScoutingReportData | null) => {
    if (r?.showAxisOrbit && r.axisOrbitStats) {
      const s = r.axisOrbitStats;
      return (
        <div className="scm-achsen" data-testid="scouting-achsen">
          {ACHSEN.map(([k, label]) => (
            <div key={k} className="spn">
              <em className={`a-${k}`}>{label}</em>
              <div className="bahn">
                <WertBalken ueber wert={s[k]} skala="liga" grenzen={stufenGrenzen[k] ?? null} feldName="deiner Liga" />
                {r.axisImpact.length ? <u title={`Schnitt deiner Top 6: ${de(r.axisImpact.find((x) => x.axis === k)?.before ?? 0, 1)}`} style={{ left: `${Math.max(0, Math.min(100, r.axisImpact.find((x) => x.axis === k)?.before ?? 0))}%` }} /> : null}
              </div>
              <b className="bc-t">{de(s[k], 0)}</b>
            </div>
          ))}
        </div>
      );
    }
    return <p className="scm-hinw">{r?.axisDisplayLabel ?? "Achsen werden mit dem Scouting-Report sichtbar."}</p>;
  };

  const traitsBlock = (r: ScoutingReportData | null) =>
    r ? (
      <div className="scm-pillen">
        {r.traits.visiblePositive.map((t) => (
          <Mk key={`p${t}`} klasse="p">
            + {traitAnzeige(t)}
          </Mk>
        ))}
        {r.traits.visibleNegative.map((t) => (
          <Mk key={`n${t}`} klasse="w">
            − {traitAnzeige(t)}
          </Mk>
        ))}
        {r.traits.hiddenPositiveCount > 0 ? <Mk klasse="q">+{r.traits.hiddenPositiveCount} verdeckt</Mk> : null}
        {r.traits.hiddenNegativeCount > 0 ? <Mk klasse="q">{r.traits.hiddenNegativeCount} Risiko verdeckt</Mk> : null}
        {r.traits.visiblePositive.length + r.traits.visibleNegative.length + r.traits.hiddenPositiveCount + r.traits.hiddenNegativeCount === 0 ? <span className="scm-hinw">Keine Wesenszüge</span> : null}
      </div>
    ) : null;

  const kopfProfil = (e: ScoutingQueueRow, extra?: React.ReactNode) => {
    const s = statusVon(e);
    return (
      <div className="scm-kopf3">
        <i className="bg" style={{ backgroundImage: `url(${getPlayerPortraitBrowserUrl(e.playerId, null, null)})` }} />
        <SpielerLink id={e.playerId} als="span" className="durch-link"><Portrait id={e.playerId} name={e.playerName} gross /></SpielerLink>
        <div>
          <Mk klasse={s.klasse}>{s.label}</Mk> <Mk>{scoutingNebelAus ? "Vollständig (Nebel aus)" : STUFEN[Math.max(0, Math.min(5, e.effectiveScoutingLevel))].label}</Mk>
          <h3><SpielerLink id={e.playerId} als="span">{e.playerName}</SpielerLink></h3>
          <KlasseZeile klasse={e.className} rasse={e.race} />
          {extra}
        </div>
        <Ring e={e} gross />
      </div>
    );
  };

  const kurzprofil = (
    <section className="scm-pan" data-testid="scouting-kurzprofil" aria-label="Kurzprofil" {...tastenBereich()}>
      {gewaehlt ? (
        <>
          {kopfProfil(gewaehlt)}
          <div className="scm-pb">
            <div className="scm-ab">
              <b>Fähigkeiten</b>
              <span>Strich: Schnitt deiner Top 6 <SkalaSchild skala="liga" name="Liga" /></span>
            </div>
            {achsenBlock(reportGewaehlt)}
            <div className="scm-kas3">
              <div className="ka">
                <small>Stärke</small>
                <strong className="bc-t wrap">{targets.get(gewaehlt.playerId)?.caDisplay ?? reportGewaehlt?.caDisplay ?? "—"}</strong>
                <small>Heute</small>
              </div>
              <div className="ka">
                <small>Potenzial</small>
                <strong className="bc-t wrap">{targets.get(gewaehlt.playerId)?.poDisplay ?? reportGewaehlt?.poDisplay ?? "—"}</strong>
                <small>Erreichbar</small>
              </div>
              <div className="ka">
                <small>Marktwert</small>
                <strong className="bc-t">{targets.get(gewaehlt.playerId)?.marketValue ?? "—"}</strong>
                <small>Gehalt {reportGewaehlt?.salary != null ? formatTransfermarktCurrency(reportGewaehlt.salary) : "unbekannt"}</small>
              </div>
            </div>
            <div className="scm-ab">
              <b>Wesenszüge</b>
            </div>
            {reportGewaehlt ? traitsBlock(reportGewaehlt) : <p className="scm-hinw">Wesenszüge stehen im Scouting Report.</p>}
            <div className="scm-ab">
              <b>Urteil des Scouts</b>
            </div>
            {verdictBlock(gewaehlt.verdict, gewaehlt.playerName)}
            <p className="scm-hinw">
              {gewaehlt.isFullyScouted
                ? "Vollständig bekannt. Der Slot ist frei für den nächsten Eintrag."
                : reportGewaehlt?.etaMatchdays != null
                  ? `Fertig in ${reportGewaehlt.etaMatchdays} Spieltag${reportGewaehlt.etaMatchdays === 1 ? "" : "en"}${gewaehlt.isFocusTarget ? " (Fokus)." : ". Als Fokus (Platz 1) geht es am schnellsten."}`
                  : gewaehlt.isFocusTarget && focusEtaLabel
                    ? `Fokus: ${focusEtaLabel}.`
                    : "Rückt nach, sobald ein Slot frei wird."}
            </p>
          </div>
          <div className="scm-akt">
            <button type="button" className="scm-kn gold" onClick={() => onActiveTabChange?.("reports")} data-testid="scouting-zum-report">
              Scouting Report ›
            </button>
            {!gewaehlt.isFocusTarget && !gewaehlt.isFullyScouted && queueEntries.length > 1 ? (
              <button type="button" className="scm-kn" onClick={() => onReorderQueue?.(gewaehlt.playerId, 0)}>
                Fokus setzen (Platz 1)
              </button>
            ) : null}
            <button type="button" className="scm-kn" onClick={() => onOpenPlayer(gewaehlt.playerId)}>
              Spielerprofil
            </button>
            <button type="button" className="scm-kn warn" onClick={() => onRemoveFromQueue?.(gewaehlt.playerId)}>
              Entfernen
            </button>
          </div>
        </>
      ) : (
        <div className="scm-leer">
          <h3>Kein Scouting-Ziel gewählt</h3>
          <p>Nächster Schritt: Setze im Transfermarkt einen Spieler auf die Wunschliste. Dann erscheint hier sein Kurzprofil.</p>
        </div>
      )}
    </section>
  );

  /* ---- Report-Ansicht */
  const mini = (
    <section className="scm-pan" data-testid="scouting-report-liste" aria-label="Wunschliste" {...tastenListe('[data-testid="scouting-mini"]', { haupt: true })}>
      <div className="scm-pk">
        <h2>Wunschliste</h2>
        <span className="sp" />
        <button type="button" className="scm-lk" onClick={() => onActiveTabChange?.("overview")}>
          Übersicht ›
        </button>
      </div>
      <div className="scm-pb eng">
        {queueEntries.map((e) => {
          const s = statusVon(e);
          return (
            <button key={e.playerId} type="button" data-testid="scouting-mini" aria-current={gewaehlt?.playerId === e.playerId ? "true" : undefined} className={`scm-mini${gewaehlt?.playerId === e.playerId ? " an" : ""}`} onClick={() => waehle(e.playerId)}>
              <SpielerLink id={e.playerId} als="span" className="durch-link"><Portrait id={e.playerId} name={e.playerName} /></SpielerLink>
              <span>
                <b>
                  <NamenLink als="span" onOpen={() => onOpenPlayer(e.playerId)} titel={`${e.playerName} · Spielerprofil öffnen`} testId="scouting-mini-name">
                    {e.playerName}
                  </NamenLink>
                </b>
                <small>
                  {s.label} · {scoutingNebelAus ? "exakt" : `${e.certainty} %`}
                </small>
              </span>
              <Ring e={e} />
            </button>
          );
        })}
      </div>
    </section>
  );

  const r = reportGewaehlt;
  const delta = (d: number | null | undefined) => (r ? formatScoutedImpactDelta(d, r.certainty, (v, nk = 1) => de(v, nk)) : "—");
  const bericht = (
    <section className="scm-pan scm-pan-bericht" data-testid="scouting-report-panel" aria-label="Scouting Report" {...tastenBereich()}>
      {gewaehlt ? (
        <>
          {kopfProfil(
            gewaehlt,
            r ? <small className="scm-sub">Marktwert {r.marketValueText}{r.ageLabel ? ` · ${r.ageLabel}` : ""}</small> : null,
          )}
          <div className="scm-pb">
            {nebelBand}
            {!r ? (
              <p className="scm-hinw" data-testid="scouting-report-laedt">
                Der Report wird geladen …
              </p>
            ) : (
              <>
                <div className="scm-zwei">
                  <div>
                    <div className="scm-ab">
                      <b>Fähigkeiten</b>
                      <span>Strich: Schnitt deiner Top 6 <SkalaSchild skala="liga" name="Liga" /></span>
                    </div>
                    {achsenBlock(r)}
                  </div>
                  <div>
                    <div className="scm-ab">
                      <b>Stärke und Potenzial</b>
                    </div>
                    <div className="scm-kas2">
                      <div className="ka">
                        <small>Stärke heute</small>
                        <strong className="bc-t wrap">{r.caDisplay ?? "—"}</strong>
                        <small>{r.isFullyScouted ? "exakt" : "gestuft nach Intel"}</small>
                      </div>
                      <div className="ka">
                        <small>Potenzial</small>
                        <strong className="bc-t wrap">{r.poDisplay ?? "—"}</strong>
                        <small>{r.potentialBand ? `Einstufung ${POTENTIAL_BAND_LABEL[r.potentialBand] ?? r.potentialBand}` : "Potenzial"}</small>
                      </div>
                    </div>
                    <div className="scm-ab">
                      <b>Markt</b>
                    </div>
                    <div className="scm-kas2">
                      <div className="ka">
                        <small>Marktwert</small>
                        <strong className="bc-t">{r.marketValueText}</strong>
                        <small>{r.marketValueExakt ? "genau bekannt" : "Spanne, Scouten macht sie enger"}</small>
                      </div>
                      <div className="ka">
                        <small>Gehaltsforderung</small>
                        <strong className="bc-t">{r.salary != null ? formatTransfermarktCurrency(r.salary) : "?"}</strong>
                        <small>{r.salary != null ? "je Saison" : "ab Stufe 3 (Vertieft)"}</small>
                      </div>
                    </div>
                  </div>
                </div>
                <div className="scm-ab">
                  <b>Disziplinen</b>
                  <span>{r.disciplineTiers.length ? <>die sichtbaren Eignungen <SkalaSchild skala="liga" name="Liga" /></> : "ab Stufe 2 (Analysiert)"}</span>
                </div>
                {r.disciplineTiers.length ? (
                  <div className="scm-dz" data-testid="scouting-report-disciplines">
                    {r.disciplineTiers.map((t) => (
                      <div key={t.disciplineId} className="d1">
                        <small>
                          <DisciplineIcon disciplineId={t.disciplineId} label={t.disciplineName} showLabel />
                        </small>
                        <WertKaestchen wert={t.displayedScore} skala="liga" grenzen={stufenGrenzen[`d:${t.disciplineId}`] ?? null} feldName="deiner Liga" gross />
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="scm-hinw">Noch nicht bekannt.</p>
                )}
                <div className="scm-ab">
                  <b>Wesenszüge</b>
                  <span>{r.isFullyScouted ? "alle bekannt" : "verdeckte werden mit höherer Stufe sichtbar"}</span>
                </div>
                {traitsBlock(r)}
                <div className="scm-ab">
                  <b>Urteil des Scouts</b>
                </div>
                {verdictBlock(r.verdict ?? gewaehlt.verdict, gewaehlt.playerName)}
              </>
            )}
          </div>
          <div className="scm-akt">
            {gewaehlt.isFullyScouted ? (
              <button type="button" className="scm-kn gold" onClick={onOpenMarket}>
                Zum Transfermarkt: Angebot machen ›
              </button>
            ) : gewaehlt.isFocusTarget ? (
              <Mk klasse="g">Fokus{focusEtaLabel ? ` · ${focusEtaLabel}` : ""}</Mk>
            ) : queueEntries.length > 1 ? (
              <button type="button" className="scm-kn gold" onClick={() => onReorderQueue?.(gewaehlt.playerId, 0)}>
                Fokus setzen (Platz 1)
              </button>
            ) : null}
            <button type="button" className="scm-kn" onClick={() => onOpenPlayer(gewaehlt.playerId)}>
              Spielerprofil
            </button>
            <button type="button" className="scm-kn warn" onClick={() => onRemoveFromQueue?.(gewaehlt.playerId)}>
              Entfernen
            </button>
          </div>
        </>
      ) : (
        <div className="scm-leer" data-testid="scouting-report-empty">
          <h3>Kein Scouting-Ziel gewählt</h3>
          <p>Nächster Schritt: Setze im Transfermarkt einen Spieler auf die Wunschliste. Dann erscheint hier sein Scouting Report.</p>
        </div>
      )}
    </section>
  );

  const rechts = (
    <section className="scm-pan" data-testid="scouting-report-top6-impact" aria-label="Einordnung im Kader">
      <div className="scm-pk">
        <h2>Einordnung im Kader</h2>
        <small>POW / SPE / MEN / SOC</small>
      </div>
      <div className="scm-pb">
        {r ? (
          <>
            <div className="scm-vg kopfzeile">
              <span>Achse</span>
              <span>deine Top 6 → mit dem Spieler</span>
              <span className="r">Wirkung</span>
            </div>
            {r.axisImpact.map((row) => (
              <div key={row.axis} className="scm-vg">
                <em className={`a-${row.axis}`}>{row.axis.toUpperCase()}</em>
                <span className="bc-t">
                  {row.before != null ? de(row.before, 1) : "—"} → {row.after != null ? de(row.after, 1) : "—"}
                </span>
                <span className={`r bc-t ${row.delta != null && row.delta > 0.05 ? "plus" : row.delta != null && row.delta < -0.05 ? "minus" : "null"}`}>{delta(row.delta)}</span>
              </div>
            ))}
            <div className="scm-ka-gross">
              <small>Top-6-Impact (dein Team)</small>
              <strong className={`bc-t${r.axisImpactComposite.delta != null && r.axisImpactComposite.delta > 0.4 ? " plus" : ""}`}>
                {r.impactIsExact ? "" : "≈ "}
                {delta(r.axisImpactComposite.delta)}
              </strong>
              <small>{r.impactIsExact ? "exakt" : "Schätzwert auf Basis des Scouting-Standes"}</small>
            </div>
            {r.disciplineImpact.length > 0 ? (
              <>
                <div className="scm-ab">
                  <b>Wirkung je Disziplin</b>
                </div>
                <ul className="scm-di">
                  {r.disciplineImpact.map((row) => (
                    <li key={row.disciplineId}>
                      <span>{row.disciplineName}</span>
                      <b className={`bc-t ${row.delta != null && row.delta > 0.05 ? "plus" : "null"}`}>{delta(row.delta)}</b>
                    </li>
                  ))}
                </ul>
              </>
            ) : null}
          </>
        ) : (
          <p className="scm-hinw">Die Einordnung erscheint, sobald der Report des gewählten Spielers geladen ist.</p>
        )}
        {gewaehlt ? (
          <>
            <div className="scm-ab">
              <b>Erkenntnisleiter</b>
              <span>dieser Spieler</span>
            </div>
            <div className="scm-leiter eng2">
              {STUFEN.map((s) => {
                const stufe = scoutingNebelAus ? 5 : gewaehlt.effectiveScoutingLevel;
                return (
                  <div key={s.level} className={`lt${s.level < stufe ? " e" : ""}${s.level === stufe ? " e j" : ""}`}>
                    <i>{s.level < stufe ? "✓" : s.level}</i>
                    <span>{s.label}</span>
                    <small>{s.level === stufe ? "jetzt" : ""}</small>
                  </div>
                );
              })}
            </div>
          </>
        ) : null}
      </div>
    </section>
  );

  return (
    <section className="bc scm" data-testid="foundation-scouting-hub-v2" id="foundation-scouting-hub-v2" data-ansicht={ansicht}>
      {kopfzeile}
      <div className={`scm-arbeit ${ansicht === "report" ? "rp" : "ue"}`}>
        {ansicht === "uebersicht" ? (
          <>
            {office}
            <div className="scm-mitte">
              {liste}
              {gescoutetPanel}
            </div>
            {kurzprofil}
          </>
        ) : (
          <>
            {mini}
            {bericht}
            {rechts}
          </>
        )}
      </div>
    </section>
  );
}
