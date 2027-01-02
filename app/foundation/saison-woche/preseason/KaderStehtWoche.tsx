"use client";

/**
 * PRESEASON WOCHE 3: DER KADER STEHT (Skizze saisonwochen-26-12, Bild 2). Kapitän wählen; Dauerkarten, Training und Gesicht
 * des Klubs liegen mit Vorschlag bereit und gelten auch ohne Klick, sobald die Woche endet. Geschrieben wird über die
 * Saisonstart-Wahlen (`saisonstart-wahlen.ts`); danach schließt das Fenster.
 */
import { zusageVerkaufHinweis } from "@/lib/morale/zusage-verkauf";
import { useMemo, useState } from "react";

import OptimizedMediaImage from "@/app/foundation/OptimizedMediaImage";
import type { WochenSeitenProps } from "@/app/foundation/saison-woche/types";
import { useWochenFertig } from "@/app/foundation/saison-woche/use-wochen-fertig";
import WochenSeite from "@/app/foundation/saison-woche/WochenSeite";
import { dauerkartenFuer, holeArenaStand } from "@/lib/arena/arena-stand";
import { DAUERKARTEN_LABEL, DAUERKARTEN_STUFEN } from "@/lib/arena/arena-modell";
import { assistentinPortrait } from "@/lib/assistent/assistentin-portraet";
import { getPlayerPortraitBrowserUrl, getTeamLogoBrowserUrl } from "@/lib/data/mediaAssets";
import { angebotsTischMoeglich, oeffneAngebotsTisch } from "@/lib/foundation/angebots-tisch-ruf";
import type { GameState, Player } from "@/lib/data/olyDataTypes";
import type { WochenAufgabe } from "@/lib/foundation/saison-woche/wochen-modell";
import {
  saisonstartEmpfehlung,
  saisonstartStand,
  saisonstartStandText,
  type SaisonstartEmpfehlung,
  type SaisonstartWahl,
} from "@/lib/foundation/saisonstart-wahlen";
import { angeboteAnVerkaeufer } from "@/lib/market/angebot-lesen";
import { pruefeAushaengeschildWahl } from "@/lib/marketing/marketing-aushaengeschild";
import { gewaehltesAushaengeschild, kiAushaengeschild } from "@/lib/marketing/marketing-kontext";
import { marketingBotschafterKandidaten } from "@/lib/marketing/marketing-team";
import { sponsorZielMitBotschafter } from "@/lib/sponsors/sponsor-topf-buchung";
import { gespeicherterKapitaen, KAPITAEN_AUTO_QUELLE, kapitaensProfilVon, kapitaensVizeVorschlag, kapitaensVorschlag } from "@/lib/morale/kapitaens-binde";
import { wirkZeilen } from "@/lib/morale/kapitaens-ansicht";
import { besteKapitaensWirkung, KAPITAENS_ROLLEN_NAME } from "@/lib/morale/kapitaens-profil-rechner";
import { vz } from "@/lib/morale/kapitaens-moment-text";
import { MARKETING_KONFIG } from "@/lib/marketing/marketing-modell";
import { werbeKurveFuer } from "@/lib/marketing/marketing-regel";
import { readFoundationRoomContextFromLocation, withRoomContextBody } from "@/lib/room/foundation-room-context-client";

import { c } from "./gemeinsam";
import "./preseason.css";
import { SpielerLink, TeamLink } from "@/components/foundation/broadcast";

const OPT = { kaderSteht: true };

const C2 = new Intl.NumberFormat("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
/** Beträge des Werbegelds sind klein (Bruchteile von C): zwei Stellen, sonst sähen alle drei gleich aus. */
const c2 = (wert: number) => `${C2.format(wert)} C`;
const zusatzText = (wert: number) => `${wert < 0 ? "−" : "+"}${c2(Math.abs(wert))} für euch`;

/** Bis zu drei Kandidaten für die Binde: der Vorschlag, sein Vize und der beste Ersatz für den Vorschlag. */
function kandidatenFuerBinde(gameState: GameState, teamId: string): Player[] {
  const erster = kapitaensVorschlag(gameState, teamId);
  if (!erster) return [];
  const zweiter = kapitaensVorschlag(gameState, teamId, { ohneSpielerId: erster.kapitaen.id });
  const gewaehlt = gespeicherterKapitaen(gameState, teamId)?.playerId;
  const gewaehltSpieler = gewaehlt ? gameState.players.find((p) => p.id === gewaehlt) : null;
  const liste = [erster.kapitaen, erster.vize, zweiter?.kapitaen, zweiter?.vize].filter((p): p is Player => Boolean(p));
  const drei = [...new Map(liste.map((p) => [p.id, p])).values()].slice(0, 3);
  // Wer die Binde hat, steht immer unter den dreien, sonst wäre keine Karte markiert.
  if (gewaehltSpieler && !drei.some((p) => p.id === gewaehltSpieler.id)) drei.splice(Math.min(drei.length, 2), 1, gewaehltSpieler);
  return drei;
}

export default function KaderStehtWoche(props: WochenSeitenProps) {
  const { gameState, teamId, saveId, source, roomContext, laden, halt, aktionen, oeffne } = props;
  const [laeuft, setLaeuft] = useState(false);
  const [meldung, setMeldung] = useState<string | null>(null);
  const fertig = useWochenFertig({ saveId, teamId, source, laden });

  const stand = (art: SaisonstartWahl) => saisonstartStand(gameState, teamId, art, OPT);
  const binde = stand("kapitaen");
  const karten = useMemo(() => kandidatenFuerBinde(gameState, teamId), [gameState, teamId]);
  const vorschlag = useMemo(() => kapitaensVorschlag(gameState, teamId), [gameState, teamId]);
  const eigeneWahl = gespeicherterKapitaen(gameState, teamId);
  // Solange die Wahl offen ist, zählt nur eine eigene (nicht der automatisch eingetragene Vorschlag); sonst steht fest, wer sie trägt.
  const gewaehlt = eigeneWahl && (binde !== "offen" || eigeneWahl.source !== KAPITAEN_AUTO_QUELLE) ? eigeneWahl.playerId : null;
  const dauerkarte = holeArenaStand(gameState, teamId).dauerkarten;
  const kartenVorschlag = saisonstartEmpfehlung(gameState, teamId, "dauerkarten");
  const gesichtWahl = gewaehltesAushaengeschild(gameState, teamId)?.playerId ?? null;
  const gesichtTipp = kiAushaengeschild(gameState, teamId);
  // Dieselbe Prüfung wie der Server: was er ablehnen würde, ist nicht anklickbar.
  const gesichtSperre = pruefeAushaengeschildWahl(gameState, teamId, null);
  const gesichter = useMemo(() => {
    const alle = marketingBotschafterKandidaten(gameState, teamId);
    return [...alle].sort((a, b) => Number(b.playerId === gesichtTipp) - Number(a.playerId === gesichtTipp) || b.zusatz - a.zusatz).slice(0, 3);
  }, [gameState, teamId, gesichtTipp]);
  // Die Zahl eines Sponsorziels „Markenbotschafter auf Platz X“ hängt an der Wahl: sie steht vor dem Klick bei jedem Kandidaten.
  const gesichtZiele = useMemo(
    () => new Map(gesichter.map((k) => [k.playerId, sponsorZielMitBotschafter(gameState, teamId, k.playerId)?.dann ?? null])),
    [gameState, teamId, gesichter],
  );
  const zeigtZiel = [...gesichtZiele.values()].some((z) => z != null);
  const spielerVon = useMemo(() => new Map(gameState.players.map((p) => [p.id, p])), [gameState.players]);
  const portraet = (id: string) => {
    const p = spielerVon.get(id);
    return getPlayerPortraitBrowserUrl(id, p?.portraitUrl, p?.portraitPath);
  };

  const angebot = angeboteAnVerkaeufer(gameState, teamId)
    .filter((a) => a.status === "offen")
    .sort((a, b) => b.betrag - a.betrag)[0] ?? null;

  const schreibe = async (empfehlung: SaisonstartEmpfehlung) => {
    setLaeuft(true);
    setMeldung(null);
    const antwort = await aktionen.saisonstart(empfehlung, teamId);
    if (!antwort.ok) setMeldung(antwort.meldung || "Das hat nicht geklappt.");
    setLaeuft(false);
    return antwort.ok;
  };

  const post = async (url: string, body: Record<string, unknown>) => {
    const antwort = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(withRoomContextBody({ saveId, teamId, activeManagerTeamId: teamId, source, ...body }, roomContext ?? readFoundationRoomContextFromLocation())),
    });
    return antwort.ok;
  };

  /** Liegengebliebene Vorschläge übernehmen, damit nach der Woche nichts davon noch einmal gefragt wird. */
  // Das Training (01.01.) nimmt nur „Die KI soll das machen“ mit: sonst legt es der Mensch auf der Trainingsseite fest.
  const uebernimm = async (mitTraining = false) => {
    const arten: SaisonstartWahl[] = ["kapitaen", "dauerkarten", "botschafter", "werbesatz", "praemien"];
    if (mitTraining) arten.push("training");
    for (const art of arten) {
      if (stand(art) !== "offen") continue;
      const empfehlung = saisonstartEmpfehlung(gameState, teamId, art);
      if (empfehlung && !(await schreibe(empfehlung))) return false;
    }
    return true;
  };

  // Was „Alle Vorschläge übernehmen“ jetzt setzen würde (Hover am Knopf).
  const namen: Partial<Record<SaisonstartWahl, string>> = { kapitaen: "Kapitän", dauerkarten: "Dauerkarten", botschafter: "Markenbotschafter (bis Saisonende)", werbesatz: "Werbesatz", praemien: "Prämien" };
  const uebernimmtText = (Object.keys(namen) as SaisonstartWahl[]).filter((art) => stand(art) === "offen").map((art) => namen[art]).join(", ");

  const bindeOffen = binde === "offen" && karten.length > 0;
  const trainingStand = stand("training");
  const trainingOffen = trainingStand === "offen";
  const zumTraining = () => oeffne.ansicht("trainingCompact");
  const vereinArten: SaisonstartWahl[] = ["dauerkarten", "botschafter"];
  const vereinStaende = vereinArten.map(stand);
  const aufgaben: WochenAufgabe[] = [
    {
      id: "kapitaen",
      titel: "Kapitän",
      hinweis: bindeOffen && vorschlag ? `Vorschlag: ${vorschlag.kapitaen.name}` : saisonstartStandText(gameState, teamId, "kapitaen"),
      stand: bindeOffen ? "offen" : "erledigt",
      kurz: "Kapitän",
      oeffnen: () => document.querySelector<HTMLButtonElement>("#dpre-binde button")?.focus(),
    },
    ...(trainingStand === "entfaellt"
      ? []
      : [
          {
            id: "training",
            titel: "Training",
            hinweis: trainingOffen ? "Härte und Ziel festlegen" : "steht",
            stand: trainingOffen ? ("offen" as const) : ("erledigt" as const),
            kurz: "Training",
            knopf: "Weiter: Training",
            status: "Training noch nicht festgelegt",
            oeffnen: zumTraining,
          },
        ]),
    {
      id: "verein",
      titel: "Dauerkarten, Gesicht",
      hinweis: vereinStaende.includes("offen") ? "Vorschläge liegen bereit" : "steht",
      stand: vereinStaende.includes("offen") ? "frei" : "erledigt",
    },
  ];

  const bieter = angebot?.kaeuferTeamId ? gameState.teams.find((t) => t.teamId === angebot.kaeuferTeamId) : null;
  const angebotName = angebot ? (spielerVon.get(angebot.playerId)?.name ?? "deinen Spieler") : "";
  const antworte = async (aktion: "annehmen" | "ablehnen") => {
    if (!angebot) return;
    setLaeuft(true);
    setMeldung(null);
    if (!(await post("/api/transfermarkt/angebote", { angebotId: angebot.id, aktion }))) setMeldung("Das hat nicht geklappt.");
    await laden();
    setLaeuft(false);
  };

  const vizeName = gewaehlt
    ? gespeicherterKapitaen(gameState, teamId)?.vizePlayerName
    : vorschlag
      ? kapitaensVizeVorschlag(gameState, teamId, vorschlag.kapitaen.id)?.name
      : null;
  const vizeSpieler = vizeName ? gameState.rosters.filter((r) => r.teamId === teamId).map((r) => spielerVon.get(r.playerId)).find((p) => p?.name === vizeName) ?? null : null;
  const vizeBeste = vizeSpieler ? besteKapitaensWirkung(kapitaensProfilVon(gameState, teamId, vizeSpieler)) : null;
  const werbeStar = werbeKurveFuer(gameState) === "star";
  const vizeZusatz = vizeBeste && vizeBeste.stufe > 0 ? wirkZeilen(kapitaensProfilVon(gameState, teamId, vizeSpieler!), { werbeStar }).find((z) => z.key === vizeBeste.key)?.name : null;

  return (
    <WochenSeite
      kontext={props}
      aufgaben={aufgaben}
      fertigHinweis="das Fenster schließt, dann Spieltag 1"
      nichtsTun={{
        bild: assistentinPortrait(gameState),
        satz: `Dauerkarten und Gesicht: dann gelten meine Vorschläge.${angebot ? ` ${angebotName} bleibt bei uns.` : ""}`,
      }}
      vorFertig={() => uebernimm()}
      kiKnopf={
        bindeOffen || trainingOffen
          ? {
              onClick: () =>
                void (async () => {
                  if (await uebernimm(true)) await fertig.melde(halt.woche.nr, true);
                })(),
              gesperrt: laeuft || fertig.laeuft,
              satz: trainingOffen ? "Dann bleibt auch das Training, wie es ist." : undefined,
            }
          : null
      }
      spaltenRaster="minmax(0, 1fr)"
      spalte={
        angebot ? (
          <section className="dpre-letzte">
            <h3>Letzte Gelegenheit</h3>
            <div className="dpre-letzte__kopf">
              <SpielerLink id={angebot.playerId} als="span" className="durch-link"><OptimizedMediaImage className="dpre-mini" src={portraet(angebot.playerId)} alt="" fallbackLabel="" /></SpielerLink>
              <div>
                <b>
                  {bieter ? (
                    <>
                      <TeamLink id={bieter.teamId} als="span" className="durch-link"><OptimizedMediaImage className="dpre-logo" src={getTeamLogoBrowserUrl(bieter.teamId, bieter.logoPath)} alt="" fallbackLabel="" /></TeamLink> <TeamLink id={bieter.teamId} als="span">{bieter.name}</TeamLink>
                    </>
                  ) : (
                    "Ein Klub von außen"
                  )}{" "}
                  bietet {c(angebot.betrag)} für {angebotName}
                </b>
                <small>Danach ist das Fenster bis zum Winter zu.</small>
                {zusageVerkaufHinweis(gameState, teamId, angebot.playerId) ? <small data-testid="dpre-zusage">{zusageVerkaufHinweis(gameState, teamId, angebot.playerId)}</small> : null}
              </div>
            </div>
            <div className="dpre-knoepfe is-reihe">
              <button type="button" className="dwo-kn" disabled={laeuft} onClick={() => void antworte("annehmen")}>
                Annehmen
              </button>
              <button type="button" className="dwo-kn" disabled={laeuft} onClick={() => (angebotsTischMoeglich(gameState, { angebotId: angebot.id }) ? oeffneAngebotsTisch({ angebotId: angebot.id }) : oeffne.ansicht("inboxV2"))}>
                Verhandeln
              </button>
              <button type="button" className="dwo-kn" disabled={laeuft} onClick={() => void antworte("ablehnen")}>
                Absagen
              </button>
            </div>
          </section>
        ) : null
      }
    >
      <div className="dpre-kaderraster">
        <section className="dwo-t dpre-binde" id="dpre-binde" data-testid="preseason-binde">
          <header>
            <h2>Wer trägt die Binde?</h2>
            <small>
              gilt für die ganze Saison · Stufe −2 bis +5 = Attribute + Rolle + Wesenszüge{vizeName ? ` · Vize wird ${vizeName}${vizeZusatz ? ` und gibt ${vizeZusatz} ${vz(vizeBeste!.stufe / 2)} dazu` : ""}` : ""}
            </small>
          </header>
          <div className="dpre-captains">
            {karten.map((spieler) => {
              const profil = kapitaensProfilVon(gameState, teamId, spieler);
              const zeilen = wirkZeilen(profil, { werbeStar });
              return (
                <button
                  key={spieler.id}
                  type="button"
                  className={`dpre-captain${gewaehlt === spieler.id ? " is-gewaehlt" : ""}`}
                  disabled={laeuft || binde === "entfaellt"}
                  onClick={() =>
                    void schreibe({
                      art: "kapitaen",
                      kapitaenId: spieler.id,
                      vizeId: kapitaensVizeVorschlag(gameState, teamId, spieler.id)?.id ?? null,
                      kurz: spieler.name,
                      grund: "",
                    })
                  }
                >
                  <SpielerLink id={spieler.id} als="span" className="durch-link"><OptimizedMediaImage className="dpre-portrait" src={portraet(spieler.id)} alt={spieler.name} fallbackLabel={spieler.name} /></SpielerLink>
                  <span className="dpre-captain__wer">
                    {gewaehlt === spieler.id ? <em>✓ Kapitän</em> : vorschlag?.kapitaen.id === spieler.id ? <em>Vorschlag</em> : null}
                    <b><SpielerLink id={spieler.id} als="span">{spieler.name}</SpielerLink></b>
                    <small>{KAPITAENS_ROLLEN_NAME[profil.rolle]} · Summe {vz(profil.summe)}</small>
                  </span>
                  <span className="dpre-captain__werte">
                    {zeilen.map((z) => (
                      <span key={z.key} className="dpre-wirkung">
                        <i className={`is-${z.ton}`}>{vz(z.stufe)}</i>
                        <span>
                          <strong>{z.name}</strong> {z.text}
                          <small>{z.herleitung}</small>
                        </span>
                      </span>
                    ))}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        <div className="dpre-drei-kaesten">
          <section className="dwo-t" data-testid="preseason-dauerkarten">
            <header>
              <h2>Dauerkarten</h2>
            </header>
            {stand("dauerkarten") === "entfaellt" ? (
              <p className="dpre-fertig">Diese Saison ohne Dauerkarten-Wahl.</p>
            ) : (
              <>
                <div className="dpre-wahlreihe">
                  {DAUERKARTEN_STUFEN.map((stufe) => (
                    <button
                      key={stufe}
                      type="button"
                      aria-pressed={dauerkarte?.stufe === stufe}
                      className={!dauerkarte && kartenVorschlag?.art === "dauerkarten" && kartenVorschlag.stufe === stufe ? "is-tipp" : undefined}
                      disabled={laeuft}
                      onClick={() => void schreibe({ art: "dauerkarten", stufe, kurz: DAUERKARTEN_LABEL[stufe], grund: "" })}
                    >
                      <b>{DAUERKARTEN_LABEL[stufe]}</b>
                      <small>+{c(dauerkartenFuer(gameState, teamId, stufe).geld)} sofort</small>
                    </button>
                  ))}
                </div>
                <p className="dpre-hinweis">Plätze, die vorab weggehen. Geld sofort, dafür weniger an der Tageskasse.</p>
              </>
            )}
          </section>

          <section className="dwo-t" data-testid="preseason-training">
            <header>
              <h2>Training</h2>
            </header>
            {trainingStand === "entfaellt" ? (
              <p className="dpre-fertig">Das Training regelt deine Assistentin.</p>
            ) : (
              <>
                <p className="dpre-training-stand">{saisonstartStandText(gameState, teamId, "training")}</p>
                <button type="button" className={`dwo-kn dpre-training-knopf${trainingOffen ? " is-offen" : ""}`} onClick={zumTraining} data-testid="preseason-zum-training">
                  {trainingOffen ? "Training festlegen" : "Training ändern"}
                </button>
                <p className="dpre-hinweis">Härte und Ziel je Spieler. Ohne dein Ziel wählt deine Assistentin eins.</p>
              </>
            )}
          </section>

          <section className="dwo-t" data-testid="preseason-gesicht">
            <header>
              <h2>Gesicht des Klubs</h2>
            </header>
            {stand("botschafter") === "entfaellt" || !gesichter.length ? (
              <p className="dpre-fertig">Diese Saison ohne Wahl.</p>
            ) : (
              <>
                <div className="dpre-gesichter">
                  {gesichter.map((k) => (
                    <button
                      key={k.playerId}
                      type="button"
                      aria-pressed={gesichtWahl === k.playerId}
                      className={!gesichtWahl && gesichtTipp === k.playerId ? "is-tipp" : undefined}
                      disabled={laeuft || !gesichtSperre.ok}
                      onClick={() => void schreibe({ art: "botschafter", playerId: k.playerId, kurz: spielerVon.get(k.playerId)?.name ?? "", grund: "" })}
                    >
                      <SpielerLink id={k.playerId} als="span" className="durch-link"><OptimizedMediaImage className="dpre-portrait" src={portraet(k.playerId)} alt="" fallbackLabel="" /></SpielerLink>
                      <b><SpielerLink id={k.playerId} als="span">{spielerVon.get(k.playerId)?.name ?? k.playerId}</SpielerLink></b>
                      <strong>{zusatzText(k.zusatz)}</strong>
                      <small>
                        Werbegeld {c2(k.jetzt.werbegeld)} → {c2(k.alsGesicht.werbegeld)}
                      </small>
                      <small>
                        Verein {c2(k.jetzt.ansTeam)} → {c2(k.alsGesicht.ansTeam)}
                      </small>
                      {gesichtZiele.get(k.playerId) != null ? <small>Ziel Platz {gesichtZiele.get(k.playerId)}</small> : null}
                    </button>
                  ))}
                </div>
                <p className="dpre-hinweis">
                  {gesichtSperre.ok ? (zeigtZiel ? "Sponsorziel: Euer Gesicht muss diesen Platz unter allen Spielern eurer Liga erreichen, gezählt nach PP der Saison." : `Sein Werbegeld +${Math.round((MARKETING_KONFIG.gesichtWerbeFaktor - 1) * 100)} %${werbeStar ? "" : `, Vereins-Anteil +${MARKETING_KONFIG.gesichtAnteilPunkte} Punkte`}, je Saison. Zweimal dasselbe Gesicht: Fans mögen seine Klasse.${werbeStar ? " Der Kapitän bringt kein Geld dazu." : " Die Strahlkraft des Kapitäns ändert auch seinen Anteil."}`) : gesichtSperre.reason === "gesperrt" ? "Steht bis Saisonende fest." : gesichtSperre.meldung}
                </p>
              </>
            )}
          </section>
        </div>

        <footer className="dpre-fuss">
          <span>
            Werbegeld: {saisonstartStandText(gameState, teamId, "werbesatz")}. Prämien: {saisonstartStandText(gameState, teamId, "praemien")}.
          </span>
          <button type="button" className="dwo-kn" onClick={() => aktionen.saisonstartSelbst("werbesatz")}>
            Ändern
          </button>
          <button type="button" className="dwo-kn dpre-alle" title={uebernimmtText ? `Übernimmt: ${uebernimmtText}.` : undefined} disabled={laeuft} onClick={() => void uebernimm()}>
            Alle Vorschläge übernehmen
          </button>
        </footer>
        {meldung ? <p className="dwo-fehler">{meldung}</p> : null}
      </div>
    </WochenSeite>
  );
}
