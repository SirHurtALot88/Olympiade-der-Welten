"use client";

/**
 * NACH DER DRITTEN WOCHE: die neue Saison anlegen. Zwei vorhandene Schritte hintereinander, dieselben wie auf der
 * Saisonende-Seite: erst das Transferfenster zum Saisonwechsel öffnen (läuft im Hintergrund), dann „Neue Saison starten“.
 */
import { useEffect, useState, useSyncExternalStore } from "react";

import OptimizedMediaImage from "@/app/foundation/OptimizedMediaImage";
import type { WochenSeitenProps } from "@/app/foundation/saison-woche/types";
import { sendePostseason } from "@/app/foundation/saison-woche/postseason/postseason-teile";
import "@/app/foundation/saison-woche/saison-woche.css";
import "@/app/foundation/saison-woche/postseason/postseason.css";
import { getTeamLogoBrowserUrl } from "@/lib/data/mediaAssets";
import { offeneVertragsentscheidungen } from "@/lib/contracts/vertragsentscheidung";
import { setWochenKopf } from "@/lib/foundation/saison-woche/wochen-kopf-store";
import { transferWechselAktiv } from "@/lib/market/transfer-wechsel-fenster";
import { LAEUFT_SCHON } from "@/lib/season/laufende-laeufe";
import { TeamLink } from "@/components/foundation/broadcast";

const WARTEN_MS = 4000;

type Stand = { art: "bereit" } | { art: "fenster"; anteil: number } | { art: "saison" } | { art: "fehler"; text: string };

/**
 * Anteil des Fensterlaufs aus seinem gemeldeten Schritt (`WECHSEL_SCHRITTE`, 1 bis 6). Die Gewichte sind die gemessenen Laufzeiten
 * eines Kalender-Spiels mit 40 Klubs (Angebote unter den Klubs vorn, die restlichen Stationen hinten); innerhalb eines Schritts zählt
 * „x von y“. Die Saison selbst (rund zehn Sekunden) steht am Ende.
 */
const BALKEN_BIS = [0, 0.03, 0.55, 0.56, 0.68, 0.7, 0.92] as const;
function anteilAus(fortschritt: { schritt: number; fertig?: number; gesamt?: number } | undefined): number {
  const schritt = Math.min(6, Math.max(1, fortschritt?.schritt ?? 1));
  const innen = fortschritt?.gesamt ? Math.min(1, (fortschritt.fertig ?? 0) / fortschritt.gesamt) : 0;
  return BALKEN_BIS[schritt - 1] + (BALKEN_BIS[schritt] - BALKEN_BIS[schritt - 1]) * innen;
}

// Die Kette läuft außerhalb der Seite: beim Nachladen des Spielstands wird die Seite neu aufgebaut, der zweite Schritt muss trotzdem
// folgen. Nach einem Neuladen des Browsers genügt ein zweiter Klick (das Fenster ist dann schon offen).
const BEREIT: Stand = { art: "bereit" };
const staende = new Map<string, Stand>();
const hoerer = new Set<() => void>();
function abonniere(hoer: () => void) {
  hoerer.add(hoer);
  return () => void hoerer.delete(hoer);
}
function setze(saveId: string, stand: Stand) {
  staende.set(saveId, stand);
  hoerer.forEach((h) => h());
}

export default function NeueSaison(kontext: WochenSeitenProps) {
  const { gameState, teamId, saveId, kalender } = kontext;
  const stand = useSyncExternalStore(abonniere, () => staende.get(saveId) ?? BEREIT, () => BEREIT);
  const setStand = (naechster: Stand) => setze(saveId, naechster);

  const nummer = Number(gameState.season.id.match(/\d+/)?.[0] ?? 1);
  const team = gameState.teams.find((t) => t.teamId === teamId);
  const offen = offeneVertragsentscheidungen(gameState);
  const laeuft = stand.art === "fenster" || stand.art === "saison";

  async function warteAufFenster(): Promise<boolean> {
    for (;;) {
      await new Promise((r) => setTimeout(r, WARTEN_MS));
      const antwort = await fetch(`/api/season/transition?saveId=${encodeURIComponent(saveId)}`)
        .then((r) => r.json())
        .catch(() => null);
      const lauf = (antwort as { lauf?: { status: string; fortschritt?: { schritt: number; fertig?: number; gesamt?: number }; fehler?: string | null } | null } | null)?.lauf;
      if (!lauf) return true;
      if (lauf.status === "fertig") return true;
      if (lauf.status === "fehler") {
        setStand({ art: "fehler", text: lauf.fehler ?? "Das Transferfenster ließ sich nicht öffnen." });
        return false;
      }
      // Nie rückwärts: innerhalb eines Schritts gibt es mehrere Durchgänge.
      const bisher = staende.get(saveId);
      setStand({ art: "fenster", anteil: Math.max(bisher?.art === "fenster" ? bisher.anteil : 0, anteilAus(lauf.fortschritt)) });
    }
  }

  async function los() {
    const jetzt = staende.get(saveId)?.art;
    if (jetzt === "fenster" || jetzt === "saison") return;
    const phase = gameState.gamePhase;
    // Bei `next_season_ready` ist das Fenster schon offen; davor laufen die restlichen Stationen samt Markt im Hintergrund.
    if (transferWechselAktiv(gameState) && phase !== "next_season_ready") {
      setStand({ art: "fenster", anteil: 0 });
      if (phase === "season_completed" || phase === "season_review") {
        await sendePostseason(kontext, "/api/season/transition", { action: "open_transfer_window", dryRun: false });
      }
      const antwort = await sendePostseason(kontext, "/api/season/transition", { action: "open_wechsel_window", dryRun: false });
      if (!antwort.ok) return setStand({ art: "fehler", text: "Das Transferfenster lässt sich gerade nicht öffnen." });
      if (antwort.status === 202 && !(await warteAufFenster())) return;
    }
    setStand({ art: "saison" });
    // Legt gerade jemand anderes (oder ein Lauf von vor dem Neuladen) die Saison an, wird nur gewartet.
    if (await setupLaeuft()) return warteAufSetup();
    // Der Bestätigungsschlüssel hängt am Spielstand: erst die Vorschau, dann derselbe Schritt scharf (wie im Cockpit).
    const vorschau = await sendePostseason(kontext, "/api/season/preseason-workflow", { dryRun: true });
    const schritte = (vorschau.daten as { summary?: { steps?: Array<{ stepId: string; confirmToken?: string | null }> } | null }).summary?.steps;
    const antwort = await sendePostseason(kontext, "/api/season/preseason-workflow", {
      dryRun: false,
      stepId: "next_season_setup",
      confirmToken: schritte?.find((s) => s.stepId === "next_season_setup")?.confirmToken ?? null,
    });
    if (antwort.daten.error === LAEUFT_SCHON) return warteAufSetup();
    await kontext.laden();
    setStand(antwort.ok ? BEREIT : { art: "fehler", text: "Die neue Saison ließ sich nicht anlegen. Bitte noch einmal versuchen." });
  }

  async function setupLaeuft(): Promise<boolean> {
    const antwort = (await fetch(`/api/season/preseason-workflow?saveId=${encodeURIComponent(saveId)}`, { cache: "no-store" })
      .then((r) => r.json())
      .catch(() => null)) as { setupLaeuft?: boolean } | null;
    return antwort?.setupLaeuft === true;
  }

  async function warteAufSetup() {
    do await new Promise((r) => setTimeout(r, WARTEN_MS));
    while (await setupLaeuft());
    await kontext.laden();
    setStand(BEREIT);
  }

  // Nach einem Neuladen mitten im Lauf: anzeigen, dass er läuft, und von selbst weitermachen.
  useEffect(() => {
    void (async () => {
      const fenster = (await fetch(`/api/season/transition?saveId=${encodeURIComponent(saveId)}`)
        .then((r) => r.json())
        .catch(() => null)) as { lauf?: { status: string } | null } | null;
      if (fenster?.lauf?.status === "laeuft") return void los();
      if (await setupLaeuft()) {
        setStand({ art: "saison" });
        await warteAufSetup();
      }
    })();
  }, [saveId]); // eslint-disable-line react-hooks/exhaustive-deps

  const beschriftung = `Saison ${nummer + 1} beginnen`;
  const sperre = offen.length > 0;
  useEffect(() => {
    setWochenKopf({
      klein: `Saison ${nummer} · Postseason`,
      gross: `Woche ${kalender.wochen.length} / ${kalender.wochen.length}`,
      striche: kalender.wochen.map((w) => `${w.art === "spieltag" ? "" : "is-pause "}is-gespielt`),
      group: `Nach Saison ${nummer}`,
      view: "Neue Saison",
      takt: { label: beschriftung, title: "Alle Wochen sind abgeschlossen", onClick: () => void los(), busy: laeuft, gesperrt: sperre },
    });
  }, [laeuft, sperre, nummer]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => setWochenKopf(null), []);

  return (
    <div className="dwoche dpo-neu" data-testid="postseason-neue-saison">
      <section className="dpo dpo-eingang">
        <OptimizedMediaImage className="dpo-eingang__bild" src="/sprites/stadion/stadion-grund.png" alt="" fallbackLabel="" loading="eager" />
        <div className="dpo-eingang__text">
          {team ? <TeamLink id={team.teamId} als="span" className="durch-link"><OptimizedMediaImage className="dpo-logo" src={getTeamLogoBrowserUrl(team.teamId, team.logoPath)} alt="" fallbackLabel="?" /></TeamLink> : null}
          <h2>Saison {nummer} ist abgeschlossen</h2>
          <p>
            {stand.art === "fenster"
              ? "Die abgemachten Wechsel werden gebucht. Das dauert ein bis zwei Minuten."
              : stand.art === "saison"
                ? "Die neue Saison wird angelegt."
                : sperre
                  ? "Es sind noch Verträge offen. Erst müssen alle Mitspieler entschieden haben."
                  : "Alle Abschiede sind genommen. Als Nächstes kommt die Preseason."}
          </p>
          {stand.art === "fenster" ? <Aufraeumen anteil={stand.anteil} /> : null}
          {stand.art === "saison" ? <SaisonEntsteht /> : null}
          {stand.art === "fehler" ? (
            <p className="dwo-fehler" role="alert">
              {stand.text}
            </p>
          ) : null}
          <div>
            <button type="button" className="dwo-haupt" onClick={() => void los()} disabled={laeuft || sperre} data-testid="neue-saison-knopf">
              {laeuft ? "Läuft …" : beschriftung}
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}

/** Beim Anlegen der Saison gibt es keinen Prozentstand; die laufende Uhr zeigt, dass gearbeitet wird. */
function SaisonEntsteht() {
  const [sekunden, setSekunden] = useState(0);
  useEffect(() => {
    const uhr = window.setInterval(() => setSekunden((s) => s + 1), 1000);
    return () => window.clearInterval(uhr);
  }, []);
  return (
    <div className="dpo-raeumen" data-testid="saison-entsteht" role="status">
      <span>Kalender, Ligen, Verträge und Kader entstehen. Das kann eine Minute dauern.</span>
      <b>{sekunden} s</b>
    </div>
  );
}

function Aufraeumen({ anteil }: { anteil: number }) {
  const prozent = Math.max(2, Math.round(anteil * 100));
  return (
    <div className="dpo-raeumen" data-testid="klubs-raeumen-auf">
      <span>Die anderen Klubs räumen auf</span>
      <b>{prozent} %</b>
      <i role="progressbar" aria-label="Die anderen Klubs räumen auf" aria-valuemin={0} aria-valuemax={100} aria-valuenow={prozent}>
        <u style={{ width: `${prozent}%` }} />
      </i>
    </div>
  );
}
