"use client";

import { SpielerHintergrund } from "@/app/foundation/shared/SpielerHintergrund";
import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { createPortal } from "react-dom";

import type { TischAnsichtDaten } from "@/lib/contracts/spieler-tisch-ansicht";
import type { TischWunschZeile } from "@/lib/contracts/spieler-wuensche-ansicht";
import { SPIELER_TISCH } from "@/lib/contracts/spieler-tisch-kern";
import { inGeschlecht, tischGeld } from "@/lib/contracts/spieler-tisch-texte";
import type { VertragsPunkteWahl } from "@/lib/contracts/vertrags-punkte";
import type { Werbeklausel } from "@/lib/marketing/marketing-modell";
import type { FoundationRoomContext } from "@/lib/room/foundation-room-context-client";
import { formatNegotiationSignalLabel } from "@/lib/foundation/tabs/foundation-format-render-helpers";
import { rollenNameFuer } from "@/lib/market/kaderrolle";
import { ausstiegBetragAus } from "@/lib/market/klauseln";
import { verteileJahresgehalt } from "@/lib/market/contract-shape-weights";
import { postJson, schreibKontext } from "@/app/foundation/transfermarkt-modern/tm-daten";
import { useEscSchliesst } from "@/app/foundation/shared/klickregel";

import OptimizedMediaImage from "@/app/foundation/OptimizedMediaImage";
import { PraemienWahlFeld } from "@/app/foundation/praemie/PraemienWahlFeld";

import "./spieler-tisch.css";
import { SpielerLink, TeamLink } from "@/components/foundation/broadcast";
import { useZuBeiTeamseite } from "@/app/foundation/verhandlung/use-zu-bei-teamseite";

type Form = "balanced" | "front_loaded" | "back_loaded";
type Paket = { laufzeit: number; wahl: VertragsPunkteWahl | null; werbeklausel: Werbeklausel; form: Form };
type Vertrag = { gehalt: number; laufzeit: number; jahresplan: number[] };

type Antwort = {
  success?: boolean;
  error?: string;
  sperren?: string[];
  antwort?: string;
  satz?: string;
  vertrag?: Vertrag | null;
  ansicht?: TischAnsichtDaten | null;
};

const FORMEN: Array<{ wert: Form; name: string }> = [
  { wert: "front_loaded", name: "Am Anfang mehr" },
  { wert: "balanced", name: "Jede Saison gleich" },
  { wert: "back_loaded", name: "Am Ende mehr" },
];
const WERBUNG: Record<number, string> = { [-1]: "Er behält mehr", 0: "Wie üblich", 1: "Der Klub bekommt mehr" };

const FEHLER: Record<string, string> = {
  regel_aus: "Für diesen Spielstand gibt es den Tisch nicht.",
  nicht_im_kader: "Er steht nicht mehr in deinem Kader.",
  phase_gesperrt: "Gerade ist nicht die Zeit für Vertragsgespräche. Es geht zwischen den Spieltagen und am Saisonende.",
  schon_einig: "Ihr seid euch schon einig.",
  gespraech_beendet: "Das Gespräch ist für diesen Abschnitt vorbei.",
  geduld_verbraucht: "Er will erst im Sommer wieder reden.",
  stand_veraltet: "Am Tisch hat sich etwas geändert. Schau dir den neuen Stand an und biete noch einmal.",
  nicht_moeglich: "So geht es gerade nicht.",
  gespraech_vorbei: "Das Gespräch ist schon beantwortet.",
  gehalt_geaendert: "Sein Gehalt hat sich inzwischen geändert.",
  kein_geld: "Dafür gibt es gerade kein Geld frei.",
};
const fehlerText = (code: string | undefined) => (code ? (FEHLER[code] ?? formatNegotiationSignalLabel(code)) : "Das hat gerade nicht geklappt.");

/** Was der Knopf am verlangten Gehalt aendert, gegenueber dem gerade gewaehlten Paket (netto, mit Wunschnachlass). */
function aenderung(dort: number | null | undefined, jetzt: number | null, nullGrund: string): ReactNode {
  if (dort == null || !jetzt) return <small className="stt-proz">{"\u00a0"}</small>;
  const prozent = Math.round((dort / jetzt - 1) * 100);
  return (
    <small className={`stt-proz${prozent < 0 ? " ab" : prozent > 0 ? " auf" : ""}`} title={prozent === 0 ? nullGrund : undefined}>
      {prozent < 0 ? `−${-prozent} %` : prozent > 0 ? `+${prozent} %` : "±0 %"}
    </small>
  );
}
const SPERRE_KURZ: Record<string, string> = {
  in_season_renewal_min_length_2: "Geht nicht: Die laufende Saison zählt mit, es müssen mindestens 2 Saisons sein.",
  early_renewal_must_extend: "Geht nicht: Er hat noch länger Vertrag, der neue muss darüber hinausgehen.",
};
const sperrText = (code: string) => SPERRE_KURZ[code] ?? formatNegotiationSignalLabel(code);
const saisons = (n: number) => `${n} ${n === 1 ? "Saison" : "Saisons"}`;
const runde2 = (x: number) => Math.round(x * 100) / 100;

export type SpielerTischProps = {
  saveId: string;
  teamId: string;
  teamName: string;
  playerId: string;
  name: string;
  klasse: string;
  rasse: string;
  bildUrl: string | null;
  logoUrl: string | null;
  controlMode: string | null;
  roomContext: FoundationRoomContext | null | undefined;
  onSchliessen: () => void;
  onAbgeschlossen: (vertrag: { laufzeit: number | null; gehalt: number | null }) => Promise<void> | void;
  /** Nur das Gehalt aus dem Gespraech (S91): die Kennung des Briefs. Laufzeit und Klauseln bleiben, wie sie sind. */
  gespraech?: string;
  /** „Gehen lassen“ (nur am Vertragsende): derselbe Weg wie im bisherigen Fenster. */
  onGehenLassen: () => Promise<boolean>;
  /** LIGA-KLAUSEL: der eine Satz mit beiden Gehaeltern zum gerade gebotenen Gehalt. */
  klauselSatz?: (gehalt: number) => string | null;
};

export default function SpielerTisch(props: SpielerTischProps) {
  const [ansicht, setAnsicht] = useState<TischAnsichtDaten | null>(null);
  const [paket, setPaket] = useState<Paket | null>(null);
  const [gehalt, setGehalt] = useState<number | null>(null);
  const [satz, setSatz] = useState<string | null>(null);
  const [vertrag, setVertrag] = useState<Vertrag | null>(null);
  /** Die Zahl, auf die man sich geeinigt hat: letzter Punkt im Verlauf. */
  const [einigBei, setEinigBei] = useState<number | null>(null);
  /** Seine erste Forderung in diesem Fenster, solange noch nichts geboten wurde (linkes Ende der Skala bleibt „heute“). */
  const [erstWunsch, setErstWunsch] = useState<number | null>(null);
  const [fehler, setFehler] = useState<string | null>(null);
  const [laeuft, setLaeuft] = useState(false);
  const [gehenFrage, setGehenFrage] = useState(false);
  const sperre = useRef(false);
  const lesenNr = useRef(0);

  const { saveId, teamId, playerId, controlMode, roomContext, gespraech } = props;
  const nurGehalt = Boolean(gespraech);
  const sende = useCallback(
    (body: Record<string, unknown>) =>
      postJson<Antwort>("/api/contracts/spieler-tisch", schreibKontext({ saveId, teamId, playerId, gespraech, ...body }, { teamId, controlMode, roomContext })),
    [saveId, teamId, playerId, controlMode, roomContext, gespraech],
  );

  const uebernimm = useCallback((a: TischAnsichtDaten) => {
    setAnsicht(a);
    setPaket(a.paket);
    if (!a.verlauf.length) setErstWunsch(a.verlangt);
    setGehalt((alt) => alt ?? a.verlangt ?? a.heute);
  }, []);

  const lies = useCallback(
    async (wunsch: Partial<Paket>) => {
      const nr = ++lesenNr.current;
      const { daten } = await sende({ aktion: "lesen", ...wunsch });
      if (nr !== lesenNr.current) return;
      if (daten.ansicht) uebernimm(daten.ansicht);
      else setFehler(fehlerText(daten.error));
    },
    [sende, uebernimm],
  );

  useEffect(() => {
    void lies({}).catch(() => setFehler("Keine Verbindung zum Server."));
    // Nur beim Oeffnen; danach liest jede Aenderung am Paket selbst.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [saveId, teamId, playerId]);

  const zu = () => {
    if (vertrag) void props.onAbgeschlossen({ gehalt: vertrag.gehalt, laufzeit: vertrag.laufzeit });
    else props.onSchliessen();
  };
  useEscSchliesst(true, zu);
  useZuBeiTeamseite(zu);

  const aendere = (teil: Partial<Paket>) => {
    if (!paket) return;
    const neu = { ...paket, ...teil };
    setPaket(neu);
    setFehler(null);
    // Jede Aenderung liest neu: auch die Prozente an den Knoepfen gehoeren zum gewaehlten Paket.
    void lies(neu);
  };
  const aendereWahl = (teil: Partial<VertragsPunkteWahl>) => {
    if (paket?.wahl) aendere({ wahl: { ...paket.wahl, ...teil } });
  };

  const zeile = paket ? ansicht?.laufzeiten.find((l) => l.laufzeit === paket.laufzeit) : undefined;
  const verlangt = zeile?.forderung ?? ansicht?.verlangt ?? null;
  const gesperrt = zeile?.gesperrt ?? [];
  // Lag das Angebot auf seiner Forderung, geht es mit ihr mit (sonst boete der Hauptknopf mehr, als er verlangt).
  const zuletztVerlangt = useRef<number | null>(null);
  useEffect(() => {
    const vorher = zuletztVerlangt.current;
    zuletztVerlangt.current = verlangt;
    if (vorher != null && verlangt != null && vorher !== verlangt) setGehalt((g) => (g != null && Math.abs(g - vorher) < 0.005 ? verlangt : g));
  }, [verlangt]);

  const biete = async (betrag: number | null) => {
    if (!paket || !ansicht || sperre.current) return;
    sperre.current = true;
    setLaeuft(true);
    setFehler(null);
    try {
      lesenNr.current += 1;
      const { daten } = await sende({ aktion: "bieten", marke: ansicht.marke, gehalt: betrag, ...paket });
      if (daten.ansicht) uebernimm(daten.ansicht);
      if (!daten.success) {
        setFehler(daten.sperren?.length ? daten.sperren.map(formatNegotiationSignalLabel).join(" ") : fehlerText(daten.error));
      } else {
        setSatz(daten.satz ?? null);
        if (daten.vertrag) {
          setVertrag(daten.vertrag);
          setEinigBei(betrag ?? verlangt);
        }
      }
    } catch {
      setFehler("Keine Verbindung zum Server.");
    } finally {
      sperre.current = false;
      setLaeuft(false);
    }
  };

  const offen = Boolean(ansicht?.offen) && !vertrag;
  const hoechstes = ansicht?.hoechstesGebot ?? null;
  const gebot = gehalt ?? verlangt ?? 0;
  const faktor = ansicht?.gehaltFaktor ?? 1;
  const max = nurGehalt ? runde2(Math.max(verlangt ?? 0, gehalt ?? 0, 0.2)) : runde2(Math.max((verlangt ?? 0) * 1.5, (ansicht?.heute ?? 0) * 1.5, (hoechstes ?? 0) * 1.1, 2));
  const setzeGehalt = (x: number) => setGehalt(runde2(Math.min(max, Math.max(0.1, x))));
  const gesenkt = hoechstes != null && gebot < hoechstes - 0.005;
  const weitDrunter = verlangt != null && gebot < verlangt - 0.005;
  /** Liegt das Angebot genau auf der Forderung, tun beide Knoepfe dasselbe: dann nur „Einschlagen“. */
  const genau = verlangt != null && Math.abs(gebot - verlangt) < 0.005;
  const rolle = ansicht?.vertragsPunkte?.rolle ?? null;
  const ausstieg = ansicht?.vertragsPunkte?.ausstieg ?? null;
  const praemie = ansicht?.vertragsPunkte?.praemie ?? null;
  const gewaehlteRolle = rolle?.optionen.find((o) => o.key === paket?.wahl?.rolle)?.name ?? null;
  const rolleName = gewaehlteRolle ? rollenNameFuer(gewaehlteRolle, ansicht?.geschlecht) : null;

  const ge = ansicht?.geschlecht ?? "m";
  const t = (satz: string) => inGeschlecht(satz, ge);
  const rede = vertrag ? satz : (satz ?? (ansicht?.offen ? ansicht.eroeffnung : ansicht?.schlussSatz));

  /** Prozente nur zeigen, wenn der Server schon mit demselben Rest gerechnet hat (ausser dem Feld, das der Knopf selbst aendert). */
  const passtOhne = (feld: "laufzeit" | "rolle" | "form") => {
    if (!paket || !ansicht) return false;
    const rest = (p: Paket) => JSON.stringify(feld === "rolle" ? { ...p, wahl: p.wahl ? { ...p.wahl, rolle: null } : null } : { ...p, [feld]: null });
    return rest(ansicht.paket) === rest(paket);
  };
  /** Warum eine Wahl nichts am Gehalt aendert (Hover am „±0 %“). */
  const nullGrund = ansicht?.wuensche?.untergrenze
    ? inGeschlecht("Er ist schon an seiner Untergrenze, tiefer geht er nicht.", ansicht.geschlecht)
    : inGeschlecht("Das ändert nichts an dem, was er verlangt.", ansicht?.geschlecht ?? "m");
  const dortBei = (feld: "rolle" | "form", key: string) => {
    if (!passtOhne(feld) || !ansicht) return null;
    const alle = ansicht.alternativen[feld];
    const jetzt = alle[feld === "rolle" ? (ansicht.paket.wahl?.rolle ?? "keine") : ansicht.paket.form];
    const gewaehlt = key === (feld === "rolle" ? (paket?.wahl?.rolle ?? "keine") : paket?.form);
    return aenderung(gewaehlt ? null : alle[key], jetzt ?? null, nullGrund);
  };

  const wunschPunkt = <i className="stt-wunsch" title={t("Sein Wunsch")}>★</i>;
  const knopfReihe = (titel: string, unter: ReactNode, kinder: ReactNode) => (
    <div className="stt-zeile">
      <div className="stt-zeilenkopf">
        <b>{titel}</b>
        {unter ? <small>{unter}</small> : null}
      </div>
      <div className="stt-knoepfe">{kinder}</div>
    </div>
  );
  const wahlKnopf = (key: string | number, an: boolean, inhalt: ReactNode, klick: () => void, aus = false, titel?: string) => (
    <button key={key} type="button" className={`stt-wahl${an ? " an" : ""}`} aria-pressed={an} disabled={!offen || laeuft || aus} title={titel} onClick={klick}>
      {inhalt}
    </button>
  );

  const wuensche = ansicht?.wuensche ?? null;
  /** Laufzeit- und Verteilungswuensche stehen als Stern am Knopf, nicht als eigene Zeile. */
  const wunschZeilen = wuensche?.liste.filter((w) => !["lang", "kurz", "geld_vorne", "gleich"].includes(w.key)) ?? [];
  const sternLaufzeit = (l: number) =>
    wuensche?.liste.some((w) => (w.key === "lang" || w.key === "kurz") && l === (w.saisons ?? (w.key === "lang" ? 3 : 2))) ? wunschPunkt : null;
  const sternForm = (f: Form) => (gewuenscht(f === "front_loaded" ? "geld_vorne" : f === "balanced" ? "gleich" : "-") ? wunschPunkt : null);
  const gewuenscht = (key: string) => Boolean(wuensche?.liste.some((w) => w.key === key));
  /** Die Rechnung gehoert zum gelesenen Paket; waehrend einer neuen Abfrage nicht zeigen, was nicht passt. */
  const rechnungPasst = Boolean(wuensche && paket && ansicht?.paket.laufzeit === paket.laufzeit);
  /** Was das Gespraech selbst noch an seiner Zahl aendert (genannte Zahl, Gehaltsboden). */
  const imGespraech = wuensche && verlangt != null ? runde2(verlangt - wuensche.ergebnis) : 0;

  const rollenWahl = () =>
    rolle ? (
      <>
        {rolle.offen
          ? wahlKnopf("keine", paket?.wahl?.rolle == null, <>keine Zusage{dortBei("rolle", "keine")}</>, () => aendereWahl({ rolle: null }))
          : null}
        {rolle.optionen.map((o) =>
          wahlKnopf(
            o.key,
            paket?.wahl?.rolle === o.key,
            <>
              {rollenNameFuer(o.name, ge)}
              {o.key === rolle.erwartet && !rolle.offen && !gewuenscht("rolle") ? wunschPunkt : null}
              {dortBei("rolle", o.key)}
            </>,
            () => aendereWahl({ rolle: o.key }),
            false,
            o.satz,
          ),
        )}
      </>
    ) : null;
  // FREI WAEHLBAR (Chris 2.1.): dieselben Stufen wie beim Server (Zehntel-Vielfache zwischen min und max), per Regler wie beim Gehalt.
  const ausstiegWahl = () => {
    if (!ausstieg) return null;
    const gewaehlt = paket?.wahl?.ausstiegVielfaches ?? null;
    const stand = gewaehlt ?? ausstieg.wunsch;
    const setze = (v: number) => aendereWahl({ ausstiegVielfaches: Math.round(Math.min(ausstieg.max, Math.max(ausstieg.min, v)) * 10) / 10 });
    const aus = !offen || laeuft;
    return (
      <>
        {wahlKnopf("ohne", gewaehlt == null, "keine", () => aendereWahl({ ausstiegVielfaches: null }))}
        <div className={`stt-regler stt-klausel${gewaehlt == null ? " aus" : ""}`}>
          <button type="button" aria-label="Klausel niedriger" disabled={aus} onClick={() => setze(stand - ausstieg.schritt)}>
            −
          </button>
          <input type="range" min={ausstieg.min} max={ausstieg.max} step={ausstieg.schritt} value={stand} disabled={aus} aria-label="Summe der Ausstiegsklausel" data-testid="spieler-tisch-ausstieg" onChange={(e) => setze(Number(e.target.value))} />
          <button type="button" aria-label="Klausel höher" disabled={aus} onClick={() => setze(stand + ausstieg.schritt)}>
            +
          </button>
          <output data-testid="spieler-tisch-ausstieg-betrag">
            {gewaehlt == null ? "keine" : <>für {tischGeld(ausstiegBetragAus(ausstieg.basis, gewaehlt))}</>}
            {ausstieg.gefordert && gewaehlt === ausstieg.wunsch && !gewuenscht("ausstieg") ? wunschPunkt : null}
          </output>
        </div>
      </>
    );
  };
  /** Was in jeder Saison gezahlt wird: dieselbe Verteilung wie bei der Unterschrift, auf das Gehalt, das im Vertrag steht. */
  const gehaltsPlan = () => {
    if (!paket || gebot <= 0) return null;
    const plan = verteileJahresgehalt(runde2(gebot * faktor), paket.laufzeit, paket.laufzeit < 2 ? "balanced" : paket.form);
    return (
      <div className="stt-plan" data-testid="spieler-tisch-plan">
        {plan.map((betrag, i) => (
          <span key={i}>
            <small>{i + 1}. Saison</small>
            <b>{tischGeld(betrag)}</b>
          </span>
        ))}
        <span className="summe">
          <small>Summe</small>
          <b>{tischGeld(runde2(plan.reduce((s, x) => s + x, 0)))}</b>
        </span>
      </div>
    );
  };
  const praemieWahl = () =>
    praemie?.neu && paket?.wahl ? (
      <PraemienWahlFeld
        praemie={praemie}
        wahl={paket.wahl}
        laufzeit={paket.laufzeit}
        gehalt={gebot}
        gesperrt={!offen || laeuft}
        wunsch={praemie.gefordert && !gewuenscht("praemie") ? wunschPunkt : null}
        anUntergrenze={Boolean(wuensche?.untergrenze)}
        onAendern={aendereWahl}
      />
    ) : praemie ? (
      <>
        {wahlKnopf("ohne", !paket?.wahl?.einsatzPraemie, "keine", () => aendereWahl({ einsatzPraemie: false }))}
        {wahlKnopf(
          "mit",
          Boolean(paket?.wahl?.einsatzPraemie),
          <>
            mit Prämie
            {praemie.gefordert && !gewuenscht("praemie") ? wunschPunkt : null}
          </>,
          () => aendereWahl({ einsatzPraemie: true }),
        )}
      </>
    ) : null;
  /** Die Knoepfe in der Wunschzeile: was eine eigene Auswahl hat, steht nur hier und nicht noch einmal darunter. */
  const wunschKnoepfe = (w: TischWunschZeile) => {
    if (!paket) return null;
    switch (w.key) {
      case "rolle":
        return rollenWahl();
      case "ausstieg":
        return ausstiegWahl();
      case "praemie":
        return praemieWahl();
      case "titel":
        return <span className="stt-stand">{w.erfuellt ? "Ihr spielt vorne mit" : "Gerade seid ihr nicht vorne dabei"}</span>;
    }
  };

  // Die Skala „Wo ihr steht“: letztes gelegtes Gebot, seine Forderung jetzt und was frueher auf dem Tisch lag (jede Zahl nur einmal).
  const du = vertrag ? null : (ansicht?.verlauf.at(-1)?.gehalt ?? null);
  const sie = vertrag ? null : verlangt;
  const erster = ansicht?.ersterWunsch ?? erstWunsch ?? (ansicht?.verlauf.length ? Math.max(...ansicht.verlauf.map((r) => r.verlangt)) : verlangt);
  const frueher = ansicht ? [...ansicht.verlauf.map((r) => ({ wer: "du" as const, wert: r.gehalt })), ...ansicht.verlauf.map((r) => ({ wer: "er" as const, wert: r.verlangt }))] : [];

  if (typeof document === "undefined") return null;
  return createPortal(
    <div className="stt-tisch" role="dialog" aria-modal="true" aria-label={`Vertragsgespräch mit ${props.name}`} data-testid="spieler-tisch">
      <header className="stt-kopf">
        {props.logoUrl ? <TeamLink id={props.teamId} als="span" className="durch-link"><OptimizedMediaImage src={props.logoUrl} alt="" className="stt-logo" loading="eager" fallback={<></>} /></TeamLink> : null}
        <div>
          <small>{nurGehalt ? "Gehaltsgespräch" : ansicht && ansicht.restSaisons > 1 ? "Vorzeitig verlängern" : "Verlängerung, letztes Vertragsjahr"}</small>
          <h2><SpielerLink id={props.playerId} als="span">{props.name}</SpielerLink></h2>
        </div>
        <div className="stt-zurueck">
          <button type="button" onClick={zu} data-testid="spieler-tisch-zu">
            {vertrag ? "Fertig" : "Zurück"}
          </button>
          {offen ? <small>Das Gespräch bleibt offen</small> : null}
        </div>
      </header>

      <section className="stt-spieler">
        <div className="stt-bild">
          <SpielerLink id={props.playerId} als="span" className="durch-link"><OptimizedMediaImage src={props.bildUrl} alt={props.name} className="stt-portraet" loading="eager" fallback={<span aria-hidden="true">{props.name.slice(0, 1)}</span>} /></SpielerLink>
          <div className="stt-bildfuss">
            <h2><SpielerLink id={props.playerId} als="span">{props.name}</SpielerLink></h2>
            <small>{[props.klasse, props.rasse].filter(Boolean).join(", ")}</small>
          </div>
        </div>
        <SpielerHintergrund playerId={props.playerId} />
        {ansicht?.charakter ? (
          <p className="stt-charakter">
            <b>{ansicht.charakter.wort}</b> {t(ansicht.charakter.satz)}
          </p>
        ) : null}
        {ansicht?.poker ? (
          <div className="stt-poker" data-testid="spieler-tisch-poker" title={ansicht.poker.bausteine.map(t).join("\n")}>
            <b>Gehalts-Poker</b>
            <span>{t(ansicht.poker.grund)}</span>
            <small>
              {ansicht.poker.kurzZumWert
                ? t("1 Saison: Er unterschreibt zum Wert.")
                : `Wert ${tischGeld(ansicht.poker.wert)}, ${t("er will")} ${tischGeld(ansicht.poker.forderung)}. 1 Saison: ${tischGeld(ansicht.poker.wert)}. ${t("Ob er blufft, weißt du nicht.")}`}
            </small>
          </div>
        ) : null}
        {ansicht ? (
          <div className="stt-geduld" data-testid="spieler-tisch-geduld">
            <p>
              <span>Geduld</span>
              <b>{ansicht.geduld}</b>
              <small>von {ansicht.geduldHoechstens}</small>
            </p>
            <div aria-hidden="true">
              {Array.from({ length: ansicht.geduldHoechstens }, (_, i) => (
                <i key={i} className={i < ansicht.geduld ? "voll" : ""} />
              ))}
            </div>
            {offen && gesenkt ? (
              <em>
                {t("Du bietest weniger als schon einmal. Sagt er nein, kostet das")} {SPIELER_TISCH.kostenGesenkt} Geduldspunkte.
              </em>
            ) : offen && ansicht.geduld === 1 ? (
              <em>{t("Noch ein Fehlgriff, und er steht auf.")}</em>
            ) : null}
          </div>
        ) : null}
        {rede ? (
          <blockquote data-testid="spieler-tisch-rede" aria-live="polite">
            „{rede}“
          </blockquote>
        ) : null}
      </section>

      <section className={nurGehalt ? "stt-angebot nur-gehalt" : "stt-angebot"}>
        {!ansicht || !paket ? (
          <p className="stt-leer">{fehler ?? `${props.name} setzt sich gerade an den Tisch …`}</p>
        ) : vertrag ? (
          <div className="stt-fertig" data-testid="spieler-tisch-einig">
            <h3>{nurGehalt ? "Einig" : "Unterschrieben"}</h3>
            <p>
              <b>{tischGeld(vertrag.gehalt)}</b> je Saison, {nurGehalt ? "Vertrag läuft weiter" : saisons(vertrag.laufzeit)}
            </p>
            {vertrag.jahresplan.length > 1 ? (
              <ul>
                {vertrag.jahresplan.map((betrag, i) => (
                  <li key={i}>
                    <span>{i + 1}. Saison</span>
                    <b>{tischGeld(betrag)}</b>
                  </li>
                ))}
              </ul>
            ) : null}
            {ansicht.abSpieltag ? <small>Gilt ab Spieltag {ansicht.abSpieltag}.</small> : null}
            <button type="button" className="stt-haupt" onClick={zu}>
              Fertig
            </button>
          </div>
        ) : !ansicht.offen ? (
          <div className="stt-fertig" data-testid="spieler-tisch-absage">
            <h3>{ansicht.grundZu === "schon_einig" ? "Ihr seid euch einig" : t("Er ist aufgestanden")}</h3>
            <p>{t(nurGehalt && ansicht.grundZu === "gespraech_beendet" ? "Ihr seid euch nicht einig geworden." : fehlerText(ansicht.grundZu ?? undefined))}</p>
            {ansicht.gehenLassen ? <small>{t("Der Vertrag läuft aus. Du kannst ihn zum Verkaufswert ziehen lassen.")}</small> : null}
            <div className="stt-reihe">
              {ansicht.gehenLassen ? (
                <button type="button" className="stt-still" disabled={laeuft} onClick={() => setGehenFrage(true)}>
                  Gehen lassen
                </button>
              ) : null}
              <button type="button" className="stt-haupt" onClick={zu}>
                Zurück
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="stt-zeile">
              <div className="stt-zeilenkopf">
                <b>Gehalt je Saison</b>
                <small>heute {tischGeld(ansicht.heute)}</small>
              </div>
              <div className="stt-regler">
                <button type="button" aria-label="Weniger Gehalt" disabled={laeuft} onClick={() => setzeGehalt(gebot - 0.1)}>
                  −
                </button>
                <input
                  type="range"
                  min={0.1}
                  max={max}
                  step={0.1}
                  value={gebot}
                  disabled={laeuft}
                  aria-label="Gehalt je Saison"
                  data-testid="spieler-tisch-gehalt"
                  onChange={(e) => setzeGehalt(Number(e.target.value))}
                />
                <button type="button" aria-label="Mehr Gehalt" disabled={laeuft} onClick={() => setzeGehalt(gebot + 0.1)}>
                  +
                </button>
                <output>{tischGeld(gebot)}</output>
              </div>
            </div>
            {nurGehalt ? null : knopfReihe(
              "Laufzeit",
              zeile?.nurZumVollenPreis ? "so lange nur zum vollen Preis" : null,
              ansicht.laufzeiten.map((l) =>
                wahlKnopf(
                  l.laufzeit,
                  paket.laufzeit === l.laufzeit,
                  <>
                    {saisons(l.laufzeit)}
                    {sternLaufzeit(l.laufzeit)}
                    {l.gesperrt.length ? (
                      <small className="stt-proz">geht nicht</small>
                    ) : (
                      aenderung(passtOhne("laufzeit") && l.laufzeit !== paket.laufzeit ? l.forderung : null, verlangt, nullGrund)
                    )}
                  </>,
                  () => aendere({ laufzeit: l.laufzeit }),
                  l.gesperrt.length > 0,
                  l.gesperrt.length ? l.gesperrt.map(sperrText).join(" ") : l.nurZumVollenPreis ? "Länger als 2 Saisons nur zum vollen Preis." : undefined,
                ),
              ),
            )}
            {rolle && !gewuenscht("rolle") ? knopfReihe("Rolle", rolle.optionen.find((o) => o.key === paket.wahl?.rolle)?.satz ?? null, rollenWahl()) : null}
            {ausstieg && !gewuenscht("ausstieg") ? knopfReihe("Ausstiegsklausel", t("für diese Summe darf er gehen"), ausstiegWahl()) : null}
            {praemie && !gewuenscht("praemie") ? knopfReihe("Einsatzprämie", praemie.neu ? `${praemie.einsaetze} Einsätze je Saison sicher` : `bei ${praemie.einsaetze} Einsätzen`, praemieWahl()) : null}
            {nurGehalt
              ? null
              : knopfReihe(
                  "Verteilung",
                  null,
                  FORMEN.map((f) =>
                    wahlKnopf(
                      f.wert,
                      paket.form === f.wert,
                      <>
                        {f.name}
                        {sternForm(f.wert)}
                        {paket.laufzeit < 2 ? null : dortBei("form", f.wert)}
                      </>,
                      () => aendere({ form: f.wert }),
                      paket.laufzeit < 2,
                    ),
                  ),
                )}
            {nurGehalt ? null : gehaltsPlan()}
            {ansicht.werbeklauselWaehlbar?.length
              ? knopfReihe(
                  "Werbung",
                  null,
                  ansicht.werbeklauselWaehlbar.map((w) => wahlKnopf(w.wert, paket.werbeklausel === w.wert, t(WERBUNG[w.wert]), () => aendere({ werbeklausel: w.wert }))),
                )
              : null}

            {wunschZeilen.length ? (
              <div className="stt-wuensche" data-testid="spieler-tisch-wuensche">
                <h3>{t("Was er sich wünscht")}</h3>
                {wunschZeilen.map((w) => (
                  <div key={w.key} className={`stt-wunschzeile${w.erfuellt ? " erfuellt" : ""}`} title={w.grund}>
                    <i aria-label={w.erfuellt ? "erfüllt" : "offen"}>{w.erfuellt ? "✓" : ""}</i>
                    <div>
                      <b>{w.titel}</b>
                      <small>Haken: {w.haken}</small>
                    </div>
                    <div className="stt-knoepfe">{wunschKnoepfe(w)}</div>
                    <output>{w.prozent > 0 ? `−${w.prozent} %` : wuensche?.untergrenze ? "−0 %" : "im Preis"}</output>
                  </div>
                ))}
              </div>
            ) : null}

            {wuensche && rechnungPasst ? (
              <div className="stt-rechnung" data-testid="spieler-tisch-rechnung">
                <span>
                  <b>{tischGeld(wuensche.ohne)}</b>
                  <small>{t("ohne alles")}</small>
                </span>
                <span className={wuensche.bleibeBetrag > 0 ? "ab" : "aus"} title={wuensche.bleibeHinweis}>
                  <b>− {tischGeld(wuensche.bleibeBetrag)}</b>
                  <small>
                    {t(wuensche.bleibeBetrag > 0 ? wuensche.bleibeTitel : "Will unbedingt bleiben: nein")}
                    {wuensche.bleibeProzent > 0 ? ` (${wuensche.bleibeProzent} %)` : ""}
                  </small>
                </span>
                <span className={wuensche.wunschBetrag > 0 ? "ab" : "aus"}>
                  <b>− {tischGeld(wuensche.wunschBetrag)}</b>
                  <small>
                    Wünsche{wuensche.wunschProzent > 0 ? ` (${wuensche.wunschProzent} %)` : ""}
                    {wuensche.untergrenze ? t(", tiefer geht er nicht") : ""}
                  </small>
                </span>
                {imGespraech !== 0 ? (
                  <span className="aus">
                    <b>
                      {imGespraech > 0 ? "+" : "−"} {tischGeld(Math.abs(imGespraech))}
                    </b>
                    <small>aus dem Gespräch</small>
                  </span>
                ) : null}
                <span className="gleich">
                  <b>= {verlangt != null ? tischGeld(verlangt) : "…"}</b>
                  <small>{t("verlangt er")}</small>
                </span>
              </div>
            ) : null}

            <div className="stt-summe">
              <div>
                <small>Dein Angebot</small>
                <b>
                  {tischGeld(gebot)} je Saison{nurGehalt ? "" : `, ${saisons(paket.laufzeit)}`}
                  {rolleName ? `, ${rolleName}` : ""}
                </b>
                {faktor !== 1 ? <small>Mit der Werbung stehen {tischGeld(runde2(gebot * faktor))} im Vertrag.</small> : null}
                {ansicht.abSpieltag ? <small>Gilt ab Spieltag {ansicht.abSpieltag}.</small> : null}
                {gebot > 0 && props.klauselSatz ? <small data-testid="spieler-tisch-klausel">{props.klauselSatz(runde2(gebot * faktor))}</small> : null}
              </div>
              <div className="stt-verlangt">
                <small>{t("Er verlangt gerade")}</small>
                <b data-testid="spieler-tisch-verlangt">{verlangt != null ? tischGeld(verlangt) : "…"}</b>
              </div>
            </div>
            {fehler || gesperrt.length ? (
              <p className="stt-fehler" role="alert">
                {fehler ? t(fehler) : gesperrt.map(formatNegotiationSignalLabel).join(" ")}
              </p>
            ) : null}
            <div className="stt-reihe">
              {ansicht.gehenLassen ? (
                <button type="button" className="stt-still" disabled={laeuft} onClick={() => setGehenFrage(true)}>
                  Gehen lassen
                </button>
              ) : null}
              <button type="button" className={genau ? "stt-haupt" : "stt-einschlagen"} disabled={laeuft || verlangt == null || gesperrt.length > 0} onClick={() => void biete(null)} data-testid="spieler-tisch-einschlagen">
                Einschlagen
                <small>
                  {verlangt != null ? tischGeld(verlangt) : ""}{nurGehalt ? "" : `, ${saisons(paket.laufzeit)}`}
                </small>
              </button>
              {genau ? null : (
                <button type="button" className="stt-haupt" disabled={laeuft || gesperrt.length > 0} onClick={() => void biete(runde2(gebot))} data-testid="spieler-tisch-bieten">
                  Angebot hinlegen
                  <small>{gesenkt ? `bei Nein −${SPIELER_TISCH.kostenGesenkt} Geduld` : weitDrunter ? t("unter seiner Forderung kostet Geduld") : t("mehr, als er verlangt")}</small>
                </button>
              )}
            </div>
          </>
        )}
        {gehenFrage && ansicht?.gehenLassen ? (
          <div className="stt-frage" role="alertdialog" aria-label="Gehen lassen">
            <p>
              {props.name} gehen lassen?
              {ansicht.gehenLassen.verkaufswert != null ? ` Du bekommst ${tischGeld(ansicht.gehenLassen.verkaufswert)}.` : ""} Das lässt sich nicht zurücknehmen.
            </p>
            <button
              type="button"
              className="stt-haupt"
              disabled={laeuft}
              onClick={async () => {
                setLaeuft(true);
                const ok = await props.onGehenLassen();
                setLaeuft(false);
                setGehenFrage(false);
                if (!ok) setFehler("Freigeben geht gerade nicht.");
              }}
            >
              Ja, gehen lassen
            </button>
            <button type="button" className="stt-still" onClick={() => setGehenFrage(false)}>
              Doch nicht
            </button>
          </div>
        ) : null}
      </section>

      <aside className="stt-neben">
        <h3>Wo ihr steht</h3>
        {ansicht && erster != null ? (
          <Skala heute={ansicht.heute} erster={erster} du={du} sie={sie} einig={vertrag ? (einigBei ?? vertrag.gehalt) : null} frueher={frueher} offen={offen} erVerlangt={t("Er verlangt")} />
        ) : null}
        <h3>{t("Was für ihn zählt")}</h3>
        {ansicht?.gruende.length ? (
          <ul className="stt-gruende" data-testid="spieler-tisch-gruende">
            {ansicht.gruende.map((g) => (
              <li key={g.satz} className={g.dafuer ? "dafuer" : "dagegen"}>
                {g.satz}
              </li>
            ))}
          </ul>
        ) : (
          <p className="stt-leer">Nichts Besonderes. Es geht ums Geld.</p>
        )}
        {ansicht?.bringt ? (
          <div className="stt-bringt" data-testid="spieler-tisch-bringt">
            <h3>{t("Was er dir bringt")}</h3>
            <div className="stt-achsen">
              {ansicht.bringt.achsen.map((a) => (
                <span key={a.key} style={{ "--c": `var(--bereich-${a.key})` } as CSSProperties}>
                  <small>{a.kuerzel}</small>
                  <b>{a.wert}</b>
                  <em title={`PP in ${a.kuerzel} in dieser Saison`}>{ansicht.bringt!.einsaetze ? `${a.pp.toLocaleString("de-DE")} PP` : "– PP"}</em>
                </span>
              ))}
            </div>
            <ul>
              {ansicht.bringt.top.map((d) => (
                <li key={d.name}>
                  <span>{d.name}</span>
                  <b>{d.wert}</b>
                  <small>Nr. {d.platz} im Kader</small>
                </li>
              ))}
            </ul>
            <p>
              Unter den besten 6 in <b>{ansicht.bringt.besteSechs}</b> von {ansicht.bringt.disziplinen} Disziplinen
            </p>
            <p className="stt-bringt-fuss">
              {[
                ansicht.kaderRang ? `Platz ${ansicht.kaderRang.rang} von ${ansicht.kaderRang.von} im Kader` : null,
                ansicht.bringt.alter != null ? `${ansicht.bringt.alter} Jahre` : null,
                ansicht.bringt.form ? `Form: ${ansicht.bringt.form}` : null,
                ansicht.bringt.einsaetze ? `${ansicht.bringt.einsaetze} ${ansicht.bringt.einsaetze === 1 ? "Einsatz" : "Einsätze"}` : "noch kein Einsatz",
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
          </div>
        ) : null}
        <h3>Dein Klub</h3>
        <dl>
          {ansicht ? (
            <>
              <dt>{vertrag ? "Gehalt neu" : "Gehalt heute"}</dt>
              <dd>{tischGeld(vertrag ? vertrag.gehalt : ansicht.heute)}</dd>
              {ansicht.marktwert != null ? (
                <>
                  <dt>Marktwert</dt>
                  <dd>{tischGeld(ansicht.marktwert)}</dd>
                </>
              ) : null}
              <dt>Vertrag noch</dt>
              <dd>{vertrag && !nurGehalt ? saisons(vertrag.laufzeit) : ansicht.restSaisons <= 1 ? "diese Saison" : saisons(ansicht.restSaisons)}</dd>
              <dt>Gespräch</dt>
              <dd>{ansicht.fenster}</dd>
            </>
          ) : null}
        </dl>
      </aside>
    </div>,
    document.body,
  );
}

type SkalaProps = {
  heute: number;
  erster: number;
  du: number | null;
  sie: number | null;
  einig: number | null;
  frueher: Array<{ wer: "du" | "er"; wert: number }>;
  offen: boolean;
  erVerlangt: string;
};

/** EINE GEHALTSSKALA: von links kommen deine Angebote, von rechts seine Forderungen, dazwischen die Luecke. */
function Skala({ heute, erster, du, sie, einig, frueher, offen, erVerlangt }: SkalaProps) {
  const werte = [heute, erster, du, sie, einig, ...frueher.map((f) => f.wert)].filter((w): w is number => w != null);
  const unten = Math.min(...werte);
  const spanne = Math.max(...werte) - unten;
  const bei = (w: number) => (spanne > 0.005 ? ((w - unten) / spanne) * 100 : 50);
  // Die Beschriftung rutscht mit ihrer Stelle mit und bleibt so immer im Kasten.
  const stelle = (w: number) => ({ left: `${bei(w)}%`, transform: `translateX(-${bei(w)}%)` });
  const luecke = du != null && sie != null && sie - du > 0.005 ? runde2(sie - du) : null;
  const gezeigt = [du, sie, einig].filter((w): w is number => w != null);
  const punkte = frueher.filter((f) => !gezeigt.some((w) => Math.abs(w - f.wert) < 0.005));
  return (
    <div className="stt-skala" data-testid="spieler-tisch-skala">
      <div className="zeile">
        {einig != null ? (
          <span className="du" style={stelle(einig)}>
            Einig bei <b>{tischGeld(einig)}</b>
          </span>
        ) : du != null ? (
          <span className="du" style={stelle(du)}>
            Du bietest <b>{tischGeld(du)}</b>
          </span>
        ) : null}
      </div>
      <div className="leiste" aria-hidden="true">
        {du != null || einig != null ? <i className="weg" style={{ left: `${bei(heute)}%`, width: `${Math.max(0, bei(einig ?? du ?? heute) - bei(heute))}%` }} /> : null}
        {luecke != null ? <i className="luecke" style={{ left: `${bei(du ?? 0)}%`, width: `${bei(sie ?? 0) - bei(du ?? 0)}%` }} /> : null}
        {punkte.map((f, i) => (
          <i key={i} className={`frueher ${f.wer}`} style={{ left: `${bei(f.wert)}%` }} title={`Früher: ${tischGeld(f.wert)}`} />
        ))}
        <i className="heute" style={{ left: `${bei(heute)}%` }} />
        {sie != null ? <i className="marke er" style={{ left: `${bei(sie)}%` }} /> : null}
        {du != null || einig != null ? <i className="marke du" style={{ left: `${bei(einig ?? du ?? 0)}%` }} /> : null}
      </div>
      <div className="zeile">
        {sie != null ? (
          <span className="er" style={stelle(sie)}>
            {erVerlangt} <b>{tischGeld(sie)}</b>
          </span>
        ) : null}
      </div>
      {luecke != null ? (
        <p className="abstand">
          {offen ? "Noch " : ""}
          <b>{tischGeld(luecke)}</b> auseinander
        </p>
      ) : null}
      {/* Liegen beide weit auseinander, stehen sie in einer Zeile, sonst untereinander. */}
      {(Math.abs(bei(erster) - bei(heute)) >= 55 && (sie == null || Math.abs(sie - erster) > 0.005) ? [[heute, erster]] : [[heute], sie == null || Math.abs(sie - erster) > 0.005 ? [erster] : []]).map((reihe, i) =>
        reihe.length ? (
          <div key={i} className="zeile fest">
            {reihe.map((w) => (
              <span key={w} style={stelle(w)}>
                {w === heute ? "heute" : "erster Wunsch"} {tischGeld(w)}
              </span>
            ))}
          </div>
        ) : null,
      )}
    </div>
  );
}
