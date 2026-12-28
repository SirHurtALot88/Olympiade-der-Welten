"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

import type { TischAnsichtDaten } from "@/lib/contracts/spieler-tisch-ansicht";
import { SPIELER_TISCH } from "@/lib/contracts/spieler-tisch-kern";
import { tischGeld } from "@/lib/contracts/spieler-tisch-texte";
import type { VertragsPunkteWahl } from "@/lib/contracts/vertrags-punkte";
import type { Werbeklausel } from "@/lib/marketing/marketing-modell";
import type { FoundationRoomContext } from "@/lib/room/foundation-room-context-client";
import { formatNegotiationSignalLabel } from "@/lib/foundation/tabs/foundation-format-render-helpers";
import { ausstiegBetragAus } from "@/lib/market/klauseln";
import { postJson, schreibKontext } from "@/app/foundation/transfermarkt-modern/tm-daten";
import { useEscSchliesst } from "@/app/foundation/shared/klickregel";

import "./spieler-tisch.css";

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
  { wert: "balanced", name: "Jedes Jahr gleich" },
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
};
const fehlerText = (code: string | undefined) => (code ? (FEHLER[code] ?? formatNegotiationSignalLabel(code)) : "Das hat gerade nicht geklappt.");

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
  /** „Gehen lassen“ (nur am Vertragsende): derselbe Weg wie im bisherigen Fenster. */
  onGehenLassen: () => Promise<boolean>;
};

export default function SpielerTisch(props: SpielerTischProps) {
  const [ansicht, setAnsicht] = useState<TischAnsichtDaten | null>(null);
  const [paket, setPaket] = useState<Paket | null>(null);
  const [gehalt, setGehalt] = useState<number | null>(null);
  const [satz, setSatz] = useState<string | null>(null);
  const [vertrag, setVertrag] = useState<Vertrag | null>(null);
  const [fehler, setFehler] = useState<string | null>(null);
  const [laeuft, setLaeuft] = useState(false);
  const [gehenFrage, setGehenFrage] = useState(false);
  const sperre = useRef(false);
  const lesenNr = useRef(0);

  const { saveId, teamId, playerId, controlMode, roomContext } = props;
  const sende = useCallback(
    (body: Record<string, unknown>) =>
      postJson<Antwort>("/api/contracts/spieler-tisch", schreibKontext({ saveId, teamId, playerId, ...body }, { teamId, controlMode, roomContext })),
    [saveId, teamId, playerId, controlMode, roomContext],
  );

  const uebernimm = useCallback((a: TischAnsichtDaten) => {
    setAnsicht(a);
    setPaket(a.paket);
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

  const aendere = (teil: Partial<Paket>) => {
    if (!paket) return;
    const neu = { ...paket, ...teil };
    setPaket(neu);
    setFehler(null);
    // Die Laufzeit ist schon gerechnet (alle fuenf); Rolle, Klauseln, Form und Werbung aendern seine Forderung und lesen neu.
    if (Object.keys(teil).some((k) => k !== "laufzeit")) void lies(neu);
  };
  const aendereWahl = (teil: Partial<VertragsPunkteWahl>) => {
    if (paket?.wahl) aendere({ wahl: { ...paket.wahl, ...teil } });
  };

  const zeile = paket ? ansicht?.laufzeiten.find((l) => l.laufzeit === paket.laufzeit) : undefined;
  const verlangt = zeile?.forderung ?? ansicht?.verlangt ?? null;
  const gesperrt = zeile?.gesperrt ?? [];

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
        if (daten.vertrag) setVertrag(daten.vertrag);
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
  const max = runde2(Math.max((verlangt ?? 0) * 1.5, (ansicht?.heute ?? 0) * 1.5, (hoechstes ?? 0) * 1.1, 2));
  const setzeGehalt = (x: number) => setGehalt(runde2(Math.min(max, Math.max(0.1, x))));
  const gesenkt = hoechstes != null && gebot < hoechstes - 0.005;
  const weitDrunter = verlangt != null && gebot < verlangt - 0.005;
  const rolle = ansicht?.vertragsPunkte?.rolle ?? null;
  const ausstieg = ansicht?.vertragsPunkte?.ausstieg ?? null;
  const praemie = ansicht?.vertragsPunkte?.praemie ?? null;
  const rolleName = rolle?.optionen.find((o) => o.key === paket?.wahl?.rolle)?.name ?? null;

  const rede = vertrag ? satz : (satz ?? (ansicht?.offen ? ansicht.eroeffnung : ansicht?.schlussSatz));

  const wunschPunkt = <i className="st-wunsch" title="Sein Wunsch">★</i>;
  const knopfReihe = (titel: string, unter: ReactNode, kinder: ReactNode) => (
    <div className="st-zeile">
      <div className="st-zeilenkopf">
        <b>{titel}</b>
        {unter ? <small>{unter}</small> : null}
      </div>
      <div className="st-knoepfe">{kinder}</div>
    </div>
  );
  const wahlKnopf = (key: string | number, an: boolean, inhalt: ReactNode, klick: () => void, aus = false, titel?: string) => (
    <button key={key} type="button" className={`st-wahl${an ? " an" : ""}`} aria-pressed={an} disabled={!offen || laeuft || aus} title={titel} onClick={klick}>
      {inhalt}
    </button>
  );

  const punkte = ansicht ? [...ansicht.verlauf.map((r) => ({ name: r.fenster, verlangt: r.verlangt, gebot: r.gehalt }))].slice(-5) : [];
  if (ansicht && offen && verlangt != null) punkte.push({ name: "Jetzt", verlangt, gebot: runde2(gebot) });

  if (typeof document === "undefined") return null;
  return createPortal(
    <div className="st-tisch" role="dialog" aria-modal="true" aria-label={`Vertragsgespräch mit ${props.name}`} data-testid="spieler-tisch">
      <header className="st-kopf">
        {props.logoUrl ? <img src={props.logoUrl} alt="" /> : null}
        <div>
          <small>{ansicht && ansicht.restSaisons > 1 ? "Vorzeitig verlängern" : "Verlängerung, letztes Vertragsjahr"}</small>
          <h1>{props.name}</h1>
        </div>
        <div className="st-zurueck">
          <button type="button" onClick={zu} data-testid="spieler-tisch-zu">
            {vertrag ? "Fertig" : "Zurück"}
          </button>
          {offen ? <small>Das Gespräch bleibt offen</small> : null}
        </div>
      </header>

      <section className="st-spieler">
        <div className="st-bild">
          {props.bildUrl ? <img src={props.bildUrl} alt={props.name} /> : <span aria-hidden="true">{props.name.slice(0, 1)}</span>}
          <div className="st-bildfuss">
            <h2>{props.name}</h2>
            <small>{[props.klasse, props.rasse].filter(Boolean).join(", ")}</small>
          </div>
        </div>
        {ansicht?.charakter ? (
          <p className="st-charakter">
            <b>{ansicht.charakter.wort}</b> {ansicht.charakter.satz}
          </p>
        ) : null}
        {ansicht ? (
          <div className="st-geduld" data-testid="spieler-tisch-geduld">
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
              <em>Du bietest weniger als schon einmal. Sagt er nein, kostet das {SPIELER_TISCH.kostenGesenkt} Geduldspunkte.</em>
            ) : offen && ansicht.geduld === 1 ? (
              <em>Noch ein Fehlgriff, und er steht auf.</em>
            ) : null}
          </div>
        ) : null}
        {rede ? (
          <blockquote data-testid="spieler-tisch-rede" aria-live="polite">
            „{rede}“
          </blockquote>
        ) : null}
      </section>

      <section className="st-angebot">
        {!ansicht || !paket ? (
          <p className="st-leer">{fehler ?? "Er setzt sich gerade an den Tisch …"}</p>
        ) : vertrag ? (
          <div className="st-fertig" data-testid="spieler-tisch-einig">
            <h3>Unterschrieben</h3>
            <p>
              <b>{tischGeld(vertrag.gehalt)}</b> je Saison, {saisons(vertrag.laufzeit)}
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
            <button type="button" className="st-haupt" onClick={zu}>
              Fertig
            </button>
          </div>
        ) : !ansicht.offen ? (
          <div className="st-fertig" data-testid="spieler-tisch-absage">
            <h3>{ansicht.grundZu === "schon_einig" ? "Ihr seid euch einig" : "Er ist aufgestanden"}</h3>
            <p>{fehlerText(ansicht.grundZu ?? undefined)}</p>
            {ansicht.gehenLassen ? <small>Der Vertrag läuft aus. Du kannst ihn zum Verkaufswert ziehen lassen.</small> : null}
            <div className="st-reihe">
              {ansicht.gehenLassen ? (
                <button type="button" className="st-still" disabled={laeuft} onClick={() => setGehenFrage(true)}>
                  Gehen lassen
                </button>
              ) : null}
              <button type="button" className="st-haupt" onClick={zu}>
                Zurück
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="st-zeile">
              <div className="st-zeilenkopf">
                <b>Gehalt je Saison</b>
                <small>heute {tischGeld(ansicht.heute)}</small>
              </div>
              <div className="st-regler">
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
            {knopfReihe(
              "Laufzeit",
              zeile?.nurZumVollenPreis ? "so lange nur zum vollen Preis" : null,
              ansicht.laufzeiten.map((l) =>
                wahlKnopf(
                  l.laufzeit,
                  paket.laufzeit === l.laufzeit,
                  saisons(l.laufzeit),
                  () => aendere({ laufzeit: l.laufzeit }),
                  l.gesperrt.length > 0,
                  l.gesperrt.length ? l.gesperrt.map(formatNegotiationSignalLabel).join(" ") : l.nurZumVollenPreis ? "Länger als 2 Saisons nur zum vollen Preis." : undefined,
                ),
              ),
            )}
            {rolle
              ? knopfReihe(
                  "Rolle",
                  rolle.optionen.find((o) => o.key === paket.wahl?.rolle)?.satz ?? null,
                  <>
                    {rolle.offen ? wahlKnopf("keine", paket.wahl?.rolle == null, "keine Zusage", () => aendereWahl({ rolle: null })) : null}
                    {rolle.optionen.map((o) =>
                      wahlKnopf(
                        o.key,
                        paket.wahl?.rolle === o.key,
                        <>
                          {o.name}
                          {o.key === rolle.erwartet && !rolle.offen ? wunschPunkt : null}
                        </>,
                        () => aendereWahl({ rolle: o.key }),
                        false,
                        o.satz,
                      ),
                    )}
                  </>,
                )
              : null}
            {ausstieg
              ? knopfReihe(
                  "Ausstiegsklausel",
                  "für diese Summe darf er gehen",
                  <>
                    {wahlKnopf("ohne", paket.wahl?.ausstiegVielfaches == null, "keine", () => aendereWahl({ ausstiegVielfaches: null }))}
                    {[...new Set([ausstieg.wunsch, ausstieg.max])].map((v) =>
                      wahlKnopf(
                        v,
                        paket.wahl?.ausstiegVielfaches === v,
                        <>
                          für {tischGeld(ausstiegBetragAus(ausstieg.basis, v))}
                          {ausstieg.gefordert && v === ausstieg.wunsch ? wunschPunkt : null}
                        </>,
                        () => aendereWahl({ ausstiegVielfaches: v }),
                      ),
                    )}
                  </>,
                )
              : null}
            {praemie
              ? knopfReihe(
                  "Einsatzprämie",
                  `bei ${praemie.einsaetze} Einsätzen`,
                  <>
                    {wahlKnopf("ohne", !paket.wahl?.einsatzPraemie, "keine", () => aendereWahl({ einsatzPraemie: false }))}
                    {wahlKnopf(
                      "mit",
                      Boolean(paket.wahl?.einsatzPraemie),
                      <>
                        mit Prämie
                        {praemie.gefordert ? wunschPunkt : null}
                      </>,
                      () => aendereWahl({ einsatzPraemie: true }),
                    )}
                  </>,
                )
              : null}
            {knopfReihe("Verteilung", null, FORMEN.map((f) => wahlKnopf(f.wert, paket.form === f.wert, f.name, () => aendere({ form: f.wert }), paket.laufzeit < 2)))}
            {ansicht.werbeklauselWaehlbar?.length
              ? knopfReihe(
                  "Werbung",
                  null,
                  ansicht.werbeklauselWaehlbar.map((w) => wahlKnopf(w.wert, paket.werbeklausel === w.wert, WERBUNG[w.wert], () => aendere({ werbeklausel: w.wert }))),
                )
              : null}

            <div className="st-summe">
              <div>
                <small>Dein Angebot</small>
                <b>
                  {tischGeld(gebot)} je Saison, {saisons(paket.laufzeit)}
                  {rolleName ? `, ${rolleName}` : ""}
                </b>
                {faktor !== 1 ? <small>Mit der Werbung stehen {tischGeld(runde2(gebot * faktor))} im Vertrag.</small> : null}
                {ansicht.abSpieltag ? <small>Gilt ab Spieltag {ansicht.abSpieltag}.</small> : null}
              </div>
              <div className="st-verlangt">
                <small>Er verlangt gerade</small>
                <b data-testid="spieler-tisch-verlangt">{verlangt != null ? tischGeld(verlangt) : "…"}</b>
              </div>
            </div>
            {fehler || gesperrt.length ? (
              <p className="st-fehler" role="alert">
                {fehler ?? gesperrt.map(formatNegotiationSignalLabel).join(" ")}
              </p>
            ) : null}
            <div className="st-reihe">
              {ansicht.gehenLassen ? (
                <button type="button" className="st-still" disabled={laeuft} onClick={() => setGehenFrage(true)}>
                  Gehen lassen
                </button>
              ) : null}
              <button type="button" className="st-einschlagen" disabled={laeuft || verlangt == null || gesperrt.length > 0} onClick={() => void biete(null)} data-testid="spieler-tisch-einschlagen">
                Einschlagen
                <small>
                  {verlangt != null ? tischGeld(verlangt) : ""}, {saisons(paket.laufzeit)}
                </small>
              </button>
              <button type="button" className="st-haupt" disabled={laeuft || gesperrt.length > 0} onClick={() => void biete(runde2(gebot))} data-testid="spieler-tisch-bieten">
                Angebot hinlegen
                <small>{gesenkt ? `bei Nein −${SPIELER_TISCH.kostenGesenkt} Geduld` : weitDrunter ? "unter seiner Forderung kostet Geduld" : "er sagt Ja"}</small>
              </button>
            </div>
          </>
        )}
        {gehenFrage && ansicht?.gehenLassen ? (
          <div className="st-frage" role="alertdialog" aria-label="Gehen lassen">
            <p>
              {props.name} gehen lassen?
              {ansicht.gehenLassen.verkaufswert != null ? ` Du bekommst ${tischGeld(ansicht.gehenLassen.verkaufswert)}.` : ""} Das lässt sich nicht zurücknehmen.
            </p>
            <button
              type="button"
              className="st-haupt"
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
            <button type="button" className="st-still" onClick={() => setGehenFrage(false)}>
              Doch nicht
            </button>
          </div>
        ) : null}
      </section>

      <aside className="st-neben">
        <h3>So lief das Gespräch</h3>
        {punkte.length ? <Verlauf punkte={punkte} heute={ansicht?.heute ?? 0} /> : <p className="st-leer">Noch kein Angebot auf dem Tisch.</p>}
        <h3>Was für ihn zählt</h3>
        {ansicht?.gruende.length ? (
          <ul className="st-gruende" data-testid="spieler-tisch-gruende">
            {ansicht.gruende.map((g) => (
              <li key={g.satz} className={g.dafuer ? "dafuer" : "dagegen"}>
                {g.satz}
              </li>
            ))}
          </ul>
        ) : (
          <p className="st-leer">Nichts Besonderes. Es geht ums Geld.</p>
        )}
        <h3>Dein Klub</h3>
        <dl>
          {ansicht ? (
            <>
              <dt>Gehalt heute</dt>
              <dd>{tischGeld(ansicht.heute)}</dd>
              {ansicht.marktwert != null ? (
                <>
                  <dt>Marktwert</dt>
                  <dd>{tischGeld(ansicht.marktwert)}</dd>
                </>
              ) : null}
              {ansicht.kaderRang ? (
                <>
                  <dt>Stärke im Kader</dt>
                  <dd>
                    Platz {ansicht.kaderRang.rang} von {ansicht.kaderRang.von}
                  </dd>
                </>
              ) : null}
              <dt>Vertrag noch</dt>
              <dd>{ansicht.restSaisons <= 1 ? "diese Saison" : saisons(ansicht.restSaisons)}</dd>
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

/** Zwei Linien: was er verlangte und was geboten wurde. Nur Zahlen, die auf dem Tisch lagen. */
function Verlauf({ punkte, heute }: { punkte: Array<{ name: string; verlangt: number; gebot: number }>; heute: number }) {
  const werte = punkte.flatMap((p) => [p.verlangt, p.gebot]).concat(heute);
  const oben = Math.max(...werte);
  const unten = Math.min(...werte);
  const x = (i: number) => (punkte.length === 1 ? 150 : 34 + (i * 232) / (punkte.length - 1));
  const y = (v: number) => (oben === unten ? 80 : 30 + ((oben - v) / (oben - unten)) * 95);
  const linie = (feld: "verlangt" | "gebot") => punkte.map((p, i) => `${x(i)},${y(p[feld])}`).join(" ");
  return (
    <div className="st-verlauf">
      <p>
        <span className="er">Er verlangt</span>
        <span className="du">Du bietest</span>
      </p>
      <svg viewBox="0 0 300 165" role="img" aria-label={punkte.map((p) => `${p.name}: verlangt ${tischGeld(p.verlangt)}, geboten ${tischGeld(p.gebot)}`).join("; ")}>
        <line x1="10" x2="290" y1={y(heute)} y2={y(heute)} className="heute" />
        <polyline points={linie("verlangt")} className="er" />
        <polyline points={linie("gebot")} className="du" />
        {punkte.map((p, i) => {
          const gleich = Math.abs(p.verlangt - p.gebot) < 0.005;
          return (
            <g key={i}>
              <circle cx={x(i)} cy={y(p.verlangt)} r="3.5" className="er" />
              <circle cx={x(i)} cy={y(p.gebot)} r="3.5" className="du" />
              <text x={x(i)} y={y(p.verlangt) - 9} className="er">
                {tischGeld(p.verlangt)}
              </text>
              {gleich ? null : (
                <text x={x(i)} y={y(p.gebot) + 17} className="du">
                  {tischGeld(p.gebot)}
                </text>
              )}
              <text x={x(i)} y="160" className="achse">
                {p.name}
              </text>
            </g>
          );
        })}
      </svg>
      <small>gestrichelt: Gehalt heute {tischGeld(heute)}</small>
    </div>
  );
}
