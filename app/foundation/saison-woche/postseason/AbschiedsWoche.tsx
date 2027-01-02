"use client";

/**
 * POSTSEASON WOCHE 3: ABSCHIEDE (Skizze 5 aus saisonwochen-26-12). Links, wer sein Karriereende erreicht hat (im Winter gemeldet),
 * in der Mitte die auslaufenden Verträge. „Zusagen“ und „Ziehen lassen“ gehen über den vorhandenen Vertragsweg, „Verhandeln“
 * öffnet denselben Verhandlungstisch wie überall.
 */
import { spielerTischAktiv } from "@/lib/contracts/spieler-tisch-stand";
import { useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";

import OptimizedMediaImage from "@/app/foundation/OptimizedMediaImage";
import WochenSeite from "@/app/foundation/saison-woche/WochenSeite";
import type { WochenSeitenProps } from "@/app/foundation/saison-woche/types";
import { Gesicht, sendePostseason } from "@/app/foundation/saison-woche/postseason/postseason-teile";
import { getClassColorClassName } from "@/app/foundation/classVisuals";
import { assistentinPortrait } from "@/lib/assistent/assistentin-portraet";
import { freigabeRueckfrage } from "@/lib/contracts/freigabe-text";
import {
  abschiedsDaten,
  saisonSchicksal,
  type Abschied,
  type VertragsKarte,
} from "@/lib/foundation/saison-woche/postseason-modell";
import type { WochenAufgabe } from "@/lib/foundation/saison-woche/wochen-modell";
import { formatLocalePoints } from "@/lib/foundation/tabs/home-v2-ui-helpers";
import { geldKreislaufFuer } from "@/lib/resolve/geld-kreislauf";
import { pronomen } from "@/lib/text/pronomen";
import { SpielerLink } from "@/components/foundation/broadcast";

const VerlaengerungsTischHost = dynamic(() => import("@/app/foundation/transfermarkt-modern/VerlaengerungsTischHost"), { ssr: false });

type Forderung = { gehalt: number | null; jahre: number | null; token: string | null; moeglich: boolean };

const geld = (x: number) => `${formatLocalePoints(x, 1)} C`;

export default function AbschiedsWoche(kontext: WochenSeitenProps) {
  const { gameState, teamId, saveId, source } = kontext;
  const daten = useMemo(() => abschiedsDaten(gameState, teamId), [gameState, teamId]);
  const offen = daten.vertraege.filter((v) => v.stand === "offen");
  const [forderungen, setForderungen] = useState<Record<string, Forderung>>({});
  const [tisch, setTisch] = useState<VertragsKarte | null>(null);
  const [frage, setFrage] = useState<{ playerId: string; text: string; token: string } | null>(null);
  const [laeuft, setLaeuft] = useState<string | null>(null);
  const [fehler, setFehler] = useState<string | null>(null);
  const [kiFrage, setKiFrage] = useState(false);
  const [kiErgebnis, setKiErgebnis] = useState<string | null>(null);
  const schluessel = offen.map((v) => v.playerId).join(",");

  // Die Forderung je offenem Vertrag: dieselbe Vorschau, die auch gebucht wird.
  useEffect(() => {
    let weg = false;
    void (async () => {
      for (const playerId of schluessel ? schluessel.split(",") : []) {
        const antwort = await sendePostseason(kontext, "/api/contracts/renewal", { playerId, action: "renew", dryRun: true });
        const summary = antwort.daten.summary as
          | {
              ok?: boolean;
              confirmToken?: string;
              moraleAdjustedExpectedSalary?: number | null;
              klausel?: { gehalt: number } | null;
              negotiationPreview?: { expectedSalary: number | null; contractLength: number } | null;
              blockingReasons?: string[];
            }
          | undefined;
        if (weg) return;
        const neg = summary?.negotiationPreview ?? null;
        setForderungen((alt) => ({
          ...alt,
          [playerId]: {
            gehalt: summary?.klausel?.gehalt ?? summary?.moraleAdjustedExpectedSalary ?? neg?.expectedSalary ?? null,
            jahre: neg?.contractLength ?? null,
            token: summary?.confirmToken ?? null,
            moeglich: Boolean(summary?.ok) && (summary?.blockingReasons ?? []).length === 0,
          },
        }));
      }
    })();
    return () => {
      weg = true;
    };
    // `kontext` ist je Render neu; entscheidend ist, welche Verträge offen sind und was der Stand kostet.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [schluessel, saveId, teamId]);

  async function buche(playerId: string, body: Record<string, unknown>) {
    if (laeuft) return;
    setLaeuft(playerId);
    setFehler(null);
    const antwort = await sendePostseason(kontext, "/api/contracts/renewal", { playerId, dryRun: false, ...body });
    await kontext.laden();
    setLaeuft(null);
    setFrage(null);
    if (!antwort.ok) setFehler("Das geht so gerade nicht. Unter „Verhandeln“ steht, woran es liegt.");
  }

  async function kiEntscheidet() {
    if (laeuft) return;
    setLaeuft("ki");
    setFehler(null);
    const antwort = await sendePostseason(kontext, "/api/contracts/ki-uebernimmt", {});
    await kontext.laden();
    setLaeuft(null);
    setKiFrage(false);
    if (!antwort.ok) return setFehler("Das hat gerade nicht geklappt. Du kannst jeden Vertrag selbst entscheiden.");
    const namen = (liste: unknown) => (Array.isArray(liste) ? (liste as string[]).join(", ") : "");
    const { verlaengert, gegangen, offen: nochOffen } = antwort.daten;
    setKiErgebnis(
      [
        namen(verlaengert) && `Verlängert: ${namen(verlaengert)}.`,
        namen(gegangen) && `Ziehen gelassen: ${namen(gegangen)}.`,
        namen(nochOffen) && `Noch bei dir: ${namen(nochOffen)}.`,
      ]
        .filter(Boolean)
        .join(" "),
    );
  }

  async function ziehenLassen(karte: VertragsKarte) {
    if (laeuft) return;
    setLaeuft(karte.playerId);
    setFehler(null);
    const antwort = await sendePostseason(kontext, "/api/contracts/renewal", { playerId: karte.playerId, action: "release", dryRun: true });
    setLaeuft(null);
    const summary = antwort.daten.summary as { ok?: boolean; confirmToken?: string; exitValue?: number | null } | undefined;
    if (!summary?.confirmToken || summary.ok === false) return setFehler("Freigeben geht gerade nicht.");
    const anrede = pronomen(gameState.players.find((p) => p.id === karte.playerId));
    setFrage({
      playerId: karte.playerId,
      token: summary.confirmToken,
      text: freigabeRueckfrage({ name: karte.name, er: anrede.Er, sein: anrede.sein(), betrag: summary.exitValue, geldKreislaufNeu: geldKreislaufFuer(gameState) === "neu" }),
    });
  }

  const aufgaben: WochenAufgabe[] = [
    ...offen.map((v): WochenAufgabe => ({ id: `vertrag-${v.playerId}`, titel: v.name, kurz: v.name, hinweis: "Vertrag läuft aus", stand: "offen", oeffnen: () => setTisch(v) })),
    ...(offen.length === 0 ? [{ id: "vertraege", titel: "Verträge", hinweis: daten.vertraege.length ? "Alles entschieden" : "Keiner läuft aus", stand: "erledigt" as const }] : []),
    ...(daten.abschiede.length ? [{ id: "abschied", titel: "Abschied nehmen", hinweis: daten.abschiede.map((a) => a.name).join(", "), stand: "frei" as const }] : []),
  ];

  const nichtsTun = {
    bild: assistentinPortrait(gameState),
    satz: offen.length
      ? "Ohne deine Entscheidung startet keine neue Saison. Wen du gar nicht magst, lass ziehen."
      : "Dann ist alles geregelt, und wir machen uns an die neue Saison.",
  };

  return (
    <WochenSeite
      kontext={kontext}
      aufgaben={aufgaben}
      fertigHinweis="Danach beginnt die neue Saison"
      nichtsTun={nichtsTun}
      ergebnisse={{ 1: saisonSchicksal(gameState, teamId).titel }}
      bild="/sprites/feier/buehne-liga2.png"
      kiKnopf={offen.length ? { onClick: () => setKiFrage(true), gesperrt: laeuft != null || kiFrage } : null}
      spaltenRaster={daten.abschiede.length ? "minmax(0, 0.8fr) minmax(0, 2fr)" : "minmax(0, 1fr)"}
    >
      {daten.abschiede.length ? <Abschiede kontext={kontext} liste={daten.abschiede} /> : null}
      <section className="dwo-t dpo-vertraege" data-testid="postseason-vertraege">
        <header>
          <h2>{offen.length === 1 ? "Ein Vertrag endet" : offen.length > 1 ? `${offen.length} Verträge enden` : "Verträge"}</h2>
          <small>{daten.abschiede.length ? "" : "Kein Karriereende in deinem Kader"}</small>
        </header>
        {kiFrage && offen.length ? (
          <div className="dpo-ki" data-testid="postseason-ki-frage">
            <p>
              Die KI entscheidet über {offen.length === 1 ? "den offenen Vertrag" : `alle ${offen.length} offenen Verträge`}. Wen sie nicht hält, der geht. Das lässt
              sich nicht zurücknehmen.
            </p>
            <button type="button" className="dwo-haupt" disabled={laeuft != null} onClick={() => void kiEntscheidet()}>
              {laeuft === "ki" ? "Die KI entscheidet …" : "Ja, so machen"}
            </button>
            <button type="button" className="dwo-kn" disabled={laeuft != null} onClick={() => setKiFrage(false)}>
              Doch nicht
            </button>
          </div>
        ) : null}
        {kiErgebnis ? <p className="dpo-ki" role="status">{kiErgebnis}</p> : null}
        {daten.vorvertraege.length ? (
          <p className="dpo-leer" data-testid="postseason-vorvertraege">
            Per Vorvertrag gegangen, ablösefrei: {daten.vorvertraege.map((v) => `${v.name} (zu ${v.klub})`).join(", ")}.
          </p>
        ) : null}
        {daten.vertraege.length === 0 ? (
          <p className="dpo-leer">{daten.vorvertraege.length ? "Sonst läuft kein Vertrag aus." : "Kein Vertrag läuft aus. Dein Kader bleibt zusammen."}</p>
        ) : (
          <ul className="dpo-karten">
            {daten.vertraege.map((v) => {
              const f = forderungen[v.playerId];
              return (
                <li key={v.playerId} className={`is-${v.stand}`} data-testid={`vertrag-${v.playerId}`}>
                  <Gesicht url={v.portraitUrl} name={v.name} playerId={v.playerId} />
                  <div className="dpo-karte">
                    <p className="dpo-karte__kopf">
                      <b><SpielerLink id={v.playerId} als="span">{v.name}</SpielerLink></b>
                      <span className={getClassColorClassName(v.klasse)}>{v.klasse}</span>
                    </p>
                    {v.stand === "verlaengert" ? (
                      <>
                        <em>Bleibt für {geld(v.gehalt)} je Saison</em>
                        {v.vonAssistentin ? <small>Das hat deine Assistentin geregelt.</small> : null}
                        <span className="dpo-marke">
                          Verlängert{v.jahre ? ` um ${v.jahre === 1 ? "eine Saison" : `${v.jahre} Saisons`}` : ""}
                        </span>
                      </>
                    ) : frage?.playerId === v.playerId ? (
                      <>
                        <em>{frage.text}</em>
                        <div className="dpo-wahl">
                          <button type="button" className="dwo-haupt" disabled={laeuft != null} onClick={() => void buche(v.playerId, { action: "release", confirmToken: frage.token })}>
                            Ja, freigeben
                          </button>
                          <button type="button" className="dwo-kn" onClick={() => setFrage(null)}>
                            Doch nicht
                          </button>
                        </div>
                      </>
                    ) : (
                      <>
                        <em>
                          {f?.gehalt != null ? `Will ${geld(f.gehalt)} je Saison${f.jahre ? ` und ${f.jahre === 1 ? "eine Saison" : `${f.jahre} Saisons`}` : ""}` : f ? "Will erst reden" : "Forderung wird geholt …"}
                        </em>
                        <small>Heute {geld(v.gehalt)} je Saison. Geht {pronomen(gameState.players.find((p) => p.id === v.playerId)).er}, gibt es keine Ablöse.</small>
                        <div className="dpo-wahl">
                          {spielerTischAktiv(gameState) ? null : (
                          <button
                            type="button"
                            className="dwo-kn"
                            disabled={laeuft != null || !f?.moeglich || !f.token || f.gehalt == null}
                            onClick={() => void buche(v.playerId, { action: "renew", confirmToken: f!.token })}
                          >
                            {laeuft === v.playerId ? "Bucht …" : f?.gehalt != null && f.moeglich ? `${geld(f.gehalt)} zusagen` : "Zusagen"}
                          </button>
                          )}
                          <button type="button" className="dwo-kn dpo-handeln" disabled={laeuft != null} onClick={() => setTisch(v)}>
                            {spielerTischAktiv(gameState) ? "An den Tisch" : "Verhandeln"}
                          </button>
                          <button type="button" className="dwo-kn" disabled={laeuft != null} onClick={() => void ziehenLassen(v)}>
                            Ziehen lassen
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        {fehler ? <p className="dwo-fehler" role="alert">{fehler}</p> : null}
        <div className="dpo-kader">
          <b>Dein Kader</b>
          <div aria-hidden="true">
            {Array.from({ length: daten.kader.sicher }, (_, i) => (
              <i key={`s${i}`} />
            ))}
            {Array.from({ length: daten.kader.offen }, (_, i) => (
              <i key={`o${i}`} className="is-offen" />
            ))}
          </div>
          <span>
            {daten.kader.sicher} {daten.kader.sicher === 1 ? "ist" : "sind"} sicher dabei
            {daten.kader.offen ? `, ${daten.kader.offen} ${daten.kader.offen === 1 ? "ist" : "sind"} noch offen` : ""}. Mindestens {daten.kader.minimum} müssen es sein.
          </span>
        </div>
      </section>

      {tisch ? (
        <VerlaengerungsTischHost
          subjekt={{ teamId, playerId: tisch.playerId, playerName: tisch.name }}
          gameState={gameState}
          saveId={saveId}
          source={source}
          controlMode="manual"
          roomContext={kontext.roomContext}
          onSchliessen={() => setTisch(null)}
          onAbgeschlossen={async () => {
            setTisch(null);
            await kontext.laden();
          }}
        />
      ) : null}
    </WochenSeite>
  );
}

function Abschiede({ kontext, liste }: { kontext: WochenSeitenProps; liste: Abschied[] }) {
  const { gameState } = kontext;
  const [nr, setNr] = useState(0);
  const [merk, setMerk] = useState<Record<string, "ok" | "fehler">>({});
  const [applaus, setApplaus] = useState<string[]>([]);
  const a = liste[Math.min(nr, liste.length - 1)]!;
  const anrede = pronomen(gameState.players.find((p) => p.id === a.playerId));

  async function merken() {
    const antwort = await sendePostseason(kontext, "/api/scouting/watchlist", { playerId: a.playerId, action: "add", dryRun: false });
    setMerk((m) => ({ ...m, [a.playerId]: antwort.ok ? "ok" : "fehler" }));
    if (antwort.ok) await kontext.laden();
  }

  return (
    <section className="dwo-t dpo-abschied" data-testid="postseason-abschied">
      <header>
        <h2>Danke, <SpielerLink id={a.playerId} als="span">{a.name}</SpielerLink></h2>
        {liste.length > 1 ? (
          <small>
            {liste.map((x, i) => (
              <button key={x.playerId} type="button" aria-pressed={i === nr} onClick={() => setNr(i)}>
                {i + 1}
              </button>
            ))}
          </small>
        ) : null}
      </header>
      <figure className={applaus.includes(a.playerId) ? "is-applaus" : ""}>
        <Gesicht url={a.portraitUrl} name={a.name} playerId={a.playerId} />
        <figcaption>
          <b><SpielerLink id={a.playerId} als="span">{a.name}</SpielerLink></b>
          <span>Karriereende mit {a.alter}, angekündigt im Winter</span>
        </figcaption>
        <OptimizedMediaImage className="dpo-kranz" src="/sprites/feier/lorbeerkranz.png" alt="" fallbackLabel="" loading="eager" />
      </figure>
      <blockquote>{a.satz}</blockquote>
      <ul>
        <li>
          <b>{a.einsaetze}</b> {a.einsaetze === 1 ? "Einsatz" : "Einsätze"} für euch in dieser Saison
        </li>
        <li>
          <b>{a.medaillen}</b> {a.medaillen === 1 ? "Medaille" : "Medaillen"} in {a.saisons || 1} {a.saisons > 1 ? "Saisons" : "Saison"}
        </li>
      </ul>
      <p className="dpo-neu">
        Nächste Saison fängt {anrede.er} noch einmal an: 18 Jahre alt und ohne Klub.
      </p>
      <div className="dpo-tun">
        <button type="button" className="dwo-kn" onClick={() => setApplaus([...applaus, a.playerId])} disabled={applaus.includes(a.playerId)}>
          {applaus.includes(a.playerId) ? "Applaus!" : "Applaus"}
        </button>
        <button type="button" className="dwo-kn" onClick={() => void merken()} disabled={merk[a.playerId] === "ok"}>
          {merk[a.playerId] === "ok" ? "Auf der Merkliste" : "Auf die Merkliste"}
        </button>
      </div>
      {merk[a.playerId] === "fehler" ? <p className="dwo-fehler">Die Merkliste ist voll oder gerade nicht erreichbar.</p> : null}
    </section>
  );
}
