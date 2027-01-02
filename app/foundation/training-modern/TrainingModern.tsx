"use client";

/**
 * ENTWICKLUNG / TRAINING im Broadcast-Stil (21.11.). Vorlage: public/mockups/training-modern-18-11.html, Doku:
 * docs/design/training-modern-18-11.md. Neu gebaut statt umgestylt: Kopf mit Reitern und Kennzahlen, Reiter Kader
 * (Trainingshalle, Tabelle, Disziplin-Radar, „Im Blick"), Spieler und Plan (Ziel-Disziplin + Weg + Intensität).
 * Alle Zahlen kommen aus den bestehenden Diensten (`TrainingPlayerRowView`, `spieltag-training`,
 * `disziplin-trainings-prognose`); die Seite rechnet nichts ein zweites Mal. Die alte Seite bleibt über
 * `?training=klassisch` erreichbar (`lib/training/training-look.ts`).
 */

import { deltaKlasse } from "@/components/foundation/broadcast/Delta";
import { createContext, useContext, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { merkeSprung, useSprungZiel } from "@/lib/foundation/sprung";

import PlayerPixelSprite from "@/app/foundation/PlayerPixelSprite";
import { PassendText } from "@/components/foundation/PassendText";
import { NamenLink } from "@/components/foundation/broadcast/NamenLink";
import type { TrainingCompactClientProps } from "@/app/foundation/training-compact/TrainingCompactClient";
import { getClassIconSrc } from "@/app/foundation/classVisuals";
import KlassenWechselKarte from "@/app/foundation/training-compact/KlassenWechselKarte";
import { klassenKartenfarbe } from "@/app/foundation/KlassenFarbTag";
import FoundationSeitenKennzahlen from "@/app/foundation/shell/FoundationSeitenKennzahlen";
import SaisonRueckblick from "@/app/foundation/training-modern/SaisonRueckblick";
import { useSaisonRueckblick } from "@/app/foundation/training-modern/use-saison-rueckblick";
import { BcIcon, BcSeg, BcTable, type BcTableColumn } from "@/components/foundation/broadcast";
import { SkalaSchild, WertKaestchen } from "@/components/foundation/broadcast/WertKaestchen";
import { BELASTUNG_GRENZEN_7, stufeFuer } from "@/lib/foundation/stufen-farbe";
import { scoutStufenGrenzen } from "@/lib/scouting/scout-stufen-grenzen";
import type { GameState } from "@/lib/data/olyDataTypes";
import { prognostiziereDisziplinTraining } from "@/lib/training/disziplin-trainings-prognose";
import { attributZeilenAusPrognose, gebuchtJeAttribut } from "@/lib/training/attribut-zeilen-prognose";
import { teamStimmungAusWuenschen } from "@/lib/morale/team-stimmung-wuensche";
import {
  baueTrainingsZielKontext,
  bestimmeAusfallSpielerFuerSpieltag,
  entpackeTrainingsVerlauf,
} from "@/lib/training/spieltag-training";
import { trainingsHaerteAktivFuer } from "@/lib/resolve/trainings-haerte";
import { waehleTopWirkung } from "@/lib/training/training-wirkung";
import type { SpieltagsTransparenz, TransparenzAttribut } from "@/lib/training/spieltag-training";
import { getTrainingModePresentation } from "@/lib/training/training-mode-presentation";
import {
  STATIONEN,
  achsenFarbe,
  attributLabel,
  baueDisziplinKarten,
  baueKaderKennzahlen,
  baueLegende,
  baueTrainingZeilen,
  belastungNachTraining,
  bremseKurz,
  bremsGrundText,
  BREMSE_WARNSCHWELLE,
  moralErklaerung,
  moralTipp,
  moralZustandText,
  nettoSaison,
  potenzialKurz,
  potenzialTipp,
  potenzialTabelle,
  potenzialRegelKurz,
  wunschFolge,
  wunschOffen,
  naechsteSortierung,
  risikoProzent,
  sortiereKader,
  sortiereZeilen,
  stationDef,
  stationenBelegung,
  zielLabel,
  zonenText,
  type DisziplinKarte,
  type BremseKurz,
  type KaderSortSchluessel,
  type SortRichtung,
  type TrainingZeile,
} from "@/lib/training/training-modern-modell";
import type { VerletzungsQuote } from "@/lib/fatigue/fatigue-calibration";
import { verletzungsQuoteWirksam } from "@/lib/resolve/verletzungs-quote";
import type { PlayerTrainingMode } from "@/lib/training/training-plan-types";

import PlanR2 from "./PlanR2";
import { useRangSaisonende, type RangSaisonendeStand } from "./use-rang-saisonende";
import { mitWeltPrognose, rangTon, type WeltPrognoseZeile } from "@/lib/training/rang-saisonende-anzeige";
import { useFoundationStateOptional } from "@/lib/foundation/foundation-state-context";
import { useFormwochePlan } from "./FormwocheKasten";
import "./training-modern.css";
import { ZuwachsQuellenBlock } from "@/components/foundation/zuwachs-quellen/ZuwachsQuellen";
import { MoralImTraining } from "@/components/foundation/zuwachs-quellen/MoralImTraining";
import { WachstumsHover } from "@/components/foundation/wachstums-rechnung/WachstumsRechnung";
import { SaisonBalken, SaisonBalkenLegende, ZuwachsBalken } from "@/components/foundation/saison-balken/SaisonBalken";
import { baueSaisonStartAttribute } from "@/lib/training/saison-start-attribute";
import { DISZIPLINEN_GEORDNET } from "@/lib/market/disziplin-reihenfolge";
import { DisziplinIkon, getDisciplineIconSrc } from "@/app/foundation/DisciplineIcon";
import { disziplinKuerzelVon } from "@/lib/ui/disziplin-kuerzel";
import { ATTRIBUT_KUERZEL } from "@/lib/ui/attribut-kuerzel";
import VertragsEnde from "@/app/foundation/shared/VertragsEnde";
import { getTeamControlSettings } from "@/lib/foundation/team-control-settings";
import { useSeitenStand } from "@/lib/foundation/use-seiten-stand";
import { SpielerBildLink } from "@/app/foundation/shared/ProfilBild";

export type TrainingModernProps = TrainingCompactClientProps & {
  gameState: GameState;
  /** Formwoche: die ganze Auswahl des Teams (0 bis 2 Spieler) für den offenen Spieltag. Ohne diesen Weg gibt es keinen Kasten. */
  onSetFormwoche?: (teamId: string, playerIds: string[]) => void;
  /** Setzt Ziel-Disziplin + Weg gesammelt; `null` = zurück an den KI-Vorschlag. */
  onSetTrainingsZiele?: (
    aenderungen: Array<{
      playerId: string;
      ziel: { disziplinId: string; weg: number } | null;
    }>,
  ) => void;
  onZurKlassik?: () => void;
};

type Ansicht = "kader" | "spieler" | "plan" | "rueckblick";
type Entwurf = Record<string, { ziel?: { disziplinId: string; weg: number }; modus?: PlayerTrainingMode }>; // gleiche Form wie `Entwurf` in PlanR2.tsx

const MODI: Array<{ id: PlayerTrainingMode; kurz: string; name: string }> = [
  { id: "leicht", kurz: "L", name: "Leicht" },
  { id: "mittel", kurz: "M", name: "Mittel" },
  { id: "hart", kurz: "H", name: "Hart" },
];
const MINUS = "−";

function zahl(v: number | null | undefined, stellen = 0): string {
  if (v == null || !Number.isFinite(v)) return "—";
  const t = Math.abs(v).toLocaleString("de-DE", {
    minimumFractionDigits: stellen,
    maximumFractionDigits: stellen,
  });
  return v < 0 && Number(t.replace(",", ".")) !== 0 ? `${MINUS}${t}` : t;
}
function vz(v: number | null | undefined, stellen = 1): string {
  if (v == null || !Number.isFinite(v)) return "—";
  if (Math.abs(v) < 0.5 * 10 ** -stellen) return `±${zahl(0, stellen)}`;
  return `${v > 0 ? "+" : MINUS}${zahl(Math.abs(v), stellen)}`;
}
const ton = (v: number | null | undefined) => (v == null || Math.abs(v) < 0.05 ? "bc-delta bc-null" : v > 0 ? "bc-delta bc-plus" : "bc-delta bc-minus");

/* ================================================================ kleine Bausteine */

/** Klasse immer in ihrer Klassenfarbe, mit dem vorhandenen Klassen-Icon (Designsystem-Regel 21.11.). */
function KlasseTag({ klasse }: { klasse: string }) {
  const f = klassenKartenfarbe(klasse);
  const src = getClassIconSrc(klasse);
  return (
    <span
      className="te-klasse"
      style={f ? ({ "--kf": f.farbe } as CSSProperties) : undefined}
      data-bc-tip={f ? `${klasse} · ${f.achse}` : klasse}
    >
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt="" width={16} height={16} loading="lazy" />
      ) : null}
      {klasse}
    </span>
  );
}

/** KLASSEN-AUSGLEICH: vorher → nachher (klarer Fall) oder „auf der Kippe“, mit der Trainingswahl sofort neu. */
function KlassenPrognoseZeile({ klasse, prognose }: { klasse: string; prognose: TrainingZeile["klassenPrognose"] }) {
  if (!prognose) return null;
  const klar = prognose.art === "wechselt";
  return (
    <span
      className={`te-klassenprognose is-${prognose.art}`}
      data-testid="training-klassenprognose"
      data-bc-tip={
        klar
          ? "Mit diesem Training passen die Werte am Saisonende deutlich zur neuen Klasse. Gewechselt wird einmal am Saisonwechsel, die Farbe bleibt bis dahin."
          : "Die Klassen liegen eng beieinander. Ob der Wechsel kommt, entscheidet am Saisonwechsel die Besetzung der Klassen."
      }
    >
      <em>{klar ? "Wechselt:" : "Auf der Kippe:"}</em>
      <KlasseTag klasse={klasse} />
      <i aria-hidden="true">{klar ? "→" : "/"}</i>
      <KlasseTag klasse={prognose.nach} />
    </span>
  );
}

function Medaillon({ zeile, klein }: { zeile: Pick<TrainingZeile, "portrait" | "name">; klein?: boolean }) {
  return (
    <span className={`te-med${klein ? " is-klein" : ""}`}>
      {zeile.portrait ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={zeile.portrait} alt="" loading="lazy" />
      ) : (
        <b>{zeile.name.slice(0, 1)}</b>
      )}
    </span>
  );
}

function ModusSeg({
  wert,
  onWahl,
  gesperrt,
  wunsch,
  altersHart,
}: {
  wert: PlayerTrainingMode;
  onWahl: (m: PlayerTrainingMode) => void;
  gesperrt?: boolean;
  /** Gewünschte Intensität des Spielers: der Knopf bekommt eine Marke. */
  wunsch?: PlayerTrainingMode | null;
  /** Alters-Wagnis bei „Hart“: steht am Knopf. */
  altersHart?: string | null;
}) {
  return (
    <BcSeg
      ariaLabel="Intensität"
      wert={wert}
      gesperrt={gesperrt}
      onWahl={onWahl}
      optionen={MODI.map((m) => ({
        id: m.id,
        label: m.id === "hart" && altersHart ? `${m.kurz}!` : m.kurz,
        marke: wunsch === m.id,
        titel: [wunsch === m.id ? `${m.name} (Wunsch des Spielers)` : m.name, m.id === "hart" ? altersHart : null].filter(Boolean).join(". "),
      }))}
    />
  );
}

/**
 * „wünscht Leicht, nicht erfüllt, Folge: −12,0 Moral, solange verfehlt" für Intensität `modus`; nichts ohne Wunsch.
 * Die Zahl ist ein ZUSTAND auf der Moralskala 0 bis 100 (siehe `wunschFolge`), kein Abzug je Spieltag.
 */
function WunschZeile({
  zeile,
  modus,
  vorher,
  rechts,
}: {
  zeile: TrainingZeile;
  modus: PlayerTrainingMode;
  vorher?: PlayerTrainingMode;
  rechts?: boolean;
}) {
  if (!zeile.wunsch) return null;
  const folge = wunschFolge(zeile, modus);
  const name = MODI.find((m) => m.id === zeile.wunsch)?.name ?? zeile.wunsch;
  const erfuellt = zeile.wunsch === modus;
  const alt = vorher ? wunschFolge(zeile, vorher) : null;
  const tipp = moralTipp(zeile, modus);
  return (
    <p className={`te-wunschzeile ${erfuellt ? "is-ok" : "is-offen"}`} data-testid="training-wunschzeile">
      <BcIcon name={erfuellt ? "check" : "info"} />
      <span>
        wünscht <b>{name}</b> · {erfuellt ? "erfüllt" : "nicht erfüllt"}
        {folge ? (
          <>
            {" "}
            · Folge:{" "}
            {alt && alt.punkte !== folge.punkte ? (
              <>
                <b className="bc-t">{vz(alt.punkte, 1)}</b> →{" "}
              </>
            ) : null}
            <Tipp text={tipp ?? ""} rechts={rechts}>
              <b className={`bc-t te-moralzahl ${ton(folge.punkte)}`}>{vz(folge.punkte, 1)} Moral</b>
            </Tipp>{" "}
            <small>
              {folge.ergebnis === "offen" ? "(noch ohne Folge)" : `(${moralZustandText(folge).replace(/^[^ ]+ Moral /, "")})`}
            </small>
            {erfuellt ? null : <MoralVerlauf zeile={zeile} modus={modus} />}
          </>
        ) : null}
      </span>
    </p>
  );
}

/** Belastung auf der Skala „Fest“ (Farbkonzept): weniger ist besser, Kästchen und Skalenfarben aus `stufeFuer`, nie eigene Hex-Werte. */
const BELASTUNG_SKALA = [
  { breite: 25, farbe: "gruen" },
  { breite: 25, farbe: "gelb" },
  { breite: 30, farbe: "orange" },
  { breite: 20, farbe: "rot" },
] as const;

/** Risikokurve des Spielstands (`verletzungsQuoteWirksam`) fuer die Prozentzahlen an den Belastungs-Balken; ohne Anbieter die alte. */
const VerletzungsQuoteKontext = createContext<VerletzungsQuote>("alt");

function BelastungKaestchen({ wert, ohneHover = false }: { wert: number; ohneHover?: boolean }) {
  const quote = useContext(VerletzungsQuoteKontext);
  return (
    <WertKaestchen
      wert={wert}
      skala="fest"
      grenzen={BELASTUNG_GRENZEN_7}
      wenigerIstBesser
      ohneHover={ohneHover}
      tip={`Belastung ${zahl(wert)} · ${zonenText(wert)} · Verletzungsrisiko ${zahl(risikoProzent(wert, quote), 1)} %`}
    />
  );
}

function Belastung({ fatigue, naechste }: { fatigue: number; naechste?: number }) {
  const quote = useContext(VerletzungsQuoteKontext);
  return (
    <div
      className="te-bel"
      data-bc-tip={`Belastung ${zahl(fatigue)} · ${zonenText(fatigue)} · Verletzungsrisiko ${zahl(risikoProzent(fatigue, quote), 1)} %`}
    >
      <div className="te-bel__skala" aria-hidden="true">
        {BELASTUNG_SKALA.map((z) => (
          <i key={z.farbe} className={`sf-${z.farbe}`} style={{ width: `${z.breite}%` }} />
        ))}
        <u style={{ left: `${Math.min(100, fatigue)}%` }} />
        {naechste != null ? <s style={{ left: `${Math.min(100, naechste)}%` }} /> : null}
      </div>
      <span className="bc-t te-bel__zahl">
        <BelastungKaestchen wert={fatigue} ohneHover />
        {naechste != null ? <em> → {zahl(naechste)}</em> : null}
        <small> · {zahl(risikoProzent(fatigue, quote), 1)} %</small>
      </span>
    </div>
  );
}

/** Schalter der Legende „So rechnet die Entwicklung": Knopf in den Tafelköpfen, Panel an der Seite. */
const LegendeCtx = createContext<{ offen: boolean; umschalten: () => void }>({
  offen: false,
  umschalten: () => undefined,
});

function LegendeKnopf() {
  const { offen, umschalten } = useContext(LegendeCtx);
  return (
    <button
      type="button"
      className={`te-legendeknopf${offen ? " is-an" : ""}`}
      aria-expanded={offen}
      data-testid="training-legende-knopf"
      onClick={umschalten}
    >
      <BcIcon name="info" /> So rechnet’s
    </button>
  );
}

/** Kurzmarke eines gebremsten Attributs im Wegbalken: „voll" am Maximum, „Limit", „knapp" oder „Achse". */
const BREMSE_MARKE: Record<NonNullable<TransparenzAttribut["grund"]>, string> = {
  maximum: "voll",
  limit: "Limit",
  eng: "knapp",
  achse: "Achse",
};

function AttributBalken({
  eintraege,
  transparenz,
}: {
  eintraege: TrainingZeile["profil"];
  /** Zeigt je Attribut, wenn es am Maximum/Limit steht („Will 60 · voll"). */
  transparenz?: SpieltagsTransparenz | null;
}) {
  return (
    <span className="te-prof">
      {eintraege.map((p) => {
        const t = transparenz?.attribute.find((a) => a.attribute === p.attribute);
        const marke = t?.grund ? BREMSE_MARKE[t.grund] : null;
        return (
          <span key={p.attribute} style={{ "--af": achsenFarbe(p.attribute) } as CSSProperties}>
            <i />
            {p.label} <b className="bc-t">{Math.round(p.anteil * 100)}</b>
            {t && marke ? (
              <em className={`te-marke${t.grund === "maximum" || t.grund === "limit" ? " is-voll" : ""}`} data-bc-tip={bremsGrundText(t)}>
                {marke}
              </em>
            ) : null}
          </span>
        );
      })}
    </span>
  );
}

/**
 * Erklärung zum Anfassen: Hover oder Fokus öffnet das Feld (auch per Tastatur), nichts davon ist Dauertext. Das Feld ist
 * `position: fixed` und wird an den Bildschirm geklemmt, damit scrollende Tafeln es nicht abschneiden.
 */
type TipTabelle = { zeilen: ReadonlyArray<readonly [string, string]>; regel?: string };

/** Hover als kleine Tabelle (Chris, 21.12.): Zeile je Wert, darunter höchstens eine Zeile Regel. */
function TabelleInhalt({ tabelle }: { tabelle: TipTabelle }) {
  return (
    <>
      <table className="te-tipp__tab">
        <tbody>
          {tabelle.zeilen.map(([name, wert], i) => (
            <tr key={name} className={i === tabelle.zeilen.length - 1 ? "is-summe" : undefined}>
              <th scope="row">{name}</th>
              <td className="bc-t">{wert}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {tabelle.regel ? <p className="te-tipp__regel">{tabelle.regel}</p> : null}
    </>
  );
}

function Tipp({ text, tabelle, schlicht, children }: { text?: string; tabelle?: TipTabelle | null; schlicht?: boolean; children: React.ReactNode; rechts?: boolean }) {
  const [pos, setPos] = useState<{
    left: number;
    top?: number;
    bottom?: number;
    width: number;
  } | null>(null);
  const oeffne = (el: HTMLElement) => {
    const r = el.getBoundingClientRect();
    const width = Math.min(440, window.innerWidth - 16);
    const left = Math.max(8, Math.min(r.left, window.innerWidth - width - 8));
    const unten = window.innerHeight - r.bottom;
    setPos(unten > 190 || unten > r.top ? { left, top: r.bottom + 6, width } : { left, bottom: window.innerHeight - r.top + 6, width });
  };
  return (
    <span
      className={`te-tipp${schlicht ? " is-schlicht" : ""}`}
      tabIndex={0}
      onMouseEnter={(e) => oeffne(e.currentTarget)}
      onFocus={(e) => oeffne(e.currentTarget)}
      onMouseLeave={() => setPos(null)}
      onBlur={() => setPos(null)}
    >
      {children}
      {pos ? (
        <span className="te-tipp__box" role="tooltip" style={pos}>
          {tabelle ? <TabelleInhalt tabelle={tabelle} /> : text}
        </span>
      ) : null}
    </span>
  );
}

/** Warnzeichen für die Tabelle: nur, wenn der Weg wegen Maximum/Limit spürbar weniger bringt. */
function BremseZeichen({ bremse }: { bremse: BremseKurz | null }) {
  if (!bremse || bremse.verlustAnteil < BREMSE_WARNSCHWELLE) return null;
  const grund = bremse.attribute.slice(0, 3).map(bremsGrundText).join(". ");
  return (
    <span
      className={`te-brems${bremse.mitMaximum ? " is-max" : ""}`}
      data-testid="training-bremse-zeichen"
      data-bc-tip={`${bremse.text}. ${grund}.`}
    >
      ▲ −{bremse.verlustProzent} %
    </span>
  );
}

/** Potenzial-Beschleuniger und Maximum-Bremse des nächsten Spieltags, aus derselben Rechnung wie die Buchung. */
function TransparenzBlock({ t, rechts }: { t: SpieltagsTransparenz | null; rechts?: boolean }) {
  if (!t) return null;
  const kurz = potenzialKurz(t);
  const bremse = bremseKurz(t);
  const b = t.beschleuniger;
  return (
    <div className="te-trans" data-testid="training-transparenz">
      <div className="te-trans__zeile">
        <Tipp {...(potenzialTabelle(t) ? { tabelle: { zeilen: potenzialTabelle(t)!, regel: potenzialRegelKurz(t) } } : { text: potenzialTipp(t) })} rechts={rechts}>
          <span className="te-gk">Potenzial</span>
        </Tipp>
        {kurz ? (
          <>
            <b className="bc-t te-trans__faktor">× {zahl(b.faktor, 2)}</b>
            <small>
              {b.luecke >= 0.5 ? `Rest ${zahl(b.luecke, 0)} bis Potenzial ${zahl(b.potenzial, 1)}` : `am Potenzial ${zahl(b.potenzial, 1)}`}
            </small>
          </>
        ) : (
          <small>kein Potenzial hinterlegt, × 1,00</small>
        )}
      </div>
      <div className={`te-trans__zeile${bremse ? " is-bremse" : ""}`}>
        <Tipp
          text={
            bremse
              ? `${bremse.attribute.map(bremsGrundText).join(". ")}. Der Weg bringt ${bremse.verlustProzent} % weniger als ohne Bremse; nur ${zahl(bremse.umgeleitet, 2)} Attributpunkte davon fließen als Nebeneffekt in andere Attribute.`
              : "Alle Attribute des Weges haben noch Luft bis zu ihrem Limit und zum Maximum 99: keine Bremse."
          }
          rechts={rechts}
        >
          <span className="te-gk">Maximum-Bremse</span>
        </Tipp>
        {bremse ? (
          <>
            <b className="bc-t te-trans__faktor bc-minus">−{bremse.verlustProzent} % Zuwachs</b>
            <small>
              Der Weg bringt {bremse.verlustProzent} % weniger: {bremse.attribute
                .slice(0, 3)
                .map(
                  (a) =>
                    `${attributLabel(a.attribute)} ${a.amMaximum ? "am Maximum" : a.grund === "achse" ? "Achse gebremst" : a.grund === "limit" ? "am Limit" : "nahe am Limit"}`,
                )
                .join(" · ")}
            </small>
          </>
        ) : (
          <small>keine Bremse, alle Weg-Attribute haben Luft</small>
        )}
      </div>
    </div>
  );
}

/** Verlauf des Wunsches als Chips: ab wann folgenlos, unter Druck, verfehlt, mit Moralpunkten (0..100). */
function MoralVerlauf({ zeile, modus }: { zeile: TrainingZeile; modus: PlayerTrainingMode }) {
  const m = moralErklaerung(zeile, modus);
  if (!m || m.stufen.length === 0) return null;
  return (
    <span className="te-moralverlauf" data-testid="training-moral-verlauf">
      {m.stufen.map((st) => (
        <span key={st.ab} className={`te-stufe is-${st.ergebnis}${st.aktuell ? " is-jetzt" : ""}`}>
          {st.ab === st.bis
            ? `Sp. ${st.ab}`
            : st.ab === 1
              ? `bis Sp. ${st.bis}`
              : st.bis >= (zeile.wunschDaten?.saisonSpieltage ?? 20)
                ? `ab Sp. ${st.ab}`
                : `Sp. ${st.ab}–${st.bis}`}{" "}
          <b className="bc-t">{st.ergebnis === "offen" ? "folgenlos" : `${st.label} ${vz(st.punkte, 1)}`}</b>
        </span>
      ))}
    </span>
  );
}

function ArtMarke({ art }: { art: TrainingZeile["art"] }) {
  if (!art) return null;
  return <span className={`te-art${art === "neben" ? " is-neben" : ""}`}>{art === "primaer" ? "Primärweg" : "Nebenweg"}</span>;
}

/* ================================================================ Trainingshalle */

/** Spielername als Link zum Profil (22.12.); ohne Rückruf bleibt er Text. */
function SpielerName({ zeile, onDetails }: { zeile: TrainingZeile; onDetails?: (id: string, entryId: string) => void }) {
  if (!onDetails) return <>{zeile.name}</>;
  return (
    <NamenLink als="span" onOpen={() => onDetails(zeile.playerId, zeile.row.entryId)} titel={`${zeile.name} · Spielerprofil öffnen`} testId="training-spielername">
      {zeile.name}
    </NamenLink>
  );
}

function Halle({
  zeilen,
  gewaehlt,
  onWahl,
  trainingsZentrumPct,
  ueberlastet,
}: {
  zeilen: TrainingZeile[];
  gewaehlt: string | null;
  onWahl: (id: string) => void;
  trainingsZentrumPct: number;
  ueberlastet: number;
}) {
  const belegung = stationenBelegung(zeilen);
  return (
    <section className="te-halle" aria-label="Trainingshalle" data-testid="training-halle">
      <header className="te-halle__kopf">
        <h2>Trainingshalle</h2>
        <span>
          Trainingszentrum {trainingsZentrumPct > 0 ? `+${zahl(trainingsZentrumPct)} %` : "ohne Bonus"} · jede Station ist ein Schwerpunkt ·
          Klick auf eine Figur wählt den Spieler
        </span>
        {ueberlastet > 0 ? <strong className="te-halle__warn">{ueberlastet} überlastet</strong> : null}
      </header>
      <div className="te-halle__stationen">
        {belegung.map(({ id, zeilen: leute }) => {
          const st = stationDef(id);
          return (
            <div
              key={id}
              className="te-sta"
              style={
                {
                  "--f": st.farbe,
                  flexGrow: Math.max(1, leute.length),
                } as CSSProperties
              }
            >
              <div className="te-sta__tafel">
                <b>{id === "reha" ? st.name : `${st.name} · ${st.kurz}`}</b>
                <small>{leute.length} Spieler</small>
              </div>
              <div className="te-sta__leute">
                {leute.map((z) => (
                  <button
                    key={z.playerId}
                    type="button"
                    className={`te-hf${gewaehlt === z.playerId ? " is-an" : ""}${istRot(z) ? " is-rot" : ""}${z.verletzt ? " is-reha" : ""}`}
                    onClick={() => onWahl(z.playerId)}
                    data-bc-tip={`${z.name} · Belastung ${zahl(z.fatigue)}`}
                  >
                    {istRot(z) ? <span className="te-hf__ruf">überlastet</span> : null}
                    <span className="te-hf__fig">
                      <PlayerPixelSprite
                        playerId={z.playerId}
                        size={104}
                        dir="south"
                        anim={id === "pow" ? "angriff" : id === "spe" ? "walk" : "pose"}
                        fallback={<Medaillon zeile={z} />}
                      />
                    </span>
                    <span className="te-hf__last" aria-hidden="true">
                      <i
                        className={`sf-${stufeFuer({ wert: z.fatigue, skala: "fest", grenzen: BELASTUNG_GRENZEN_7, wenigerIstBesser: true })?.farbe ?? "gelb"}`}
                        style={{ width: `${Math.min(100, z.fatigue)}%` }}
                      />
                    </span>
                    <span className="te-hf__nm">{z.name}</span>
                  </button>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

const istRot = (z: TrainingZeile) => !z.verletzt && z.fatigue >= 50;

/* ================================================================ Kader: Tabelle */

/** Moral-Folge des Wunsches bei der gewählten Intensität (Zustand, dieselbe Rechnung wie der Moral-Dienst). */
function WunschMoral({ zeile }: { zeile: TrainingZeile }) {
  const folge = wunschFolge(zeile, zeile.modus);
  if (!folge || folge.punkte === 0) return null;
  return <small className={`bc-t ${ton(folge.punkte)}`}> {vz(folge.punkte, 0)} Moral</small>;
}

/** Hinter „Gesamt“: die drei Töpfe und wie viel davon schon sicher ist. */
function nettoTabelle(z: TrainingZeile): TipTabelle {
  const t = z.toepfe;
  return {
    zeilen: [
      ["Training", vz(t.training, 1)],
      ["Spiel", vz(t.spiel, 1)],
      ["Von allein", vz(t.alter, 1)],
      ["Gesamt", vz(nettoSaison(z), 1)],
      ["Davon schon sicher", vz(t.sicher.gesamt, 1)],
    ],
    regel: "Summe der zwölf Attribute, ganze Saison.",
  };
}

/** Der kurze Grund zum Training im Hover der Rechnung: Ziel, Intensitaet, Vorliebe. */
function trainingGrund(z: TrainingZeile): string {
  if (z.verletzt) return "ruht, er ist verletzt";
  if (!z.ziel) return "kein Ziel gesetzt";
  const vorliebe = z.vorliebeAktuell === 1 ? " · Lieblingsdisziplin" : z.vorliebeAktuell === -1 ? " · ungeliebt" : "";
  return `Ziel ${zielLabel(z.ziel.disziplinId)} · ${getTrainingModePresentation(z.modus).label}${vorliebe}`;
}

/** Die Zahl des Zuwachses mit ihrer Rechnung beim Drueberfahren; ohne Wachstumsformel die bisherige kleine Aufschluesselung. */
function NettoMitRechnung({ zeile: z }: { zeile: TrainingZeile }) {
  const wert = (
    <b className={`bc-t te-gesamt ${ton(nettoSaison(z))}`} data-testid="training-kader-netto">
      {vz(nettoSaison(z), 1)}
    </b>
  );
  return z.rechnung ? (
    <WachstumsHover rechnung={z.rechnung} trainingGrund={trainingGrund(z)} ausrichtung="mitte">
      {wert}
    </WachstumsHover>
  ) : (
    <Tipp tabelle={nettoTabelle(z)} schlicht>
      {wert}
    </Tipp>
  );
}

type WunschRueckgaengig = {
  stufen: Array<[string, PlayerTrainingMode]>;
  merke: (stufen: Array<[string, PlayerTrainingMode]>) => void;
};

/** „Alle auf Wunschstufe“ fuer den vorhandenen Kader (Chris, 24.12.), mit Rueckgaengig. Verletzte bleiben, wer keinen Wunsch hat auch. */
function WunschKnoepfe({
  zeilen,
  onModus,
  gesperrt,
  rueckgaengig,
}: {
  zeilen: TrainingZeile[];
  onModus: (playerId: string, m: PlayerTrainingMode) => void;
  gesperrt: boolean;
  rueckgaengig: WunschRueckgaengig;
}) {
  const offen = zeilen.filter((z) => !z.verletzt && wunschOffen(z));
  return (
    <span className="te-wunschknoepfe">
      {rueckgaengig.stufen.length > 0 ? (
        <button
          type="button"
          className="te-legendeknopf"
          data-testid="training-wunsch-rueckgaengig"
          disabled={gesperrt}
          onClick={() => {
            for (const [playerId, stufe] of rueckgaengig.stufen) onModus(playerId, stufe);
            rueckgaengig.merke([]);
          }}
        >
          Rückgängig
        </button>
      ) : null}
      <button
        type="button"
        className="te-legendeknopf"
        data-testid="training-alle-wunschstufe"
        disabled={gesperrt || offen.length === 0}
        data-bc-tip="Setzt jeden Spieler mit offenem Wunsch auf seine gewünschte Intensität. Grüner Punkt: die gewählte Stufe ist sein Wunsch. Gelber Punkt: diese Stufe wünscht er sich, gewählt ist eine andere."
        onClick={() => {
          rueckgaengig.merke(offen.map((z) => [z.playerId, z.modus]));
          for (const z of offen) onModus(z.playerId, z.wunsch!);
        }}
      >
        Alle auf Wunschstufe{offen.length > 0 ? ` (${offen.length})` : ""}
      </button>
    </span>
  );
}

/** Vorzeichenzahl in Zeilenfarbe; Werte unter 0,05 stehen als „±0“. */
function Zuwachs({ wert, gross }: { wert: number; gross?: boolean }) {
  return <b className={`bc-t ${ton(wert)}${gross ? " te-gesamt" : ""}`}>{Math.abs(wert) < 0.05 ? "±0" : vz(wert, 1)}</b>;
}

/** Was hinter einem Topf steht: schon gebucht (sicher) und was der Forecast noch erwartet. */
function topfTabelle(z: TrainingZeile, k: "training" | "spiel" | "alter"): TipTabelle {
  const t = z.toepfe;
  const zeilen: Array<[string, string]> = [
    ["Schon gebucht (sicher)", vz(t.sicher[k], 1)],
    ["Bis Saisonende erwartet", vz(t[k] - t.sicher[k], 1)],
  ];
  if (k === "spiel" && z.forecast) zeilen.push(["Einsätze erwartet", `${z.forecast.einsaetze} von ${z.forecast.spieltage} Spieltagen`]);
  if (k === "alter") {
    zeilen.push(["· Grundentwicklung", vz(t.grund, 1)]);
    zeilen.push(["· Abbau", vz(-t.abbau, 1)]);
  }
  if (k === "training" && z.nettoTeile) {
    if (z.nettoTeile.wunschFaktor !== 1) zeilen.push(["· Wunsch auf Training", `×${zahl(z.nettoTeile.wunschFaktor, 2)}`]);
    if (z.nettoTeile.belastung < 0) zeilen.push(["· Überlastung auf Training", `${vz(z.nettoTeile.belastung * 100, 0)} %`]);
  }
  zeilen.push(["Zusammen", vz(t[k], 1)]);
  const regel =
    k === "training"
      ? "Was der Trainingsplan bringt."
      : k === "spiel"
        ? "Was Einsätze und Leistung bringen. Schätzung: gesetzte Aufstellung, sonst der beste Vorschlag; jeder Spieltag ersetzt ein Stück davon durch echte Punkte."
        : "Was von allein passiert: Grundentwicklung minus Abbau.";
  return { zeilen, regel };
}

/** Disziplin, darunter alle drei Trainings-Attribute in Kürzeln; alles Weitere (Weg, Vorlieben, Bremsen) im Hover. */
function TrainiertZelle({ z, onPlan }: { z: TrainingZeile; onPlan: (id: string) => void }) {
  if (z.verletzt) {
    return (
      <span className="te-reha">
        <b>+ Reha</b> nicht einsetzbar · Training ruht
      </span>
    );
  }
  if (!z.ziel) return <span className="bc-null">kein Ziel</span>;
  const bremse = bremseKurz(z.transparenz);
  const bremstSpuerbar = !!bremse && bremse.verlustAnteil >= BREMSE_WARNSCHWELLE;
  const ungeliebt = z.vorliebeAktuell === -1;
  const details: Array<[string, string]> = [["Weg", z.art === "primaer" ? "Primärweg" : "Nebenweg"]];
  if (z.vorlieben) {
    details.push(["Lieblinge", z.vorlieben.lieblinge.map((d) => zielLabel(d)).join(", ")]);
    details.push(["Ungeliebt", zielLabel(z.vorlieben.ungeliebt)]);
  }
  for (const a of z.transparenz?.attribute ?? []) if (a.grund) details.push([attributLabel(a.attribute), bremsGrundText(a)]);
  return (
    <span className="te-train">
      <span className="te-train__disz">
        <Tipp schlicht tabelle={{ zeilen: details, regel: "Klick öffnet die Planung dieses Spielers." }}>
          <button
            type="button"
            className="te-train__knopf"
            data-testid="training-kader-disziplin"
            onClick={(e) => {
              e.stopPropagation();
              onPlan(z.playerId);
            }}
          >
            <DisziplinIkon disciplineId={z.ziel.disziplinId} label={zielLabel(z.ziel.disziplinId)} size="1.3em" rand="0.25em" />
            {zielLabel(z.ziel.disziplinId)}
          </button>
        </Tipp>
        {z.vorliebeAktuell === 1 ? (
          <i className="te-mk is-lieb" data-testid="training-kader-vorlieben" data-bc-tip="Lieblingsdisziplin: mehr Training und +Moral">
            ♥
          </i>
        ) : null}
        {bremstSpuerbar || ungeliebt ? (
          <i
            className="te-mk is-warn"
            data-testid="training-bremse-zeichen"
            data-bc-tip={[
              ungeliebt ? "Ungeliebte Disziplin: weniger Training und −Moral." : null,
              bremstSpuerbar ? `${bremse!.text}: ${bremse!.verlustProzent} % weniger.` : null,
            ]
              .filter(Boolean)
              .join(" ")}
          >
            ⚠
          </i>
        ) : null}
      </span>
      <span className="te-train__attr">
        {z.profil.map((p) => (
          <span key={p.attribute} style={{ "--af": achsenFarbe(p.attribute) } as CSSProperties} title={p.label}>
            <i />
            {ATTRIBUT_KUERZEL[p.attribute]} <b>{Math.round(p.anteil * 100)}</b>
          </span>
        ))}
      </span>
    </span>
  );
}

function KaderTabelle({
  zeilen,
  gewaehlt,
  onWahl,
  onPlan,
  onModus,
  gesperrt,
  diszFilter,
  onDetails,
  wunschRueckgaengig,
  klassenListe,
}: {
  klassenListe?: TrainingCompactClientProps["klassenListe"];
  /** Gesetzt, solange „Alle auf Wunschstufe“ zurueckgenommen werden kann. */
  wunschRueckgaengig: WunschRueckgaengig;
  onDetails?: (id: string, entryId: string) => void;
  zeilen: TrainingZeile[];
  gewaehlt: string | null;
  onWahl: (id: string) => void;
  onPlan: (id: string) => void;
  onModus: (playerId: string, m: PlayerTrainingMode) => void;
  gesperrt: boolean;
  diszFilter: string | null;
}) {
  const [listeOffen, setListeOffen] = useState(false);
  const [sort, setSort] = useState<{
    schluessel: KaderSortSchluessel;
    richtung: SortRichtung;
  }>({ schluessel: "netto", richtung: "ab" });
  const sortiert = useMemo(() => sortiereKader(zeilen, sort.schluessel, sort.richtung), [zeilen, sort]);
  const kopf = (schluessel: KaderSortSchluessel, text: string, standard: SortRichtung = "ab") => ({
    kopf: (
      <>
        {text}
        {sort.schluessel === schluessel ? (sort.richtung === "ab" ? " ▾" : " ▴") : ""}
      </>
    ),
    onKopf: () => setSort((alt) => naechsteSortierung(alt, schluessel, standard)),
    aktiv: sort.schluessel === schluessel,
  });
  const topf = (k: "training" | "spiel" | "alter", text: string): BcTableColumn<TrainingZeile> => ({
    key: k,
    breite: "5.4em",
    rechts: true,
    ...kopf(k, text),
    render: (z) => (
      <Tipp schlicht tabelle={topfTabelle(z, k)}>
        <span data-testid={`training-kader-${k}`}>
          <Zuwachs wert={z.toepfe[k]} />
        </span>
      </Tipp>
    ),
  });
  const spalten: Array<BcTableColumn<TrainingZeile>> = [
    {
      key: "name",
      breite: "minmax(0,1.5fr)",
      ...kopf("name", "Spieler", "auf"),
      render: (z) => (
        <span className="te-sp">
          <SpielerBildLink id={z.playerId}><Medaillon zeile={z} klein /></SpielerBildLink>
          <span>
            <PassendText as="strong" mindest={0.6}><SpielerName zeile={z} onDetails={onDetails} /></PassendText>
            <small>
              <KlasseTag klasse={z.klasse} />
              {z.gesamt != null ? <span title="Stärke (Mittel der zwölf Attribute, nicht der Liga-OVR)">{` · ${zahl(z.gesamt, 1)}`}</span> : ""}
              {z.alter != null ? <span data-testid="training-kader-alter">{` · ${z.alter} J.`}</span> : ""}
            </small>
            <KlassenPrognoseZeile klasse={z.klasse} prognose={z.klassenPrognose} />
          </span>
        </span>
      ),
    },
    {
      key: "ziel",
      breite: "minmax(0,1.7fr)",
      ...kopf("ziel", "Trainiert", "auf"),
      render: (z) => <TrainiertZelle z={z} onPlan={onPlan} />,
    },
    {
      key: "modus",
      breite: "9em",
      ...kopf("modus", "Härte", "auf"),
      render: (z) => (
        <span className="te-haerte">
          <ModusSeg wert={z.modus} wunsch={z.wunsch} altersHart={z.altersHart} onWahl={(m) => onModus(z.playerId, m)} gesperrt={gesperrt || z.verletzt} />
          {z.wunsch && z.wunsch === z.modus ? (
            <i className="te-mk is-ok" data-testid="training-kader-wunsch" data-bc-tip={`Wunsch erfüllt. ${z.row.trainingDemand?.detail ?? ""}`}>
              ✓
            </i>
          ) : null}
        </span>
      ),
    },
    topf("training", "Training"),
    topf("spiel", "Spiel"),
    topf("alter", "Von allein"),
    {
      key: "netto",
      breite: "6.2em",
      rechts: true,
      ...kopf("netto", "Gesamt"),
      render: (z) => <NettoMitRechnung zeile={z} />,
    },
    {
      key: "potenzial",
      breite: "8.6em",
      rechts: true,
      ...kopf("potenzial", "Potenzial"),
      render: (z) =>
        z.gesamt != null && z.potenzial != null ? (
          <Tipp
            schlicht
            {...(potenzialTabelle(z.transparenz, z.gesamt)
              ? { tabelle: { zeilen: potenzialTabelle(z.transparenz, z.gesamt)!, regel: potenzialRegelKurz(z.transparenz) } }
              : { text: `Stärke ${zahl(z.gesamt, 1)} von Potenzial ${zahl(z.potenzial, 1)}.` })}
          >
            <span className="te-pot">
              <span className="te-pot__bar">
                <i style={{ width: `${Math.min(100, (z.gesamt / Math.max(z.potenzial, 1)) * 100)}%` }} />
              </span>
              <b className="bc-t">{zahl(z.gesamt)}</b>
              <small className="bc-t"> / {zahl(z.potenzial)}</small>
            </span>
          </Tipp>
        ) : (
          <span className="bc-null">—</span>
        ),
    },
    {
      key: "belastung",
      breite: "6.6em",
      rechts: true,
      ...kopf("belastung", "Müde"),
      render: (z) => <Muede z={z} />,
    },
  ];
  const raster = { gridTemplateColumns: spalten.map((s) => s.breite).join(" ") };
  return (
    <section className="te-tafel te-kader" data-testid="training-kader-tabelle">
      <header className="te-tafel__kopf">
        <h2>Kader · wer trainiert was</h2>
        <span>
          {zeilen.length} Spieler
          {diszFilter ? ` · Filter: ${zielLabel(diszFilter)}` : ""} · ♥ Liebling · ✓ Wunsch erfüllt · ⚠ Training stößt an eine Grenze
        </span>
        <WunschKnoepfe zeilen={zeilen} onModus={onModus} gesperrt={gesperrt} rueckgaengig={wunschRueckgaengig} />
        {klassenListe?.length ? (
          <button type="button" className="te-klassen-knopf" aria-expanded={listeOffen} onClick={() => setListeOffen(!listeOffen)} data-testid="training-klassenwechsel-knopf">
            Neue Klassen ({klassenListe.filter((z) => z.eigen).length} in deinem Kader)
          </button>
        ) : null}
        <LegendeKnopf />
      </header>
      {listeOffen ? (
        <div className="te-klassen-liste is-new-look">
          <KlassenWechselKarte zeilen={klassenListe ?? []} onOpenPlayerDetails={(i) => onDetails?.(i.playerId, zeilen.find((z) => z.playerId === i.playerId)?.row.entryId ?? i.playerId)} />
        </div>
      ) : null}
      <div className="te-gruppe" style={raster} aria-hidden="true">
        <span style={{ gridColumn: "4 / span 4" }}>Zuwachs diese Saison · Attributpunkte</span>
      </div>
      <BcTable
        className="te-tbl te-tbl--kader"
        spalten={spalten}
        zeilen={sortiert}
        zeilenKey={(z) => z.playerId}
        zeilenProps={(z) => ({ onClick: () => onWahl(z.playerId) })}
        zeilenKlasse={(z) =>
          `${gewaehlt === z.playerId ? "is-eigene" : ""}${diszFilter && z.ziel?.disziplinId !== diszFilter ? " is-aus" : ""}`
        }
        leer={<div className="te-leer">Keine Spieler im Kader.</div>}
      />
    </section>
  );
}

/** Erschöpfung heute und höchster erwarteter Stand der restlichen Saison (mit Einsätzen und Training). */
function Muede({ z }: { z: TrainingZeile }) {
  const spitze = z.verletzt ? null : z.forecast;
  const tip = spitze
    ? `Heute ${zahl(z.fatigue)}. Höchster erwarteter Stand ${zahl(spitze.maximum)} am Spieltag ${spitze.maximumSpieltag} (bei ${spitze.einsaetze} erwarteten Einsätzen).`
    : `Heute ${zahl(z.fatigue)}.`;
  return (
    <Tipp schlicht text={tip}>
      <span className="te-muede bc-t" data-testid="training-kader-muede">
        {zahl(z.fatigue)}
        {spitze ? (
          <>
            <small> → </small>
            <WertKaestchen wert={spitze.maximum} skala="fest" grenzen={BELASTUNG_GRENZEN_7} wenigerIstBesser ohneHover />
          </>
        ) : null}
      </span>
    </Tipp>
  );
}

/* ================================================================ Disziplin-Radar */

function Radar({
  karten,
  zeilen,
  filter,
  onFilter,
}: {
  karten: DisziplinKarte[];
  zeilen: TrainingZeile[];
  filter: string | null;
  onFilter: (id: string | null) => void;
}) {
  return (
    <section className="te-tafel te-radar" data-testid="training-radar">
      <header className="te-tafel__kopf">
        <h2>Welche Disziplinen noch kommen</h2>
        <span>Auftritte offen · Plätze · wer im Kader darauf trainiert (Klick filtert die Tabelle)</span>
      </header>
      <div className="te-radar__raster">
        {karten.map((k) => {
          const trainieren = zeilen.filter((z) => !z.verletzt && z.ziel?.disziplinId === k.disziplinId).length;
          return (
            <button
              key={k.disziplinId}
              type="button"
              className={`te-rk${filter === k.disziplinId ? " is-an" : ""}${k.offen === 0 ? " is-zu" : ""}`}
              aria-pressed={filter === k.disziplinId}
              data-bc-tip={`${k.label}: ${k.offen} Auftritte offen, ${k.plaetze ?? "?"} Plätze, ${trainieren} trainieren darauf`}
              onClick={() => onFilter(filter === k.disziplinId ? null : k.disziplinId)}
            >
              <b>{getDisciplineIconSrc(k.disziplinId, k.label) ? <DisziplinIkon disciplineId={k.disziplinId} label={k.label} size="1.3em" rand="0" /> : disziplinKuerzelVon(k.disziplinId, k.label)}</b>
              <span className="bc-t">×{k.offen}</span>
              <small className="bc-t">{k.plaetze != null ? `${k.plaetze} Plätze` : "—"}</small>
              <i className="te-rk__bar" style={{ opacity: trainieren > 0 ? 1 : 0.25 }}>
                <u style={{ width: `${Math.min(100, trainieren * 25)}%` }} />
              </i>
              <em className="bc-t">{trainieren}</em>
            </button>
          );
        })}
      </div>
    </section>
  );
}

/* ================================================================ Belastungs-Verlauf (Mini-Sparkline) */

/* ================================================================ Im Blick */

function ImBlick({
  zeile,
  index,
  anzahl,
  onModus,
  gesperrt,
  onDetails,
  onPlan,
  wirkung,
}: {
  wirkung?:
    | (Omit<NonNullable<ReturnType<typeof prognostiziereDisziplinTraining>>, "zeilen"> & { zeilen: WeltPrognoseZeile[] })
    | null;
  zeile: TrainingZeile | null;
  index: number;
  anzahl: number;
  onModus: (playerId: string, m: PlayerTrainingMode) => void;
  gesperrt: boolean;
  onDetails?: (id: string, entryId: string) => void;
  onPlan: () => void;
}) {
  const quote = useContext(VerletzungsQuoteKontext);
  if (!zeile) {
    return (
      <aside className="te-tafel te-blick">
        <header className="te-tafel__kopf">
          <h2>Im Blick</h2>
        </header>
        <div className="te-leer">Wähle einen Spieler in der Halle oder in der Tabelle.</div>
      </aside>
    );
  }
  const so = zeile.row.seasonSoFar;
  const preset = getTrainingModePresentation(zeile.modus);
  return (
    <aside className="te-tafel te-blick" data-testid="training-im-blick">
      <header className="te-tafel__kopf">
        <h2>Im Blick</h2>
        <span>
          {index + 1} von {anzahl}
        </span>
        <button type="button" className="te-btn is-gold te-btn--klein te-blick__planknopf" data-testid="training-plan-aendern" onClick={onPlan}>
          <BcIcon name="zahnrad" /> Plan ändern
        </button>
        {onDetails ? (
          <button
            type="button"
            className="te-link"
            data-testid="training-player-profile-button"
            onClick={() => onDetails(zeile.playerId, zeile.row.entryId)}
          >
            Voller Bericht ›
          </button>
        ) : null}
      </header>
      <div className="te-blick__koerper">
        <div className="te-blick__kopf">
          <SpielerBildLink id={zeile.playerId}><Medaillon zeile={zeile} /></SpielerBildLink>
          <div>
            <h3><SpielerName zeile={zeile} onDetails={onDetails} /></h3>
            <p>
              <KlasseTag klasse={zeile.klasse} /> · <span title="Attribut-Schnitt: Mittel der zwölf Attribute. Nicht der OVR auf der Kaderkarte, der auch die Leistung zählt.">Attribut-Schnitt {zahl(zeile.gesamt, 1)}</span> / Potenzial {zahl(zeile.potenzial, 1)}
            </p>
            <KlassenPrognoseZeile klasse={zeile.klasse} prognose={zeile.klassenPrognose} />
          </div>
        </div>
        <div className="te-blick__plan">
          <div className="te-blick__zeile">
            <span className="te-gk">Plan</span>
            <ModusSeg
              altersHart={zeile.altersHart}
              wert={zeile.modus}
              wunsch={zeile.wunsch}
              onWahl={(m) => onModus(zeile.playerId, m)}
              gesperrt={gesperrt || zeile.verletzt}
            />
          </div>
          <WunschZeile zeile={zeile} modus={zeile.modus} rechts />
          {zeile.verletzt ? (
            <p className="te-hinweis is-warn">Nicht einsetzbar, das Training ruht bis zur Rückkehr.</p>
          ) : zeile.ziel ? (
            <>
              <div className="te-blick__ziel">
                <b className="te-haus">{zeile.zielLabel}</b>
                <ArtMarke art={zeile.art} />
                <small>{zeile.ziel.quelle === "ki" ? "Vorschlag der KI" : "von dir gesetzt"}</small>
              </div>
              <AttributBalken eintraege={zeile.profil} transparenz={zeile.transparenz} />
              <TransparenzBlock t={zeile.transparenz} rechts />
            </>
          ) : (
            <p className="te-hinweis">Kein Ziel gesetzt.</p>
          )}
          <p className="te-hinweis">
            {preset.label}: {preset.note}
            {zeile.row.trainingDemand ? ` · ${zeile.row.trainingDemand.label}` : ""}
          </p>
        </div>
        <div className="te-blick__paar">
          <div className="te-blick__saison">
            <span className="te-gk">
              Diese Saison{so ? ` · Spieltag ${so.matchdaysPlayed}/${so.totalMatchdays}` : ""}
              {zeile.rechnung ? (
                <>
                  {" · "}
                  <WachstumsHover rechnung={zeile.rechnung} trainingGrund={trainingGrund(zeile)}>
                    <b className={`bc-t ${ton(nettoSaison(zeile))}`}>{vz(nettoSaison(zeile), 1)} bis Saisonende</b>
                  </WachstumsHover>
                </>
              ) : null}
            </span>
            {so ? (
              // Schon gebucht, in denselben drei Töpfen wie die Kaderliste und das Profil (26.12.); die Prognose steht oben.
              <div className="te-vier">
                {([["training", "Training"], ["spiel", "Spiel"], ["alter", "Von allein"], ["gesamt", "Gebucht"]] as const).map(([k, name]) => (
                  <div key={k}>
                    <small>{name}</small>
                    <b className={`bc-t ${ton(zeile.toepfe.sicher[k])}`}>{vz(zeile.toepfe.sicher[k], 1)}</b>
                  </div>
                ))}
              </div>
            ) : (
              <p className="te-hinweis">Noch kein Spieltag im Budget.</p>
            )}
          </div>
          <div className="te-blick__bel">
            <span className="te-gk">
              <Tipp
                text={`Ab 25 beginnt das Verletzungsrisiko (${risikoProzent(50, quote)} % bei 50, ${risikoProzent(80, quote)} % bei 80, ${risikoProzent(100, quote)} % bei 100). Der Pfeil zeigt die Belastung nach dem nächsten Training in dieser Intensität, ohne Einsatz.`}
                rechts
              >
                Belastung
              </Tipp>{" "}
              <b className="bc-t">{zahl(zeile.fatigue)}</b> · {zonenText(zeile.fatigue)}
            </span>
            <Belastung fatigue={zeile.fatigue} naechste={zeile.verletzt ? undefined : (zeile.forecast?.naechste ?? belastungNachTraining(zeile.fatigue, zeile.modus))} />
          </div>
        </div>
        {wirkung && wirkung.zeilen.length > 0 ? (
          <div className="te-blick__saison te-blick__ankommt" data-testid="training-wo-es-ankommt">
            <span className="te-gk">
              Wo das ankommt · Eignung bis Saisonende
              {wirkung.eignungsModus === "schaetzung" && !wirkung.zeilen.some((z) => z.ligaRangEnde != null) ? (
                <small className="te-ankommt__hinweis" data-bc-tip="Die sechs größten von 20 Disziplinen (geschätzt)">
                  {" "}
                  · geschätzt
                </small>
              ) : null}
            </span>
            {wirkung.verletztJetzt ? (
              <p className="te-hinweis is-warn">
                {wirkung.ersterTrainingsSpieltag
                  ? `Training ruht, gerechnet ab Spieltag ${wirkung.ersterTrainingsSpieltag.nummer} (spätestens zurück).`
                  : "Bis Saisonende verletzt, daher kein Zuwachs."}
              </p>
            ) : null}
            {waehleTopWirkung(wirkung.zeilen, 6).map((d) => (
              <div key={d.disziplinId} className="te-kv" data-testid="training-ankommt-zeile">
                <span>
                  {zielLabel(d.disziplinId)}
                  {d.istZiel ? <small className="bc-t te-ziel-marke"> · Ziel</small> : null}
                  {d.ligaRangEnde != null ? (
                    <small className="bc-t" data-bc-tip="Voraussichtlicher Rang in deiner Liga am Saisonende, alle Spieler weitergerechnet">
                      {" "}
                      · Rang {d.ligaRangHeute} → <span className={rangTon(d.ligaRangHeute, d.ligaRangEnde)}>~{d.ligaRangEnde}.</span>
                    </small>
                  ) : d.kaderRangPrognose != null ? (
                    <small className="bc-t">
                      {" "}
                      · Platz {d.kaderRangHeute != null && d.kaderRangHeute !== d.kaderRangPrognose ? `${d.kaderRangHeute} → ` : ""}
                      {d.kaderRangPrognose}
                    </small>
                  ) : null}
                </span>
                <b className="bc-t">
                  {zahl(d.heute, 1)} → {zahl(d.prognose, 1)} <span className={ton(d.delta)}>{vz(d.delta, 2)}</span>
                </b>
              </div>
            ))}
          </div>
        ) : null}
      </div>
    </aside>
  );
}

/* ================================================================ Spieler-Ansicht */

/** Eignung in einer Disziplin als Kästchen: Skala Liga, Grenzen aus den Spielern der Kader der eigenen Liga (`scoutStufenGrenzen`). */
function DisziplinKaestchen({ wert, disziplinId, grenzen }: { wert: number | null | undefined; disziplinId: string; grenzen: ReturnType<typeof scoutStufenGrenzen> }) {
  return <WertKaestchen wert={wert} skala="liga" grenzen={grenzen[`d:${disziplinId}`]} feldName="Eigene Liga" text={wert != null ? zahl(wert, 1) : "–"} />;
}

type AttrZeile = TrainingZeile["row"]["attributeForecast"][number];

function SpielerAnsicht({
  zeile,
  gameState,
  teamId,
  onDetails,
  welt,
}: {
  zeile: TrainingZeile | null;
  gameState: GameState;
  teamId: string;
  onDetails?: (id: string, entryId: string) => void;
  welt: RangSaisonendeStand;
}) {
  const [aSort, setASort] = useState<{
    schluessel: string;
    richtung: SortRichtung;
  }>({ schluessel: "jetzt", richtung: "ab" });
  const [dSort, setDSort] = useState<{
    schluessel: string;
    richtung: SortRichtung;
  }>({ schluessel: "name", richtung: "auf" }); // Standardreihenfolge der Disziplinen (Chris, 19.12.)
  const playerId = zeile?.playerId ?? null;
  const prognose = useMemo(() => (playerId ? prognostiziereDisziplinTraining({ gameState, playerId }) : null), [gameState, playerId]);
  const verlauf = useMemo(() => (playerId ? entpackeTrainingsVerlauf(gameState, playerId) : []), [gameState, playerId]);
  // Saisonstart der Attribute (erst nach dem ersten gebuchten Spieltag bekannt): Basis für „gebucht seit Saisonstart“ in den Balken.
  const saisonStart = useMemo(() => {
    const spieler = playerId ? gameState.players.find((p) => p.id === playerId) : null;
    return spieler ? baueSaisonStartAttribute(spieler, gameState) : null;
  }, [gameState, playerId]);
  const ligaGrenzen = useMemo(() => scoutStufenGrenzen(gameState, teamId), [gameState, teamId]);
  if (!zeile) return <div className="te-tafel te-leer">Wähle im Reiter Kader einen Spieler.</div>;

  const attrWert = (a: AttrZeile, s: string): number | string => {
    switch (s) {
      case "name":
        return a.attribute;
      case "jetzt":
        return a.before;
      case "training":
      case "spiel":
      case "alter":
      case "gesamt":
        return zeile.toepfe.jeAttribut[a.attributeKey]?.[s] ?? 0;
      default:
        return a.after;
    }
  };
  // Zwölf Attribute (25.12.): dieselbe Rechnung wie Buchung, „Netto Saison“ und die Wirkung rechts (Trainingsziel, nicht Klassenprofil).
  const attributZeilen = attributZeilenAusPrognose(zeile.row.attributeForecast, prognose, gebuchtJeAttribut(gameState.players.find((p) => p.id === playerId), gameState));
  const attribute = sortiereZeilen(
    attributZeilen,
    (a) => attrWert(a, aSort.schluessel),
    aSort.richtung,
    (a) => a.attribute,
  );
  const kopfA = (key: string, text: string, rechts = true): BcTableColumn<AttrZeile> => ({
    key,
    breite: key === "name" ? "minmax(0,1.9fr)" : key === "decke" ? "minmax(0,0.9fr)" : key === "balken" || key === "zuwachs" ? "minmax(0,1fr)" : key === "training" ? "minmax(0,1.05fr)" : key === "alter" ? "minmax(0,1.25fr)" : "minmax(0,0.9fr)",
    rechts,
    kopf: (
      <>
        {text}
        {aSort.schluessel === key ? (aSort.richtung === "ab" ? " ▾" : " ▴") : ""}
      </>
    ),
    onKopf: key === "decke" || key === "balken" || key === "zuwachs" ? undefined : () => setASort((alt) => naechsteSortierung(alt, key, key === "name" ? "auf" : "ab")),
    aktiv: aSort.schluessel === key,
    render: () => null,
  });
  const attrZuwachsMax = (() => {
    let minus = 0;
    let plus = 0;
    for (const a of attributZeilen) {
      const start = saisonStart?.[a.attributeKey] ?? null;
      const g = start != null ? a.before - start : 0;
      const ende = g + (a.after - a.before);
      for (const w of [g, ende]) {
        minus = Math.max(minus, -w);
        plus = Math.max(plus, w);
      }
    }
    return { minus, plus };
  })();
  const profilMap = new Map(zeile.profil.map((p) => [p.attribute as string, p.anteil] as const));
  const spaltenA: Array<BcTableColumn<AttrZeile>> = [
    {
      ...kopfA("name", "Attribut", false),
      render: (a) => (
        <span className="te-attr" style={{ "--af": achsenFarbe(a.attributeKey) } as CSSProperties}>
          <i />
          {a.attribute}
          {profilMap.has(a.attributeKey) ? (
            <small className="bc-t"> {Math.round((profilMap.get(a.attributeKey) ?? 0) * 100)} %</small>
          ) : null}
        </span>
      ),
    },
    {
      ...kopfA("jetzt", "Jetzt"),
      render: (a) => (
        <WertKaestchen wert={a.before} skala="fest" className="te-gross" tip="Attribut auf der festen Skala 0 bis 100 (Absolut)" />
      ),
    },
    {
      ...kopfA("balken", "Stand", false),
      render: (a) => (
        <SaisonBalken
          start={saisonStart?.[a.attributeKey] ?? null}
          heute={a.before}
          ende={a.after}
          tipp={`${a.attribute}: ${saisonStart?.[a.attributeKey] != null ? `Saisonstart ${zahl(saisonStart[a.attributeKey] as number, 1)} → ` : ""}heute ${zahl(a.before, 1)} → Prognose ${zahl(a.after, 1)}`}
        />
      ),
    },
    {
      ...kopfA("zuwachs", "Zuwachs", false),
      render: (a) => {
        const start = saisonStart?.[a.attributeKey] ?? null;
        const gebucht = start != null ? a.before - start : null;
        return (
          <ZuwachsBalken
            gebucht={gebucht}
            prognose={a.after - a.before}
            maxMinus={attrZuwachsMax.minus}
            maxPlus={attrZuwachsMax.plus}
            tipp={`${a.attribute}: gebucht ${gebucht != null ? vz(gebucht, 2) : "noch nichts"}, Prognose bis Saisonende ${vz(a.after - a.before, 2)}`}
          />
        );
      },
    },
    ...(
      [
        ["training", "Training"],
        ["spiel", "Spiel"],
        ["alter", "Von allein"],
        ["gesamt", "Gesamt"],
      ] as const
    ).map(([k, text]): BcTableColumn<AttrZeile> => ({
      ...kopfA(k, text),
      render: (a) => {
        const t = zeile.toepfe.jeAttribut[a.attributeKey];
        const wert = t?.[k] ?? 0;
        return (
          <span
            className={`bc-t ${ton(wert)}${k === "gesamt" ? " te-gesamt-klein" : ""}`}
            title={t ? `Davon schon sicher: ${vz(t.sicher[k], 1)}` : undefined}
            data-testid={`training-attr-${k}`}
          >
            {Math.abs(wert) >= 0.05 ? vz(wert, 1) : "–"}
          </span>
        );
      },
    })),
    {
      ...kopfA("ende", "Ende"),
      render: (a) => (
        <span className="bc-t">
          <b>{zahl(a.after, 1)}</b> <small className={ton(a.delta)}>{vz(a.delta, 1)}</small>
        </span>
      ),
    },
    {
      ...kopfA("decke", "Decke"),
      render: (a) => <small className={`te-decke is-${a.ceilingState ?? "open"}`}>{a.headroomLabel ?? "—"}</small>,
    },
  ];

  // Prognose und Rang gegen die bis Saisonende weitergerechnete Welt (Server); ohne Antwort bleiben die anderen stehen.
  const zeilenD = mitWeltPrognose(prognose?.zeilen ?? [], welt.daten, playerId);
  const dWert = (d: WeltPrognoseZeile, s: string): number | string => {
    switch (s) {
      case "name":
        // „Disziplin“ sortiert nach der Standardreihenfolge (POW, SPE, MEN, SOC), nicht nach dem Alphabet.
        return DISZIPLINEN_GEORDNET.indexOf(d.disziplinId as never);
      case "heute":
        return d.heute;
      case "prognose":
        return d.prognose;
      case "rang":
        return d.kaderRangPrognose ?? 99;
      case "liga":
        return d.ligaRangEnde ?? 9999;
      default:
        return d.delta;
    }
  };
  const disz = sortiereZeilen(
    zeilenD,
    (d) => dWert(d, dSort.schluessel),
    dSort.richtung,
    (d) => zielLabel(d.disziplinId),
  );
  const kopfD = (key: string, text: string, breite: string, rechts = true): BcTableColumn<WeltPrognoseZeile> => ({
    key,
    breite,
    rechts,
    kopf: (
      <>
        {text}
        {dSort.schluessel === key ? (dSort.richtung === "ab" ? " ▾" : " ▴") : ""}
      </>
    ),
    onKopf: () => setDSort((alt) => naechsteSortierung(alt, key, key === "name" || key === "liga" || key === "rang" ? "auf" : "ab")),
    aktiv: dSort.schluessel === key,
    render: () => null,
  });
  // Skala der Eignungsbalken: bis zum größten Wert der Tabelle, auf 10 aufgerundet (mindestens 40), damit kleine Zuwächse sichtbar bleiben.
  const eignungMax = Math.max(40, Math.ceil(Math.max(0, ...zeilenD.flatMap((d) => [d.heute, d.prognose, d.start ?? 0])) / 10) * 10);
  const eignungZuwachsMax = (() => {
    let minus = 0;
    let plus = 0;
    for (const d of zeilenD) {
      const g = d.start != null ? d.heute - d.start : 0;
      for (const w of [g, g + (d.prognose - d.heute)]) {
        minus = Math.max(minus, -w);
        plus = Math.max(plus, w);
      }
    }
    return { minus, plus };
  })();
  const startEignungBekannt = zeilenD.some((d) => d.start != null);
  const spaltenD: Array<BcTableColumn<WeltPrognoseZeile>> = [
    {
      ...kopfD("name", "Disziplin", "minmax(0,1.6fr)", false),
      render: (d) => (
        <span>
          {zielLabel(d.disziplinId)}
          {d.istZiel ? <b className="te-art"> Ziel</b> : null}
        </span>
      ),
    },
    {
      ...kopfD("balken", "Stand", "minmax(0,1.25fr)", false),
      onKopf: undefined,
      render: (d) => (
        <SaisonBalken
          start={d.start}
          heute={d.heute}
          ende={d.prognose}
          max={eignungMax}
          tipp={`${zielLabel(d.disziplinId)}: ${d.start != null ? `Saisonstart ${zahl(d.start, 1)} → ` : ""}heute ${zahl(d.heute, 1)} → Prognose ${zahl(d.prognose, 1)}`}
        />
      ),
    },
    {
      ...kopfD("heute", "Heute", "minmax(0,0.8fr)"),
      render: (d) => <DisziplinKaestchen wert={d.heute} disziplinId={d.disziplinId} grenzen={ligaGrenzen} />,
    },
    {
      ...kopfD("prognose", "Prognose", "minmax(0,0.9fr)"),
      render: (d) => <DisziplinKaestchen wert={d.prognose} disziplinId={d.disziplinId} grenzen={ligaGrenzen} />,
    },
    {
      ...kopfD("zuwachs", "Zuwachs", "minmax(0,1.25fr)", false),
      onKopf: undefined,
      render: (d) => (
        <ZuwachsBalken
          gebucht={d.start != null ? d.heute - d.start : null}
          prognose={d.prognose - d.heute}
          maxMinus={eignungZuwachsMax.minus}
          maxPlus={eignungZuwachsMax.plus}
          tipp={`${zielLabel(d.disziplinId)}: gebucht ${d.start != null ? vz(d.heute - d.start, 2) : "noch nichts"}, Prognose bis Saisonende ${vz(d.prognose - d.heute, 2)}`}
        />
      ),
    },
    {
      ...kopfD("delta", "+/−", "minmax(0,0.9fr)"),
      render: (d) => <span className={`bc-t ${ton(d.delta)}`}>{vz(d.delta, 2)}</span>,
    },
    {
      ...kopfD("liga", "Liga", "minmax(0,1.35fr)"),
      render: (d) => (
        <span
          className="bc-t"
          data-testid="training-liga-rang-ende"
          data-bc-tip={
            d.ligaRangEnde != null
              ? `${zielLabel(d.disziplinId)}: heute Rang ${d.ligaRangHeute} von ${welt.daten?.ligaGroesse} in deiner Liga, am Saisonende voraussichtlich Rang ${d.ligaRangEnde}. Alle Spieler trainieren und spielen weiter.`
              : welt.laedt
                ? "Alle Spieler werden bis Saisonende weitergerechnet."
                : "Gerade nicht berechnet."
          }
        >
          {d.ligaRangEnde != null ? (
            <>
              {d.ligaRangHeute} → <b className={rangTon(d.ligaRangHeute, d.ligaRangEnde)}>~{d.ligaRangEnde}.</b>
            </>
          ) : welt.laedt ? (
            "…"
          ) : (
            "—"
          )}
        </span>
      ),
    },
    {
      ...kopfD("rang", "Kader", "minmax(0,0.8fr)"),
      render: (d) => (
        <span className="bc-t">
          {d.kaderRangPrognose ?? "—"}
          {d.kaderRangHeute != null && d.kaderRangPrognose != null && d.kaderRangHeute !== d.kaderRangPrognose ? (
            <small className="bc-plus"> ({d.kaderRangHeute})</small>
          ) : null}
        </span>
      ),
    },
  ];
  const maxVerlauf = Math.max(0.01, ...verlauf.map((v) => v.summe));
  const gesamtVerlauf = verlauf.reduce((s, v) => s + v.summe, 0);
  return (
    <div className="te-spieler" data-testid="training-spieler">
      <section className="te-tafel te-sp-links">
        <div className="te-sp-fig">
          <SpielerBildLink id={zeile.playerId}><PlayerPixelSprite playerId={zeile.playerId} size={200} dir="south" anim="walk" fallback={<Medaillon zeile={zeile} />} /></SpielerBildLink>
          <div className="te-sp-name">
            <h3><SpielerName zeile={zeile} onDetails={onDetails} /></h3>
            <p>
              <KlasseTag klasse={zeile.klasse} />
            </p>
          </div>
        </div>
        <div className="te-blick__plan">
          <span className="te-gk">Plan</span>
          {zeile.verletzt ? (
            <p className="te-hinweis is-warn">Nicht einsetzbar, Training ruht.</p>
          ) : zeile.ziel ? (
            <>
              <div className="te-blick__ziel">
                <b className="te-haus">{zeile.zielLabel}</b>
                <ArtMarke art={zeile.art} />
              </div>
              <AttributBalken eintraege={zeile.profil} />
            </>
          ) : (
            <p className="te-hinweis">Kein Ziel gesetzt.</p>
          )}
        </div>
        <div className="te-blick__plan te-quellen" data-testid="training-quellen">
          <span className="te-gk">
            {zeile.rechnung ? (
              <WachstumsHover rechnung={zeile.rechnung} trainingGrund={trainingGrund(zeile)}>
                Woher der Zuwachs kommt
              </WachstumsHover>
            ) : (
              "Woher der Zuwachs kommt"
            )}
          </span>
          <ZuwachsQuellenBlock
            quellen={zeile.quellen}
            gebucht={zeile.quellenGebucht}
            zusatz={<MoralImTraining gameState={gameState} playerId={zeile.playerId} teamId={teamId} />}
          />
        </div>
        <div className="te-blick__plan">
          <span className="te-gk">Entwicklung vor Verkauf</span>
          <div className="te-kv">
            <span title="Stärke: Mittel der zwölf Attribute, dieselbe Skala wie das Potenzial. Der OVR im Profil und im Kader ist dagegen auf die Liga bezogen.">Stärke heute → Potenzial</span>
            <b className="bc-t">
              {zahl(zeile.gesamt, 1)} → {zahl(zeile.potenzial, 1)}
            </b>
          </div>
          {zeile.row.economy.contractLength != null ? (
            <div className="te-kv">
              <span>Vertrag</span>
              <b className="bc-t">
                <VertragsEnde saison={zeile.row.economy.vertragBisSaison} />
              </b>
            </div>
          ) : null}
        </div>
        {onDetails ? (
          <button type="button" className="te-btn" onClick={() => onDetails(zeile.playerId, zeile.row.entryId)}>
            Spielerprofil öffnen
          </button>
        ) : null}
      </section>
      <section className="te-tafel te-sp-mitte">
        <header className="te-tafel__kopf">
          <h2>Zwölf Attribute</h2>
          <span>Ganze Saison: gebucht und Prognose · Gesamt = Training + Spiel + Alter</span>
          <SkalaSchild skala="absolut" />
        </header>
        <BcTable className="te-tbl" spalten={spaltenA} zeilen={attribute} zeilenKey={(a) => a.attributeKey} />
        <SaisonBalkenLegende mitStart={saisonStart != null} skala="Skala 0 bis 100" />
        <div className="te-verlauf">
          <span className="te-gk">Trainingsverlauf je Spieltag</span>
          {verlauf.length > 0 ? (
            <>
              <div className="te-verlauf__balken">
                {verlauf.map((v) => (
                  <span key={v.matchdayId} className="te-verlauf__tag" data-bc-tip={`Spieltag ${v.spieltag ?? "?"}: ${v.status === "verletzt" ? "verletzt, kein Training" : `${vz(v.summe, 2)} Attributpunkte · ${v.modus ?? ""}`}`}>
                    <b className={`bc-t ${v.status === "verletzt" ? "" : deltaKlasse(v.summe, 0.005)}`}>{v.status === "verletzt" ? "Reha" : vz(v.summe, 2)}</b>
                    <span className="te-verlauf__saeule">
                      <i
                        className={v.status === "verletzt" ? "is-reha" : v.summe > 0.005 ? "is-plus" : ""}
                        style={{
                          height: `${v.status === "verletzt" ? 12 : Math.max(8, (v.summe / maxVerlauf) * 100)}%`,
                        }}
                      />
                    </span>
                    <small>ST {v.spieltag ?? "?"}</small>
                  </span>
                ))}
              </div>
              <p className="te-hinweis">
                Gebucht bisher <b className={`bc-t ${deltaKlasse(gesamtVerlauf, 0.005)}`}>{vz(gesamtVerlauf, 2)}</b> Attributpunkte in {verlauf.filter((v) => v.status === "trainiert").length}{" "}
                Spieltagen.
              </p>
            </>
          ) : (
            <p className="te-hinweis">Noch kein gebuchter Spieltag in dieser Saison.</p>
          )}
        </div>
      </section>
      <section className="te-tafel te-sp-rechts">
        <header className="te-tafel__kopf">
          <h2>Wirkung in 20 Disziplinen</h2>
          <span>
            {!prognose
              ? "ohne vollen Attributbogen nicht berechenbar"
              : welt.daten
                ? "am Saisonende, alle Spieler weitergerechnet"
                : welt.laedt
                  ? "rechnet alle Spieler bis Saisonende …"
                  : "bis Saisonende, andere Spieler bleiben stehen"}
          </span>
          <SkalaSchild skala="liga" name="Eigene Liga" />
        </header>
        {prognose ? (
          <>
            <BcTable className="te-tbl" spalten={spaltenD} zeilen={disz} zeilenKey={(d) => d.disziplinId} />
            <SaisonBalkenLegende mitStart={startEignungBekannt} skala={`Skala 0 bis ${eignungMax}`} />
          </>
        ) : (
          <div className="te-leer">Für diesen Spieler liegt kein voller Attributbogen vor.</div>
        )}
      </section>
    </div>
  );
}

/* ================================================================ Seite */

/**
 * Tooltips der Seite (`data-bc-tip`) immer ganz sichtbar (Chris, 26.11.: der Hover der gelben Warn-Plaketten wurde von Tabelle und Nachbarzeile
 * abgeschnitten). Das Feld ist `position: fixed` (siehe `.te [data-bc-tip]::after` in training-modern.css) und wird beim Hover an den Rand des
 * Fensters geklemmt: nach links oder rechts je nach Lage des Ziels, nach oben, wenn unten kein Platz ist. Reine Anzeige, ohne Wirkung auf Daten.
 */
function useFesteTipps(wurzel: React.RefObject<HTMLElement | null>) {
  useEffect(() => {
    const el = wurzel.current;
    if (!el) return;
    const setze = (ziel: Element | null) => {
      const t = ziel?.closest?.("[data-bc-tip]") as HTMLElement | null | undefined;
      if (!t || !el.contains(t)) return;
      const r = t.getBoundingClientRect();
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const rechts = r.left + r.width / 2 > vw / 2;
      t.style.setProperty("--tip-links", rechts ? "auto" : `${Math.max(8, r.left)}px`);
      t.style.setProperty("--tip-rechts", rechts ? `${Math.max(8, vw - r.right)}px` : "auto");
      const platzUnten = vh - r.bottom;
      const oben = platzUnten < 150 && r.top > platzUnten;
      t.style.setProperty("--tip-oben", oben ? "auto" : `${Math.round(r.bottom + 7)}px`);
      t.style.setProperty("--tip-unten", oben ? `${Math.round(vh - r.top + 7)}px` : "auto");
    };
    const ein = (e: Event) => setze(e.target as Element | null);
    el.addEventListener("pointerover", ein);
    el.addEventListener("focusin", ein);
    return () => {
      el.removeEventListener("pointerover", ein);
      el.removeEventListener("focusin", ein);
    };
  }, [wurzel]);
}

/** Warum „von 15“ bei 16 Spielern: nicht jeder hat einen Wunsch. */
const wunschSatz = (mit: number, kader: number) => `${mit} deiner ${kader} Spieler ${mit === 1 ? "hat" : "haben"} einen Trainingswunsch.`;

export default function TrainingModern(props: TrainingModernProps) {
  const {
    gameState,
    selectedTeam,
    summary,
    playerRows,
    managementLocked = false,
    managementLockedReason = null,
    onSetTrainingMode,
    onSetTrainingsZiele,
    onSetFormwoche,
    onOpenPlayerDetails,
    onOpenFacilities,
    onZurKlassik,
  } = props;
  const [ansicht, setAnsicht] = useSeitenStand<Ansicht>("training:ansicht", "kader");
  const [gewaehlt, setGewaehlt] = useSeitenStand<string | null>("training:gewaehlt", null);
  const [diszFilter, setDiszFilter] = useSeitenStand<string | null>("training:diszFilter", null);
  const [entwurf, setEntwurf] = useState<Entwurf>({});
  // Stand vor „Alle auf Wunschstufe“, je Team (Mehrspieler: ein Teamwechsel nimmt ihn nicht mit).
  const [wunschVorher, setWunschVorher] = useState<{ teamId: string; stufen: Array<[string, PlayerTrainingMode]> } | null>(null);
  const [legendeOffen, setLegendeOffen] = useState(false);
  // Sprung-Karte (02.01.): ein Klick auf Belastung oder Verletzung holt genau diesen Spieler „Im Blick“. Einmalig.
  const sprung = useSprungZiel();
  useEffect(() => {
    if (sprung?.art !== "training" || !playerRows.some((row) => row.player.id === sprung.playerId)) return;
    setAnsicht("kader");
    setGewaehlt(sprung.playerId);
    merkeSprung(null);
  }, [sprung, playerRows, setAnsicht, setGewaehlt]);
  const wurzelRef = useRef<HTMLDivElement | null>(null);
  useFesteTipps(wurzelRef);
  const saveId = useFoundationStateOptional()?.activeSaveId ?? null;
  const saisonSpotlight = useSaisonRueckblick(gameState, saveId, selectedTeam.teamId);
  // Saison-Rückblick (`5hcq2p`): beim ersten Besuch vor dem ersten Spieltag der neuen Saison ist er die Startansicht, je Team einmal.
  const zeigeZuerst = saisonSpotlight && (gameState.season.currentMatchday ?? 1) <= 1 ? `oly-rueckblick-gesehen:${selectedTeam.teamId}:${gameState.season.id}` : null;
  useEffect(() => {
    if (!zeigeZuerst) return;
    try {
      if (window.localStorage.getItem(zeigeZuerst)) return;
      window.localStorage.setItem(zeigeZuerst, "1");
    } catch {
      return;
    }
    setAnsicht("rueckblick");
  }, [zeigeZuerst, setAnsicht]);

  const matchdayId = gameState.matchdayState?.matchdayId ?? null;
  const ausfall = useMemo(
    () => (matchdayId ? bestimmeAusfallSpielerFuerSpieltag(gameState, matchdayId) : new Set<string>()),
    [gameState, matchdayId],
  );
  const kontext = useMemo(() => baueTrainingsZielKontext(gameState, matchdayId, ausfall), [gameState, matchdayId, ausfall]);
  const legende = useMemo(() => baueLegende({ haerte: trainingsHaerteAktivFuer(gameState) }), [gameState]);
  const zeilen = useMemo(
    () => baueTrainingZeilen({ gameState, rows: playerRows, kontext, ausfall }),
    [gameState, playerRows, kontext, ausfall],
  );
  const kenn = useMemo(() => baueKaderKennzahlen(zeilen), [zeilen]);
  // Dieselbe Zahl wie die Spalte „Gesamt“ unten (bisher gebucht plus Prognose), aufsummiert.
  const nettoSaisonSumme = useMemo(() => zeilen.reduce((summe, z) => summe + nettoSaison(z), 0), [zeilen]);
  // Team-Stimmung (07.12.): dieselbe Funktion, die der Moral-Dienst bucht.
  const stimmung = useMemo(() => teamStimmungAusWuenschen(gameState, selectedTeam.teamId), [gameState, selectedTeam.teamId]);
  const aktiv = zeilen.find((z) => z.playerId === gewaehlt) ?? zeilen[0] ?? null;
  const aktivIndex = aktiv ? zeilen.findIndex((z) => z.playerId === aktiv.playerId) : 0;
  const aktivId = aktiv?.playerId ?? null;
  const wirkungRoh = useMemo(
    () => (aktivId && ansicht === "kader" ? prognostiziereDisziplinTraining({ gameState, playerId: aktivId }) : null),
    [gameState, aktivId, ansicht],
  );
  // Rang am Saisonende: der Server rechnet alle Spieler weiter, hier kommt nur das Ergebnis für dieses Team an.
  // Nur für Teams, die ein Mensch führt: für alle anderen lehnt der Server ab, sonst fragte die Seite vergeblich immer wieder.
  const menschlich = getTeamControlSettings(gameState, selectedTeam.teamId)?.controlMode === "manual";
  const welt = useRangSaisonende(gameState, saveId, selectedTeam.teamId, menschlich && ansicht !== "plan");
  const wirkung = useMemo(
    () => (wirkungRoh ? { ...wirkungRoh, zeilen: mitWeltPrognose(wirkungRoh.zeilen, welt.daten, aktivId) } : null),
    [wirkungRoh, welt.daten, aktivId],
  );
  const radarKarten = useMemo(
    () =>
      aktiv
        ? baueDisziplinKarten({
            gameState,
            teamId: selectedTeam.teamId,
            playerId: aktiv.playerId,
            kontext,
          })
        : [],
    [gameState, selectedTeam.teamId, aktiv, kontext],
  );

  const gesperrt = managementLocked;
  // Formwoche (Teil „form“ der Regel `menschenRegel`): Auswahl bis „Plan übernehmen“; ohne Regel `null`.
  const formwoche = useFormwochePlan(gameState, selectedTeam.teamId, gesperrt || !onSetFormwoche);

  const uebernehmen = () => {
    const ziele: Array<{
      playerId: string;
      ziel: { disziplinId: string; weg: number } | null;
    }> = [];
    for (const [playerId, e] of Object.entries(entwurf)) {
      if (e.ziel) ziele.push({ playerId, ziel: e.ziel });
      if (e.modus) onSetTrainingMode(playerId, e.modus);
    }
    if (ziele.length > 0) onSetTrainingsZiele?.(ziele);
    // Ersetzt die ganze Auswahl des Teams; der Entwurf bleibt stehen, bis der gespeicherte Stand ihm gleicht.
    if (formwoche.auswahlZumSpeichern) onSetFormwoche?.(selectedTeam.teamId, formwoche.auswahlZumSpeichern);
    setEntwurf({});
  };
  const wahlSpieler = (id: string) => setGewaehlt(id);
  const details = onOpenPlayerDetails
    ? (id: string, entryId: string) => onOpenPlayerDetails({ playerId: id, activePlayerId: entryId })
    : undefined;

  const reiter: Array<[Ansicht, string]> = [
    ["kader", "Übersicht"],
    ["plan", "Planung"],
    ["spieler", "Spieler"],
    ...(saisonSpotlight ? ([["rueckblick", "Rückblick"]] as Array<[Ansicht, string]>) : []),
  ];
  return (
    <VerletzungsQuoteKontext.Provider value={verletzungsQuoteWirksam(gameState, matchdayId)}>
    <LegendeCtx.Provider
      value={{
        offen: legendeOffen,
        umschalten: () => setLegendeOffen((o) => !o),
      }}
    >
      <div className="bc te" data-testid="training-modern" ref={wurzelRef}>
        {/* Zweite Kopfzeile wie auf allen Teamseiten (Chris 21.12.): höchstens 5 Kennzahlen, rechts die Reiter der Seite. */}
        <FoundationSeitenKennzahlen
          testId="training-kennzahlen"
          kacheln={[
            {
              id: "netto",
              label: "Attribute im Kader",
              gross: <span className={ton(nettoSaisonSumme)}>{vz(nettoSaisonSumme, 1)}</span>,
              klein: "Punkte, Alter abgezogen",
              titel: "Training plus Spiel plus Alter im ganzen Kader, ganze Saison (bisher gebucht plus Prognose)",
              tipp: "Training + Spiel + Alter im ganzen Kader: die Summe der Spalte „Gesamt“.",
              testId: "training-kennzahl-netto",
            },
            { id: "belastung", label: "Belastung Ø", gross: kenn.belastungMittel, klein: "von 100", titel: "Mittlere Belastung im Kader.", testId: "training-kennzahl-belastung" },
            {
              id: "ueberlastet",
              label: "Überlastet",
              gross: kenn.ueberlastet,
              klein: "über 50",
              titel: "Spieler mit Belastung über 50.",
              warnt: kenn.ueberlastet > 0,
              testId: "training-kennzahl-ueberlastet",
            },
            {
              id: "wuensche",
              label: "Wünsche offen",
              gross: kenn.wuenscheOffen,
              klein: `von ${kenn.wuenscheGesamt}`,
              titel: "Offene Trainingswünsche.",
              tipp: wunschSatz(kenn.wuenscheGesamt, zeilen.length),
              warnt: kenn.wuenscheOffen > 0,
              testId: "training-kennzahl-wuensche",
            },
            stimmung.aktiv
              ? {
                  id: "stimmung",
                  label: "Team-Stimmung",
                  gross: <span className={ton(stimmung.moral)}>{vz(stimmung.moral, 0)}</span>,
                  klein: `${stimmung.erfuellt} von ${stimmung.mitWunsch} erfüllt`,
                  titel: `${stimmung.erfuellt} von ${stimmung.mitWunsch} Wünschen erfüllt`,
                  tipp: `${stimmung.erfuellt} von ${stimmung.mitWunsch} Wünschen erfüllt: ${vz(stimmung.moral, 0)} Moral für alle · ab 50 % +1, ab 75 % +2. ${wunschSatz(stimmung.mitWunsch, zeilen.length)}`,
                  warnt: stimmung.moral <= 0,
                  testId: "training-kennzahl-stimmung",
                }
              : { id: "verletzt", label: "Verletzt", gross: kenn.verletzt, klein: "in Reha", titel: "Verletzte Spieler: ihr Training ruht.", testId: "training-kennzahl-verletzt" },
          ]}
        />
        <nav className="te-umschalter" data-testid="training-kopf" role="tablist" aria-label="Ansicht">
          {reiter.map(([id, label]) => (
            <button key={id} type="button" role="tab" aria-selected={ansicht === id} className={ansicht === id ? "is-an" : ""} onClick={() => setAnsicht(id)}>
              {label}
            </button>
          ))}
          {onOpenFacilities ? (
            <button type="button" className="te-umschalter__neben" onClick={onOpenFacilities} data-bc-tip="Gebäude öffnen">
              Gebäude ›
            </button>
          ) : null}
        </nav>
        {managementLockedReason ? <p className="te-sperre">{managementLockedReason}</p> : null}
        {legendeOffen ? (
          <aside className="te-legende" data-testid="training-legende" aria-label="So rechnet die Entwicklung">
            <header>
              <h2>So rechnet die Entwicklung</h2>
              <button type="button" className="te-link" onClick={() => setLegendeOffen(false)}>
                Schließen ✕
              </button>
            </header>
            <dl>
              {legende.map((e) => (
                <div key={e.id}>
                  <dt>{e.titel}</dt>
                  <dd>{e.text}</dd>
                </div>
              ))}
            </dl>
          </aside>
        ) : null}
        <div className="te-work">
          {ansicht === "kader" ? (
            <div className="te-kader-raster">
              <div className="te-kader-links">
                <Halle
                  zeilen={zeilen}
                  gewaehlt={aktiv?.playerId ?? null}
                  onWahl={wahlSpieler}
                  trainingsZentrumPct={summary.trainingXpModifierPct}
                  ueberlastet={kenn.ueberlastet}
                />
                <KaderTabelle
                  klassenListe={props.klassenListe}
                  wunschRueckgaengig={{
                    stufen: wunschVorher?.teamId === selectedTeam.teamId ? wunschVorher.stufen : [],
                    merke: (stufen) => setWunschVorher({ teamId: selectedTeam.teamId, stufen }),
                  }}
                  zeilen={zeilen}
                  gewaehlt={aktiv?.playerId ?? null}
                  onWahl={wahlSpieler}
                  onPlan={(id) => {
                    setGewaehlt(id);
                    setAnsicht("plan");
                  }}
                  onModus={onSetTrainingMode}
                  gesperrt={gesperrt}
                  diszFilter={diszFilter}
                  onDetails={details}
                />
                <Radar karten={radarKarten} zeilen={zeilen} filter={diszFilter} onFilter={setDiszFilter} />
              </div>
              <ImBlick
                wirkung={wirkung}
                zeile={aktiv}
                index={aktivIndex}
                anzahl={zeilen.length}
                onModus={onSetTrainingMode}
                gesperrt={gesperrt}
                onDetails={details}
                onPlan={() => setAnsicht("plan")}
              />
            </div>
          ) : null}
          {ansicht === "rueckblick" && saisonSpotlight ? (
            <SaisonRueckblick
              model={saisonSpotlight}
              bilder={new Map(zeilen.map((z) => [z.playerId, { portrait: z.portrait, entryId: z.row.entryId }]))}
              onDetails={details}
            />
          ) : null}
          {ansicht === "spieler" ? <SpielerAnsicht zeile={aktiv} gameState={gameState} teamId={selectedTeam.teamId} onDetails={details} welt={welt} /> : null}
          {ansicht === "plan" ? (
            <PlanR2
              zeilen={zeilen}
              gewaehlt={aktiv?.playerId ?? null}
              onWahl={wahlSpieler}
              gameState={gameState}
              teamId={selectedTeam.teamId}
              entwurf={entwurf}
              setEntwurf={setEntwurf}
              onUebernehmen={uebernehmen}
              gesperrt={gesperrt || !onSetTrainingsZiele}
              formwoche={formwoche.plan}
              onDetails={details}
            />
          ) : null}
        </div>
        {onZurKlassik ? (
          <footer className="te-fuss">
            <button type="button" className="te-link" onClick={onZurKlassik}>
              Zur alten Ansicht
            </button>
            {ansicht === "rueckblick" ? null : <span>Zuwächse in Attributpunkten sind Prognosen, gebucht wird je Spieltag</span>}
          </footer>
        ) : null}
      </div>
    </LegendeCtx.Provider>
    </VerletzungsQuoteKontext.Provider>
  );
}

export { STATIONEN };
