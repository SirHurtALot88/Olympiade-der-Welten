"use client";

/**
 * ABSCHLUSS-BESTÄTIGUNG (Chris 22.12.): die letzte Frage wie im Fußballmanager. „X hat zugestimmt“, ein kleines Spielerprofil, „Akzeptieren“ oder
 * „Abbrechen“. Dieselbe Karte im Verhandlungsfenster, im Profil und im Postfach; `AbschlussProfilKarte` auch auf Verkaufsangeboten.
 */
import { useCallback, useEffect, useState } from "react";

import KlassenFarbTag from "@/app/foundation/KlassenFarbTag";
import { useAbschlussBewertung } from "@/app/foundation/abschluss/AbschlussBewertungen";
import AbschlussNetz from "@/app/foundation/abschluss/AbschlussNetz";
import ApronHinweis from "@/app/foundation/shared/ApronHinweis";
import { SpanneKaestchen, bereichMassstab } from "@/app/foundation/spielerprofil/stufen-anzeige";
import { WertKaestchen } from "@/components/foundation/broadcast/WertKaestchen";
import { betragC } from "@/app/foundation/transfermarkt-modern/tm-format";
import { postJson, schreibKontext } from "@/app/foundation/transfermarkt-modern/tm-daten";
import type { FoundationRoomContext } from "@/lib/room/foundation-room-context-client";
import type { TopfVorherNachher } from "@/lib/market/tisch-budget";
import type { AbschlussAnsicht } from "@/lib/market/abschluss-ansicht";
import type { AbschlussProfil, VerkaufsVorschau } from "@/lib/market/abschluss-profil";
import type { AbschlussArt } from "@/lib/market/abschluss-bestaetigung";
import { angebotGrundText } from "@/lib/market/angebot-lesen";
import { SpielerLink, TeamLink } from "@/components/foundation/broadcast";

import "./abschluss.css";

function Wert({ titel, achse, children }: { titel: string; achse?: string; children: React.ReactNode }) {
  return (
    <span className={`abk-wert${achse ? " is-achse" : ""}`} style={achse ? { ["--abk-achse" as string]: `var(--bereich-${achse})` } : undefined}>
      <small>{titel}</small>
      {children}
    </span>
  );
}

const unbekannt = (text: string) => <span className="wk wk-leer">{text}</span>;

/** Bild, Name, Klasse, Rasse, Alter; OVR, Stärke, PPs, POW/SPE/MEN/SOC in den Farben des Profils und rechts das Disziplin-Netz. */
export function AbschlussProfilKarte({ profil }: { profil: AbschlussProfil }) {
  const bewertung = useAbschlussBewertung(profil.playerId);
  const ovr = profil.ovrVerdeckt ? null : bewertung.ovr;
  return (
    <div className="abk-profil">
      <SpielerLink id={profil.playerId} als="span" className="abk-bildlink">
        <span className="abk-bild" style={profil.portraitUrl ? { backgroundImage: `url("${profil.portraitUrl}")` } : undefined} />
      </SpielerLink>
      <div className="abk-wer">
        <b className="abk-name">
          <SpielerLink id={profil.playerId} als="span">{profil.name}</SpielerLink>
        </b>
        <span className="abk-zeile">
          <KlassenFarbTag className={profil.klasse} mitAchse={false} />
          {profil.rasse ? <span>{profil.rasse}</span> : null}
          {profil.alter != null ? <span>{profil.alter} Jahre</span> : null}
        </span>
        <div className="abk-werte">
          <Wert titel="OVR">
            {ovr != null ? <WertKaestchen wert={ovr} skala="liga" feld={bewertung.ovrFeld} ohneHover text={Math.round(ovr).toLocaleString("de-DE")} /> : unbekannt(profil.ovrVerdeckt ? "?" : "—")}
          </Wert>
          {profil.staerke ? (
            <Wert titel="Stärke">
              <SpanneKaestchen spanne={{ ...profil.staerke, exakt: profil.staerke.von === profil.staerke.bis }} skala="liga" feld={bewertung.staerkeFeld} feldName="Liga" />
            </Wert>
          ) : null}
          <Wert titel="PPs">
            {bewertung.pp != null ? (
              <WertKaestchen wert={bewertung.pp} skala="liga" feld={bewertung.ppFeld} ohneHover text={bewertung.pp.toLocaleString("de-DE", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} />
            ) : (
              unbekannt("—")
            )}
          </Wert>
        </div>
        <div className="abk-werte">
          {profil.achsen.map((a) => (
            <Wert key={a.id} titel={a.id.toUpperCase()} achse={a.id}>
              {a.wert ? <SpanneKaestchen spanne={{ ...a.wert, exakt: a.wert.von === a.wert.bis }} {...bereichMassstab({ bereichFelder: bewertung.bereichFelder }, a.id)} /> : unbekannt("?")}
            </Wert>
          ))}
        </div>
      </div>
      <AbschlussNetz ecken={profil.netz} name={profil.name} />
    </div>
  );
}

function Zeile({ was, wert, ton, title }: { was: string; wert: string; ton?: "plus" | "minus"; title?: string }) {
  return (
    <div className="abk-z" title={title}>
      <span>{was}</span>
      <b className={ton ?? ""}>{wert}</b>
    </div>
  );
}

function TopfZeile({ was, zeile, title }: { was: string; zeile: TopfVorherNachher; title?: string }) {
  if (zeile.fehlt > 0) return <Zeile was={`${was}: es fehlen`} wert={betragC(zeile.fehlt)} ton="minus" title={title} />;
  if (zeile.darueber > 0) return <Zeile was={`${was}: darüber`} wert={betragC(zeile.darueber)} ton="minus" title={title} />;
  return <Zeile was={`${was} danach frei`} wert={betragC(zeile.nachher)} title={title} />;
}

/** Auf offenen Verkaufsangeboten: Profil und Folgen; das „Annehmen“ daneben ist zugleich die Bestätigung. */
export function VerkaufsVorschauKarte({ vorschau }: { vorschau: VerkaufsVorschau }) {
  return (
    <section className="abk abk-vorschau" data-testid="abschluss-vorschau">
      <AbschlussProfilKarte profil={vorschau.profil} />
      <div className="abk-weg">
        <span>{vorschau.klubVon}</span>
        <i aria-hidden>→</i>
        <span>{vorschau.klubNach}</span>
      </div>
      <div className="abk-fakten">
        {vorschau.kasseDanach != null ? <Zeile was="Kasse danach" wert={betragC(vorschau.kasseDanach)} ton={vorschau.kasseDanach < 0 ? "minus" : undefined} /> : null}
        <Zeile was="Kader danach" wert={`${vorschau.kaderDanach} Spieler`} />
      </div>
      <p className="abk-hinweis">„Annehmen“ ist die Bestätigung. Danach kommt keine zweite Frage.</p>
    </section>
  );
}

export function AbschlussKarte({
  ansicht,
  beschaeftigt,
  fehler,
  gesperrt,
  onAkzeptieren,
  onAbbrechen,
  ohneKopf,
}: {
  ansicht: AbschlussAnsicht;
  /** Das Postfach hat schon die Überschrift. */
  ohneKopf?: boolean;
  beschaeftigt?: boolean;
  fehler?: string | null;
  gesperrt?: boolean;
  onAkzeptieren: () => void;
  onAbbrechen: () => void;
}) {
  const verkauf = ansicht.rolle === "verkaeufer";
  return (
    <section className="abk" data-testid="abschluss-karte">
      <header className="abk-kopf">
        {ohneKopf ? null : <b>{ansicht.name} hat zugestimmt</b>}
        <span>Erst mit „Akzeptieren“ ist der Transfer fest.</span>
      </header>
      <AbschlussProfilKarte profil={ansicht} />
      <div className="abk-weg">
        <span>
          <TeamLink id={verkauf ? ansicht.teamId : null} als="span">{ansicht.klubVon}</TeamLink>
        </span>
        <i aria-hidden>→</i>
        <span>
          <TeamLink id={verkauf ? null : ansicht.teamId} als="span">{ansicht.klubNach}</TeamLink>
        </span>
      </div>
      {/* Über den Zahlen, damit er ohne Scrollen zu sehen ist. */}
      <ApronHinweis warnung={ansicht.apron} />
      <div className="abk-fakten">
        <Zeile
          // Vereinslose mit Preis gibt es nur in laufenden Spielen mit der alten Regel; Wortlaut wie im Verhandlungstisch.
          was={verkauf ? "Du bekommst" : ansicht.klubVon === "vereinslos" && ansicht.abloese > 0 ? "Ablöse = Marktwert" : "Ablöse"}
          wert={ansicht.abloese > 0 ? `${betragC(ansicht.abloese)}${ansicht.zahlweise && /Rate/.test(ansicht.zahlweise) ? ` (${ansicht.zahlweise})` : ""}` : "ablösefrei"}
          ton={verkauf ? "plus" : undefined}
        />
        {ansicht.handgeld != null ? <Zeile was="Handgeld" wert={betragC(ansicht.handgeld)} /> : null}
        {ansicht.gehalt != null ? <Zeile was={verkauf ? "Gehalt entfällt" : "Gehalt je Saison"} wert={betragC(ansicht.gehalt)} /> : null}
        {ansicht.laufzeit ? <Zeile was="Vertrag" wert={ansicht.laufzeit} /> : null}
        {/* BUDGET STATT KASSE (Chris, 24.12.): Käufer sehen ihre Töpfe, die Kasse nur im Hover. Beim Verkauf bleibt die Kasse. */}
        {ansicht.budget ? (
          <>
            {ansicht.budget.abloese ? <TopfZeile was="Für Ablösen" zeile={ansicht.budget.abloese} title={ansicht.kasseDanach != null ? `Kasse danach ${betragC(ansicht.kasseDanach)}.` : undefined} /> : null}
            {ansicht.budget.gehalt ? <TopfZeile was="Gehaltstopf" zeile={ansicht.budget.gehalt} /> : null}
          </>
        ) : ansicht.kasseDanach != null ? (
          <Zeile was="Kasse danach" wert={betragC(ansicht.kasseDanach)} ton={ansicht.kasseDanach < 0 ? "minus" : undefined} />
        ) : null}
        <Zeile was="Kader danach" wert={`${ansicht.kaderDanach} Spieler`} />
        <Zeile was="Der Wechsel kommt" wert={ansicht.wann} />
      </div>
      {fehler ? (
        <p className="abk-fehler" role="alert">
          {fehler}
        </p>
      ) : null}
      <footer className="abk-fuss">
        <span>Abbrechen kostet nichts. Ohne Antwort verfällt es am Ende des Transferfensters, bis dahin ist das Geld reserviert.</span>
        <button type="button" className="abk-knopf" disabled={beschaeftigt || gesperrt} onClick={onAbbrechen} data-testid="abschluss-abbrechen">
          Abbrechen
        </button>
        <button type="button" className="abk-knopf haupt" disabled={beschaeftigt || gesperrt} onClick={onAkzeptieren} data-testid="abschluss-akzeptieren">
          Akzeptieren
        </button>
      </footer>
    </section>
  );
}

type Antwort = { success?: boolean; error?: string; gebucht?: boolean; offen?: AbschlussAnsicht[] };

export type AbschlussKontext = {
  saveId: string;
  teamId: string;
  controlMode: string | null;
  roomContext: FoundationRoomContext | null | undefined;
};

/** Holt die offene Bestätigung (nach `art` und `id`, ohne beides die erste) und bringt sie zu Ende. `onFertig` lädt den Spielstand neu. */
export function AbschlussKarteLaden({
  kontext,
  art,
  id,
  playerId,
  gesperrt,
  onFertig,
  onWeg,
  ohneKopf,
}: {
  kontext: AbschlussKontext;
  ohneKopf?: boolean;
  art?: AbschlussArt;
  id?: string;
  playerId?: string;
  gesperrt?: boolean;
  onFertig?: (ergebnis: "akzeptiert" | "abgebrochen", ansicht: AbschlussAnsicht) => void;
  /** Es gibt nichts (mehr) zu bestätigen. */
  onWeg?: () => void;
}) {
  const [ansicht, setAnsicht] = useState<AbschlussAnsicht | null>(null);
  const [erledigt, setErledigt] = useState<string | null>(null);
  const [beschaeftigt, setBeschaeftigt] = useState(false);
  const [fehler, setFehler] = useState<string | null>(null);

  const rufe = useCallback(
    async (body: Record<string, unknown>) =>
      postJson<Antwort>(
        "/api/transfermarkt/abschluss",
        schreibKontext({ saveId: kontext.saveId, teamId: kontext.teamId, ...body }, { teamId: kontext.teamId, controlMode: kontext.controlMode, roomContext: kontext.roomContext }),
      ),
    [kontext.saveId, kontext.teamId, kontext.controlMode, kontext.roomContext],
  );
  const passt = useCallback(
    (a: AbschlussAnsicht) => (art == null || a.art === art) && (id == null || a.id === id) && (playerId == null || a.playerId === playerId),
    [art, id, playerId],
  );

  useEffect(() => {
    let weg = false;
    setErledigt(null);
    setFehler(null);
    void rufe({ aktion: "lesen" })
      .then(({ daten }) => {
        if (weg) return;
        const treffer = daten.offen?.find(passt) ?? null;
        setAnsicht(treffer);
        if (!treffer) onWeg?.();
      })
      .catch(() => {
        if (!weg) setFehler("Die Bestätigung ließ sich nicht laden.");
      });
    return () => {
      weg = true;
    };
  }, [rufe, passt]); // eslint-disable-line react-hooks/exhaustive-deps

  async function antworte(aktion: "akzeptieren" | "abbrechen") {
    if (!ansicht) return;
    setBeschaeftigt(true);
    setFehler(null);
    try {
      const { ok, daten } = await rufe({ aktion, art: ansicht.art, id: ansicht.id });
      if (!ok || !daten.success) {
        setFehler(`Das ging nicht: ${angebotGrundText(daten.error)}.`);
        return;
      }
      setErledigt(
        aktion === "abbrechen"
          ? `Abgebrochen. ${ansicht.name} bleibt, wo ${ansicht.rolle === "verkaeufer" ? "er ist" : "er war"}, und es kostet nichts.`
          : daten.gebucht
            ? `Abgemacht. Der Transfer von ${ansicht.name} ist durchgeführt.`
            : `Abgemacht. Der Transfer von ${ansicht.name} ist fest und kommt ${ansicht.wann}.`,
      );
      onFertig?.(aktion === "akzeptieren" ? "akzeptiert" : "abgebrochen", ansicht);
    } catch {
      setFehler("Speichern fehlgeschlagen.");
    } finally {
      setBeschaeftigt(false);
    }
  }

  if (erledigt) {
    return (
      <p className="abk-erledigt" data-testid="abschluss-erledigt">
        {erledigt}
      </p>
    );
  }
  if (!ansicht) return fehler ? <p className="abk-fehler">{fehler}</p> : null;
  return (
    <AbschlussKarte
      ansicht={ansicht}
      beschaeftigt={beschaeftigt}
      fehler={fehler}
      gesperrt={gesperrt}
      ohneKopf={ohneKopf}
      onAkzeptieren={() => void antworte("akzeptieren")}
      onAbbrechen={() => void antworte("abbrechen")}
    />
  );
}
