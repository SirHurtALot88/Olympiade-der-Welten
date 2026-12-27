"use client";

/**
 * BLATT RECHTS DER GEBAEUDE-SEITE (30.11., Mockup public/mockups/gebaeude-modern-30-11.html): fuer das gewaehlte Gebaeude drei Reiter
 * (Ausbau, Wartung, Rueckbau). Geschrieben wird nur ueber die vorhandenen Wege der Shell (Vorschau mit Bestaetigungs-Token, dann
 * bestaetigen), serverseitig hinter `authorizeServerRoomWrite`. Der Plan bis zu einer Zielstufe ist eine Anzeige: gebucht wird Stufe fuer Stufe.
 */
import { FACILITY_CONDITION_WARNING } from "@/lib/facilities/facility-condition";
import { bauzeitFuerStufe } from "@/lib/facilities/bauzeit-tabelle";
import type { FacilityId, SpecialistWingVariant } from "@/lib/facilities/facility-catalog";

import type {
  FacilityMaintenancePreviewView,
  FacilityRowView,
  FacilityUpgradePreviewView,
} from "@/app/foundation/facilities-v2/facilities-v2-types";
import {
  C,
  MAX_STUFE,
  PHASE_TEXTE,
  bauRestText,
  bauzeitText,
  beschreibeVariante,
  wirksameVariante,
  einnahmeJetzt,
  einnahmeNachher,
  formatFacilityActionReason,
  rueckbauErstattung,
  sperrGrund,
  stufenDaten,
  zustandsTon,
  type FreigabeAnsicht,
  type RadarEintrag,
} from "@/app/foundation/facilities-v2/gebaeude-modell";
import { einnahmeBeliebtheitSkaliert } from "@/lib/resolve/gebaeude-arten";
import { FreigabeKarte } from "@/app/foundation/facilities-v2/gebaeude-bits";
import { KiHinweis } from "@/app/foundation/facilities-v2/GebaeudeArena";
import GebaeudeWirkungBlock, { type WirkungStand } from "@/app/foundation/facilities-v2/GebaeudeWirkungBlock";
import type { GameState } from "@/lib/data/olyDataTypes";
import { Delta } from "@/components/foundation/broadcast/Delta";

export type BlattTab = "ausbau" | "wartung" | "rueck";

export type GebaeudeBlattProps = {
  row: FacilityRowView;
  gameState: GameState;
  teamId: string;
  /** Wirkung der nächsten Stufe auf den eigenen Kader (nur Trainingsgebäude; `undefined` bei fremden Teams). */
  wirkung?: WirkungStand;
  tab: BlattTab;
  onTab: (tab: BlattTab) => void;
  ziel: number;
  onZiel: (stufe: number) => void;
  f: FreigabeAnsicht;
  kasse: number;
  beliebtheit: { value: number } | null;
  readOnly: boolean;
  delegiert: boolean;
  phaseHinweis: string | null;
  radar: RadarEintrag[];
  onWaehle: (id: FacilityId) => void;
  variante: SpecialistWingVariant;
  varianten: Array<{ value: SpecialistWingVariant; label: string }>;
  onVariante: (v: SpecialistWingVariant) => void;
  upBusy: boolean;
  upPreview: FacilityUpgradePreviewView;
  upError: string | null;
  upSuccess: string | null;
  wartBusy: boolean;
  wartPreview: FacilityMaintenancePreviewView;
  wartError: string | null;
  wartSuccess: string | null;
  onUpPruefen: (id: FacilityId, action: "upgrade" | "downgrade") => void;
  onUpBestaetigen: () => void;
  onWartPruefen: (id: FacilityId) => void;
  onWartBestaetigen: () => void;
};

export default function GebaeudeBlatt(p: GebaeudeBlattProps) {
  const { row, tab, f, kasse } = p;
  const aktion = tab === "ausbau" ? "upgrade" : tab === "rueck" ? "downgrade" : "maintenance";
  const maxStufe = row.level >= MAX_STUFE;
  const gebaut = row.level > 0;
  const ton = zustandsTon(row);
  const busy = p.upBusy || p.wartBusy;
  // BAUZEIT (07.12.): laeuft schon ein Ausbau, gilt die Stufe `row.level` weiter; neue Ausbauten und der Rueckbau warten auf die Fertigstellung.
  const bau = row.bau ?? null;

  // Eine Vorschau gilt nur fuer genau dieses Gebaeude, diese Aktion und diesen Stand (nach dem Buchen ist sie veraltet).
  const up =
    aktion !== "maintenance" &&
    p.upPreview?.facility?.facilityId === row.id &&
    (p.upPreview.action ?? "upgrade") === aktion &&
    p.upPreview.currentLevel === row.level &&
    !bau
      ? p.upPreview
      : null;
  const wart =
    aktion === "maintenance" && p.wartPreview?.facility?.facilityId === row.id && Math.round(p.wartPreview.conditionPct) === Math.round(row.conditionPct)
      ? p.wartPreview
      : null;
  const vorschau = aktion === "maintenance" ? wart : up;
  const bereit = Boolean(vorschau?.ok && vorschau.confirmToken);
  // Die Phasen-Sperre steht schon als Hinweis oben im Blatt, sie muss hier nicht noch einmal rot stehen.
  const serverGrund =
    vorschau && !vorschau.ok
      ? vorschau.blockingReasons.map(formatFacilityActionReason).filter((t) => !PHASE_TEXTE.has(t)).join(" · ") || null
      : null;

  // Zahlen je Reiter. Der Ausbau bucht genau die naechste Stufe; der Plan bis zur Zielstufe zeigt nur die Summe.
  const naechste = Math.min(row.level + 1, MAX_STUFE);
  const zielStufe = Math.min(Math.max(p.ziel, naechste), MAX_STUFE);
  const kostenNaechste = row.upgradeCost ?? 0;
  const planSumme = Array.from({ length: Math.max(0, zielStufe - row.level) }, (_, i) => row.stufenKosten[row.level + i] ?? 0).reduce((s, v) => s + v, 0);
  const erstattung = up?.refundAmount ?? rueckbauErstattung(row);
  const vorherDaten = stufenDaten(row.id, row.level, row.fanartikelFaktor, row.rehaAktiv, row.gebaeudeWerte);
  const nachherDaten = stufenDaten(row.id, aktion === "downgrade" ? row.level - 1 : naechste, row.fanartikelFaktor, row.rehaAktiv, row.gebaeudeWerte);
  const einnJetzt = einnahmeJetzt(row, p.beliebtheit);
  const einnNachher = aktion === "downgrade" ? einnahmeVon(row, row.level - 1, p.beliebtheit) : einnahmeNachher(row, p.beliebtheit);

  const clientSperre =
    aktion === "upgrade" && !maxStufe
      ? sperrGrund(f, kostenNaechste)
      : aktion === "maintenance" && row.maintenanceCost > kasse + 1e-9
        ? `Die Kasse reicht nicht: ${C(kasse)} da, ${C(row.maintenanceCost)} nötig.`
        : null;

  let label: string;
  let aus = p.readOnly || busy;
  // Bauzeit des naechsten Ausbaus: die Vorschau (Server) gewinnt, sonst die Zeile der Seite (dieselbe Funktion, `facility-bauzeit.ts`).
  const bauzeitNext = up?.bauzeit ?? row.nextBauzeit ?? null;
  if (bau && aktion !== "maintenance") {
    label = aktion === "upgrade" ? `Im Bau · fertig nach ${bau.fertigAnText}` : "Rückbau erst nach dem Bau";
    aus = true;
  } else if (aktion === "upgrade") {
    if (maxStufe) {
      label = "Höchste Stufe";
      aus = true;
    } else {
      label = `${bereit ? "Ausbau bestätigen" : "Ausbau prüfen"} · Stufe ${naechste} · ${C(kostenNaechste)}${bauzeitNext ? ` · fertig nach ${bauzeitNext.fertigAnText}` : ""}`;
      aus = aus || Boolean(clientSperre) || (vorschau != null && !vorschau.ok);
    }
  } else if (aktion === "maintenance") {
    if (!gebaut || row.conditionPct >= 100) {
      label = !gebaut ? "Noch nicht gebaut" : "Keine Wartung nötig";
      aus = true;
    } else {
      label = `${bereit ? "Wartung bestätigen" : "Wartung prüfen"} · ${C(row.maintenanceCost)}`;
      aus = aus || Boolean(clientSperre) || (vorschau != null && !vorschau.ok);
    }
  } else if (!gebaut) {
    label = "Nichts zum Rückbauen";
    aus = true;
  } else {
    label = `${bereit ? "Rückbau bestätigen" : "Rückbau prüfen"} · +${C(erstattung)}`;
    aus = aus || (vorschau != null && !vorschau.ok);
  }
  const klick = () => {
    if (aus) return;
    if (aktion === "maintenance") {
      if (bereit) p.onWartBestaetigen();
      else p.onWartPruefen(row.id);
    } else if (bereit) p.onUpBestaetigen();
    else p.onUpPruefen(row.id, aktion);
  };

  const fehler = aktion === "maintenance" ? (p.wartPreview?.facility?.facilityId === row.id ? p.wartError : null) : p.upPreview?.facility?.facilityId === row.id ? p.upError : null;
  const erfolg = aktion === "maintenance" ? (p.wartPreview?.facility?.facilityId === row.id ? p.wartSuccess : null) : p.upPreview?.facility?.facilityId === row.id ? p.upSuccess : null;
  const kasseDanach =
    aktion === "maintenance"
      ? (wart?.cashAfter ?? kasse - row.maintenanceCost)
      : aktion === "downgrade"
        ? (up?.cashAfter ?? kasse + erstattung)
        : (up?.cashAfter ?? kasse - (maxStufe ? 0 : kostenNaechste));

  return (
    <>
      <div className="geb-bk">
        <em>{gebaut ? `Stufe ${row.level} von ${MAX_STUFE} · Zustand ${Math.round(row.conditionPct)} %` : "Nicht gebaut"}</em>
        <h2>{row.name}</h2>
        <p>{row.description}</p>
      </div>
      <div className="geb-tabs" role="tablist" aria-label="Aktion">
        <button type="button" role="tab" aria-selected={tab === "ausbau"} className={tab === "ausbau" ? "is-an" : undefined} onClick={() => p.onTab("ausbau")} data-testid="gebaeude-tab-ausbau">
          Ausbau
        </button>
        <button type="button" role="tab" aria-selected={tab === "wartung"} className={tab === "wartung" ? "is-an" : undefined} disabled={!gebaut} onClick={() => p.onTab("wartung")} data-testid="gebaeude-tab-wartung">
          Wartung{gebaut && ton === "warn" ? " !" : ""}
        </button>
        <button type="button" role="tab" aria-selected={tab === "rueck"} className={tab === "rueck" ? "is-an" : undefined} disabled={!gebaut} onClick={() => p.onTab("rueck")} data-testid="gebaeude-tab-rueck">
          Rückbau
        </button>
      </div>
      <div className="geb-bi">
        {p.delegiert ? <KiHinweis /> : null}
        {p.phaseHinweis ? <p className="geb-meld is-a" data-testid="gebaeude-phase">{p.phaseHinweis}</p> : null}

        {tab === "ausbau" ? (
          <>
            {p.readOnly ? null : <GebaeudeWirkungBlock row={row} gameState={p.gameState} teamId={p.teamId} stand={p.wirkung} />}
            {bau ? (
              <div className="geb-bau" data-testid="gebaeude-bau-karte">
                <h4>Im Bau: Stufe {row.level} → {bau.zielStufe}</h4>
                <span className="geb-bauband" role="img" aria-label={`Baufortschritt ${Math.round(bau.fortschritt * 100)} %`}>
                  <b style={{ width: `${Math.round(bau.fortschritt * 100)}%` }} />
                </span>
                <p className="bc-t">
                  <b>{bauRestText(bau)}</b> · Bauzeit {bauzeitText(bau.bauzeit)}, schon bezahlt.
                </p>
                <p>Bis dahin wirkt Stufe {row.level} weiter. Wirkung, Unterhalt und Einnahmen der neuen Stufe gelten erst ab der Fertigstellung; ab dem nächsten Spieltag danach zählt sie.</p>
              </div>
            ) : null}
            <div className={`geb-leiter${row.bauzeitAktiv ? " geb-leiter--bau" : ""}`} role="group" aria-label="Stufen">
              <div className="geb-leiter__kopf">
                <span>Stufe</span>
                <span>Wirkung</span>
                {row.bauzeitAktiv ? <i>Bauzeit</i> : null}
                <i>Ausbau</i>
                <i>Unterhalt</i>
              </div>
              {[1, 2, 3, 4, 5].map((s) => {
                const d = stufenDaten(row.id, s, row.fanartikelFaktor, row.rehaAktiv, row.gebaeudeWerte);
                const klasse = s < row.level ? "is-da" : s === row.level ? "is-da is-jetzt" : s <= zielStufe ? "is-ziel" : undefined;
                return (
                  <button key={s} type="button" className={klasse} disabled={s <= row.level} onClick={() => p.onZiel(s)} aria-pressed={s > row.level && s <= zielStufe} data-testid={`gebaeude-stufe-${s}`}>
                    <b className="bc-t">{s}</b>
                    <span title={d.wirkung}>{d.wirkung}</span>
                    {row.bauzeitAktiv ? <i className="bc-t">{s <= row.level ? "–" : bauzeitText(bauzeitFuerStufe(s))}</i> : null}
                    <i className="bc-t">{s <= row.level ? "gebaut" : bau && s === bau.zielStufe ? "im Bau" : C(row.stufenKosten[s - 1] ?? null)}</i>
                    <i className="bc-t">{C(d.unterhalt)}</i>
                  </button>
                );
              })}
            </div>
            {row.id === "specialist_wing" && row.level === 0 ? (
              <label className="geb-feld">
                <span>Variante (nach dem Bau nicht wechselbar)</span>
                <select value={p.variante} disabled={p.readOnly} onChange={(e) => p.onVariante(e.target.value as SpecialistWingVariant)} data-testid="gebaeude-variante">
                  {p.varianten.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </label>
            ) : null}
            {row.id === "specialist_wing" && row.level > 0 ? <p className="geb-meld is-i">{beschreibeVariante(wirksameVariante(row, p.variante), row.level, row.efficiencyPct, row.gebaeudeWerte)}</p> : null}
            {maxStufe ? (
              <p className="geb-meld is-g">Höchste Stufe erreicht, nichts mehr auszubauen.</p>
            ) : bau ? null : (
              <div className="geb-vn">
                <div>
                  <small>Nächster Schritt: Stufe {row.level} → {naechste}</small>
                  <strong className="bc-t">{C(kostenNaechste)}</strong>
                </div>
                <div>
                  <small>Kasse danach</small>
                  <strong className="bc-t">
                    <s>{C(kasse)} →</s> {C(kasseDanach)}
                  </strong>
                </div>
                <div>
                  <small>Unterhalt je Saison</small>
                  <strong className="bc-t">
                    <s>{C(vorherDaten.unterhalt)} →</s> {C(nachherDaten.unterhalt)}
                  </strong>
                </div>
                <div>
                  <small>Einnahmen je Saison</small>
                  <strong className="bc-t">
                    {einnNachher > 0 ? (
                      <>
                        <s>{C(einnJetzt)} →</s> <Delta wert={einnNachher} nk={1} suffix="C" />
                      </>
                    ) : (
                      "keine"
                    )}
                  </strong>
                </div>
                {bauzeitNext ? (
                  <div className="geb-vn__breit" data-testid="gebaeude-bauzeit">
                    <small>Bauzeit</small>
                    <strong className="bc-t">{bauzeitText(bauzeitNext.spieltage)}</strong>{" "}
                    <span className="geb-leise geb-klein">
                      Fertig nach {bauzeitNext.fertigAnText}. Bezahlt wird jetzt, bis dahin wirkt Stufe {row.level} weiter; Wirkung und Unterhalt der neuen Stufe gelten erst ab Fertigstellung.
                    </span>
                  </div>
                ) : null}
                {zielStufe > naechste ? (
                  <div className="geb-vn__breit" data-testid="gebaeude-plan">
                    <small>Dein Plan bis Stufe {zielStufe}</small>
                    <strong className="bc-t">{C(planSumme)}</strong>{" "}
                    <span className="geb-leise geb-klein">
                      Summe aller Stufen. Gebucht wird Stufe für Stufe, ein Klick baut genau Stufe {naechste}.
                    </span>
                  </div>
                ) : null}
              </div>
            )}
            {!maxStufe && !bau ? <FreigabeKarte f={f} kosten={kostenNaechste} /> : null}
          </>
        ) : null}

        {tab === "wartung" ? (
          gebaut ? (
            <>
              <div className="geb-vn">
                <div>
                  <small>Zustand</small>
                  <strong className="bc-t">
                    <s>{Math.round(row.conditionPct)} % →</s> {Math.round(wart?.nextConditionPct ?? 100)} %
                  </strong>
                </div>
                <div>
                  <small>Effizienz</small>
                  <strong className="bc-t">
                    <s>{Math.round(row.efficiencyPct)} % →</s> {Math.round(wart?.nextEfficiencyPct ?? 100)} %
                  </strong>
                </div>
                <div>
                  <small>Wartung kostet</small>
                  <strong className="bc-t">{C(row.maintenanceCost)}</strong>
                </div>
                <div>
                  <small>Kasse danach</small>
                  <strong className="bc-t">{C(kasseDanach)}</strong>
                </div>
              </div>
              <p className="geb-leise geb-text">
                Wartung stellt den Zustand auf 100 % und zahlt aus der Kasse. Bis {FACILITY_CONDITION_WARNING} % Zustand wirkt das Gebäude voll; darunter sinkt die Effizienz mit dem Zustand, und die Wartung wird teurer.
                {row.conditionPct >= 100 ? " Dieses Gebäude braucht gerade keine." : ""} Die Quote des Vorstands gilt hier nicht: nur Bau und Ausbau laufen durch den Investitionstopf.
              </p>
            </>
          ) : (
            <p className="geb-meld is-a">Noch nicht gebaut.</p>
          )
        ) : null}

        {tab === "rueck" && bau ? (
          <p className="geb-meld is-a" data-testid="gebaeude-rueck-bau">Rückbau geht erst, wenn der Ausbau fertig ist ({bauRestText(bau)}).</p>
        ) : null}
        {tab === "rueck" && !bau ? (
          gebaut ? (
            <>
              <div className="geb-vn">
                <div>
                  <small>Stufe</small>
                  <strong className="bc-t">
                    <s>{row.level} →</s> {row.level - 1}
                  </strong>
                </div>
                <div>
                  <small>Erstattung</small>
                  <strong className="bc-t"><Delta wert={erstattung} nk={1} suffix="C" /></strong>
                </div>
                <div>
                  <small>Unterhalt je Saison</small>
                  <strong className="bc-t">
                    <s>{C(vorherDaten.unterhalt)} →</s> {C(nachherDaten.unterhalt)}
                  </strong>
                </div>
                <div>
                  <small>Wirkung danach</small>
                  <strong className="geb-vn__text">{nachherDaten.wirkung}</strong>
                </div>
              </div>
              <p className="geb-meld is-a">
                Rückbau senkt den Unterhalt und erstattet ein Viertel der Baukosten der Stufe. Die Erstattung geht in die Kasse; die Quote des Vorstands gilt dafür nicht.
              </p>
            </>
          ) : (
            <p className="geb-meld is-a">Noch nicht gebaut.</p>
          )
        ) : null}

        {clientSperre && aktion !== "downgrade" && !bau ? <p className="geb-meld is-w" data-testid="gebaeude-sperre">{clientSperre}</p> : null}
        {serverGrund ? <p className="geb-meld is-w">{serverGrund}</p> : null}
        {fehler && !serverGrund ? <p className="geb-meld is-w">{fehler}</p> : null}
        {erfolg ? (
          <p className="geb-meld is-g" role="status">
            {erfolg}
          </p>
        ) : null}
        {bereit && !erfolg ? <p className="geb-meld is-g">Vorschau geprüft: Kosten, Freigabe und Kasse stimmen. Jetzt bestätigen.</p> : null}

        <div>
          <div className="bc-gk geb-radar-kopf">Investitions-Radar · beste nächste Ausbauten, die der Vorstand freigibt</div>
          <div className="geb-radar">
            {p.radar.length > 0 ? (
              p.radar.map((r) => (
                <button key={r.row.id} type="button" onClick={() => p.onWaehle(r.row.id)} data-testid={`gebaeude-radar-${r.row.id}`}>
                  <strong>{r.row.name}</strong>
                  Stufe {r.row.level + 1} · <span className="bc-t">{C(r.kosten)}</span>
                  <br />
                  {r.wirkung}
                </button>
              ))
            ) : (
              <span className="geb-leise">Derzeit gibt der Vorstand keinen Ausbau frei.</span>
            )}
          </div>
        </div>
      </div>
      <div className="geb-bf">
        <button type="button" className={`bc-btn bc-btn--haupt${aus ? " is-zu" : bereit ? " is-ok" : ""}`} disabled={aus} onClick={klick} data-testid="gebaeude-tun" title={aus ? (clientSperre ?? undefined) : undefined}>
          {busy ? "Einen Moment …" : label}
        </button>
      </div>
    </>
  );
}

function einnahmeVon(row: FacilityRowView, stufe: number, beliebtheit: { value: number } | null): number {
  const d = stufenDaten(row.id, stufe, row.fanartikelFaktor, row.rehaAktiv, row.gebaeudeWerte);
  return einnahmeBeliebtheitSkaliert(row.id, row.gebaeudeWerte ? { gebaeudeWerte: row.gebaeudeWerte } : null) && beliebtheit ? d.einnahme * beliebtheit.value : d.einnahme;
}
