"use client";

/**
 * PRESEASON WOCHE 2: DER GROSSE MARKT (Skizze saisonwochen-26-12, Bild 1). Links das Angebot für einen eigenen Spieler (das
 * nächste rückt nach), in der Mitte drei Spieler, die passen. Angenommen und abgesagt wird über `/api/transfermarkt/angebote`;
 * verhandelt wird dort, wo das Spiel heute verhandelt (Postfach bzw. Angebot im Markt). Die KI-Klubs kaufen erst danach.
 */
import { useMemo, useState } from "react";

import OptimizedMediaImage from "@/app/foundation/OptimizedMediaImage";
import { getClassColorClassName } from "@/app/foundation/classVisuals";
import { kandidatSpanne } from "@/app/foundation/shared/mein-kader-daten";
import { useMarktFeed } from "@/app/foundation/transfermarkt-modern/tm-daten";
import { gehaltSpanneText, mwSpanneText } from "@/app/foundation/transfermarkt-modern/tm-format";
import { abloeseFuerKauf } from "@/app/foundation/transfermarkt-modern/tm-team";
import type { WochenSeitenProps } from "@/app/foundation/saison-woche/types";
import { useWochenFertig } from "@/app/foundation/saison-woche/use-wochen-fertig";
import WochenSeite from "@/app/foundation/saison-woche/WochenSeite";
import { assistentinPortrait } from "@/lib/assistent/assistentin-portraet";
import { getPlayerPortraitBrowserUrl, getTeamLogoBrowserUrl } from "@/lib/data/mediaAssets";
import type { GameState } from "@/lib/data/olyDataTypes";
import { berechneVorstandBudgetStand } from "@/lib/finance/vorstand-budgetfreigabe";
import type { WochenAufgabe } from "@/lib/foundation/saison-woche/wochen-modell";
import { angeboteAnVerkaeufer } from "@/lib/market/angebot-lesen";
import { baueLigaStaerken, bereiteTeamVor, wirkungMitKandidat } from "@/lib/market/transfermarkt-kaderstaerke";
import { baueSpielerSicht } from "@/lib/market/transfermarkt-sicht";
import { officialDisciplineWeightOrder } from "@/lib/player-generator/official-discipline-weights";
import { kaderGrenzenFuer } from "@/lib/resolve/kader-regel";
import { readFoundationRoomContextFromLocation, withRoomContextBody } from "@/lib/room/foundation-room-context-client";
import { getLeagueOf, getLeagueTeamIds } from "@/lib/season/league-split";

import { abgegeben, c } from "./gemeinsam";
import "./preseason.css";

const DISZIPLINEN = [...officialDisciplineWeightOrder] as string[];

/** Was der Vorstand für Neue freigibt (ohne Sperre, etwa in Saison 1: die Kasse). */
function freiFuerNeue(gameState: GameState, teamId: string) {
  const stand = berechneVorstandBudgetStand(gameState, teamId);
  const kasse = gameState.teams.find((t) => t.teamId === teamId)?.cash ?? 0;
  return { frei: stand.gedeckelt ? stand.investition.frei : kasse, erloesFrei: stand.gedeckelt ? stand.erloesFrei : 1 };
}

export default function GrosserMarktWoche(props: WochenSeitenProps) {
  const { gameState, teamId, saveId, source, roomContext, laden, halt, aktionen, oeffne } = props;
  const [laeuft, setLaeuft] = useState(false);
  const [meldung, setMeldung] = useState<string | null>(null);
  const [neuLaden, setNeuLaden] = useState(0);
  const fertig = useWochenFertig({ saveId, teamId, source, laden });
  const feed = useMarktFeed({ saveId, seasonId: gameState.season.id, teamId, source, bereit: true, suche: "", neuLaden, roomContext });

  const saison1 = /season[-_\s]*1\b/i.test(`${gameState.season.id} ${gameState.season.name ?? ""}`);
  const spielerVon = useMemo(() => new Map(gameState.players.map((p) => [p.id, p])), [gameState.players]);
  const teamVon = useMemo(() => new Map(gameState.teams.map((t) => [t.teamId, t])), [gameState.teams]);
  const meinKader = useMemo(() => new Set(gameState.rosters.filter((r) => r.teamId === teamId).map((r) => r.playerId)), [gameState.rosters, teamId]);
  const { frei, erloesFrei } = useMemo(() => freiFuerNeue(gameState, teamId), [gameState, teamId]);
  const angebote = angeboteAnVerkaeufer(gameState, teamId)
    .filter((a) => a.status === "offen")
    .sort((a, b) => b.betrag - a.betrag);
  const angebot = angebote[0] ?? null;
  const grenzen = kaderGrenzenFuer(gameState);
  const platz = grenzen.maximum - meinKader.size;

  const kandidaten = useMemo(() => {
    const spieler = gameState.rosters.map((r) => ({ playerId: r.playerId, teamId: r.teamId, ratings: spielerVon.get(r.playerId)?.disciplineRatings ?? {} }));
    const liga = getLeagueOf(gameState, teamId);
    const teamIds = liga ? getLeagueTeamIds(gameState, liga) : gameState.teams.map((t) => t.teamId);
    const staerken = baueLigaStaerken({ spieler, teamIds, disziplinIds: DISZIPLINEN });
    const vorbereitung = bereiteTeamVor({ spieler, staerken, teamId, disziplinIds: DISZIPLINEN });
    return feed.items
      .flatMap((item) => {
        const preis = abloeseFuerKauf(item);
        if (meinKader.has(item.playerId) || preis == null || preis > frei) return [];
        const sicht = baueSpielerSicht(item);
        const wirkungen = DISZIPLINEN.map((d) => wirkungMitKandidat(vorbereitung, d, kandidatSpanne(sicht, d)));
        // Vorsichtig gerechnet: die Mitte aus bestem und schlechtestem Rang, sonst gewinnt die Unschärfe.
        const sprung = wirkungen.map((w) => ({ w, plaetze: w.vorher - Math.round((w.nachherBest + w.nachherSchlecht) / 2) }));
        const gewinn = sprung.reduce((summe, s) => summe + Math.max(0, s.plaetze), 0);
        if (gewinn <= 0) return [];
        const bester = [...sprung].sort((a, b) => b.plaetze - a.plaetze)[0]!;
        return [{ item, preis, gewinn, bester, anzahl: sprung.filter((s) => s.plaetze > 0).length }];
      })
      .sort((a, b) => b.gewinn - a.gewinn)
      .slice(0, 3);
  }, [feed.items, gameState, teamId, frei, meinKader, spielerVon]);

  const antworte = async (angebotId: string, aktion: "annehmen" | "ablehnen") => {
    setLaeuft(true);
    setMeldung(null);
    try {
      const antwort = await fetch("/api/transfermarkt/angebote", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          withRoomContextBody({ saveId, teamId, activeManagerTeamId: teamId, angebotId, aktion }, roomContext ?? readFoundationRoomContextFromLocation()),
        ),
      });
      const daten = (await antwort.json().catch(() => ({}))) as { success?: boolean; error?: string; meldung?: string };
      await laden();
      setNeuLaden((n) => n + 1);
      if (!antwort.ok || daten.success === false) setMeldung(daten.meldung ?? "Das hat nicht geklappt.");
    } catch {
      setMeldung("Keine Verbindung zum Server.");
    } finally {
      setLaeuft(false);
    }
  };

  const angeboteSpieler = angebot ? spielerVon.get(angebot.playerId) : null;
  const bieter = angebot?.kaeuferTeamId ? teamVon.get(angebot.kaeuferTeamId) : null;
  const zumFertig = () => void fertig.melde(halt.woche.nr, true);

  const zeige = (id: string) => () => {
    document.getElementById(id)?.querySelector<HTMLButtonElement>("button")?.focus();
  };
  const aufgaben: WochenAufgabe[] = [
    {
      id: "angebot",
      titel: angebot ? `Angebot für ${angeboteSpieler?.name ?? "deinen Spieler"}` : "Angebote",
      hinweis: angebot ? (angebote.length > 1 ? `${angebote.length} offen` : "offen") : "keines offen",
      stand: angebot ? (abgegeben(props, "transfers") ? "frei" : "offen") : "erledigt",
      kurz: "Angebot",
      oeffnen: zeige("dpre-angebot"),
    },
    { id: "einkaufen", titel: "Einkaufen", hinweis: "so viel du willst, auch nichts", stand: "frei" },
  ];

  const bleibt = angebot ? `${angeboteSpieler?.name ?? "Er"} bleibt, bis du antwortest. ` : "";

  return (
    <WochenSeite
      kontext={props}
      aufgaben={aufgaben}
      fertigHinweis={saison1 ? "dann beginnt Woche 3" : "dann kaufen die anderen Klubs ein"}
      nichtsTun={{ bild: assistentinPortrait(gameState), satz: `${bleibt}Kaufen tue ich ohne dich nichts.` }}
      kiKnopf={{ label: "Die KI soll das machen", onClick: zumFertig, gesperrt: laeuft || fertig.laeuft }}
      spaltenRaster="minmax(0, 1fr) minmax(0, 2.1fr)"
      spalte={
        <section className="dpre-kader">
          <h3>Dein Kader</h3>
          <div className="dpre-balken" aria-hidden="true">
            {Array.from({ length: grenzen.maximum }, (_, i) => (
              <i key={i} data-voll={i < meinKader.size ? "" : undefined} />
            ))}
          </div>
          <small>
            {meinKader.size} Spieler, {platz > 0 ? `Platz für ${platz}` : "voll"}
          </small>
        </section>
      }
    >
      <section className="dwo-t dpre-angebot" id="dpre-angebot" data-testid="preseason-angebot">
        <header>
          <h2>{angebot ? `Sie wollen ${angeboteSpieler?.name ?? "einen Spieler"}` : "Niemand will deine Leute"}</h2>
        </header>
        {angebot && angeboteSpieler ? (
          <>
            <button type="button" className="dpre-gross" onClick={() => oeffne.spieler(angebot.playerId)}>
              <OptimizedMediaImage
                className="dpre-portrait"
                src={getPlayerPortraitBrowserUrl(angebot.playerId, angeboteSpieler.portraitUrl, angeboteSpieler.portraitPath)}
                alt={angeboteSpieler.name}
                fallbackLabel={angeboteSpieler.name}
              />
              <span className={getClassColorClassName(angeboteSpieler.className)}>{angeboteSpieler.className}</span>
            </button>
            <div className="dpre-bieter">
              {bieter ? <OptimizedMediaImage className="dpre-logo" src={getTeamLogoBrowserUrl(bieter.teamId, bieter.logoPath)} alt="" fallbackLabel="" /> : null}
              <p>
                <b>{bieter?.name ?? "Ein Klub von außen"}</b> bietet <strong>{c(angebot.betrag)}</strong>
              </p>
            </div>
            <div className="dpre-knoepfe">
              <button type="button" className="dwo-haupt" disabled={laeuft} onClick={() => void antworte(angebot.id, "annehmen")}>
                {c(angebot.betrag)} annehmen
              </button>
              <button type="button" className="dwo-kn" disabled={laeuft} onClick={() => oeffne.ansicht("inboxV2")}>
                Verhandeln
              </button>
              <button type="button" className="dwo-kn" disabled={laeuft} onClick={() => void antworte(angebot.id, "ablehnen")}>
                Absagen
              </button>
            </div>
            <p className="dpre-hinweis">
              Gehst du mit, hast du für Neue bis zu <b>{c(frei + angebot.betrag * erloesFrei)}</b> statt {c(frei)}.
            </p>
            {angebote.length > 1 ? <p className="dpre-hinweis">Danach wartet noch {angebote.length === 2 ? "ein Angebot" : `${angebote.length - 1} Angebote`}.</p> : null}
          </>
        ) : (
          <p className="dpre-fertig">Falls doch jemand anfragt, steht es hier.</p>
        )}
        {meldung ? <p className="dwo-fehler">{meldung}</p> : null}
      </section>

      <section className="dwo-t dpre-kandidaten" data-testid="preseason-kandidaten">
        <header>
          <h2>{saison1 ? "Die letzten Transfers" : "Drei, die uns helfen"}</h2>
          <small>
            Vorschlag deiner Assistentin · Für Neue frei <b>{c(frei)}</b>
          </small>
        </header>
        {kandidaten.length ? (
          <div className="dpre-drei">
            {kandidaten.map(({ item, preis, bester, anzahl }) => (
              <article key={item.playerId}>
                <button type="button" className="dpre-gross" onClick={() => oeffne.spieler(item.playerId)}>
                  <OptimizedMediaImage
                    className="dpre-portrait"
                    src={getPlayerPortraitBrowserUrl(item.playerId, item.portraitUrl, spielerVon.get(item.playerId)?.portraitPath)}
                    alt={item.name}
                    fallbackLabel={item.name}
                  />
                </button>
                <h3>{item.name}</h3>
                <span className={getClassColorClassName(item.className)}>{item.className}</span>
                <p className="dpre-preis">
                  <span>{item.transferliste ? "Steht auf der Liste" : preis === 0 ? "Ohne Klub, keine Ablöse" : "Ohne Klub, verlangt"}</span>
                  <b>{c(preis)}</b>
                </p>
                <p className="dpre-rang">
                  <span>Euer Rang {gameState.disciplines.find((d) => d.id === bester.w.disziplinId)?.name ?? bester.w.disziplinId}</span>
                  <b>
                    {bester.w.vorher}. → <em>{bester.w.nachherBest === bester.w.nachherSchlecht ? `${bester.w.nachherBest}.` : `${bester.w.nachherBest}. bis ${bester.w.nachherSchlecht}.`}</em>
                  </b>
                </p>
                <small>
                  {anzahl === 1 ? "hebt eine Disziplin" : `hebt ${anzahl} Disziplinen`} · Marktwert {mwSpanneText(item.marketValue, item.marktwertSpanne)}
                </small>
                <button type="button" className="dwo-haupt" onClick={() => aktionen.kaufAngebot(item.playerId)}>
                  Angebot machen
                </button>
                <small className="dpre-gehalt">
                  {item.salary != null ? (
                    <>
                      Will <b>{gehaltSpanneText(item.salary, item.gehaltSpanne)} C</b> Gehalt je Saison
                    </>
                  ) : null}
                  {preis > 0 ? ` · Kasse danach ${c((teamVon.get(teamId)?.cash ?? 0) - preis)}` : null}
                </small>
              </article>
            ))}
          </div>
        ) : (
          <p className="dpre-fertig">
            {feed.busy ? "Ich sehe mich um …" : feed.fehler ? "Die Liste lädt gerade nicht." : `Mit ${c(frei)} finde ich niemanden, der uns hörbar stärkt.`}
          </p>
        )}
        <div className="dpre-mehr">
          <button type="button" className="dwo-kn" onClick={() => oeffne.ansicht("marketV2")}>
            Ganzer Markt
          </button>
          <button type="button" className="dwo-kn" onClick={() => oeffne.ansicht("teams")}>
            Eigenen Spieler anbieten
          </button>
          <small>nur wenn du stöbern willst</small>
        </div>
      </section>
    </WochenSeite>
  );
}
