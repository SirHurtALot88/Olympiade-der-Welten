"use client";

/**
 * FORTSCHRITT „Neue Saison starten" (23.12.): die Schritte des Saisonstarts sichtbar machen. Der erste Schritt ist der Knopfdruck
 * selbst (Server setzt die Saison auf), danach meldet der Nebenprozess (`lib/season/saisonstart-kauflauf.ts`), wo er steht. Die
 * Tafel liegt ueber der Seite, laesst sich wegklappen und kommt nach einem Neuladen wieder, solange der Lauf rechnet.
 */
import { useEffect, useRef, useState } from "react";

import { SAISONSTART_KAUF_SCHRITTE } from "@/lib/ai/ki-saisonstart-fortschritt";
import { SAISONSTART_AUFSETZEN_EREIGNIS } from "@/lib/foundation/saisonstart-ereignis";
import type { SaisonstartKaufStand } from "@/lib/season/saisonstart-kauflauf";
import "./saisonstart-fortschritt.css";

const SCHRITTE = ["Neue Saison aufsetzen", ...SAISONSTART_KAUF_SCHRITTE];
const ABFRAGE_MS = 1500;
const FERTIG_ANZEIGE_MS = 6000;

export function SaisonstartFortschritt({
  saveId,
  seasonId,
  anstoss,
  wochenErledigt,
  onFertig,
  onErneut,
  onSchritt,
}: {
  saveId: string;
  seasonId: string;
  /** Wechselt, wenn die Oberflaeche den Lauf selbst anstoesst (Ausloeser beim Laden, „Erneut versuchen"): dann neu fragen. */
  anstoss: boolean;
  /** Geschlossene Kalenderwochen: nach Preseason Woche 2 startet der Server den Lauf selbst, dann neu fragen. */
  wochenErledigt?: number;
  /** Der Lauf ist fertig: Spielstand neu laden. */
  onFertig: () => unknown;
  onErneut: () => unknown;
  /** Der laufende Schritt (sonst `null`): solange sperrt die Huelle „Weiter" und nennt ihn. */
  onSchritt: (schritt: string | null) => void;
}) {
  /** Der Knopfdruck laeuft noch (der Server setzt die Saison auf, die Seite laedt neu). */
  const [aufsetzen, setAufsetzen] = useState(false);
  const [ende, setEnde] = useState(0);
  /** Die Anfrage „Neue Saison starten" ist durch (gleich wie sie ausging). */
  const aufgesetzt = useRef(false);
  const [lauf, setLauf] = useState<SaisonstartKaufStand | null>(null);
  const [klein, setKlein] = useState(false);
  const [sekunden, setSekunden] = useState(0);
  /** Klick bzw. Start des Laufs, fuer die Uhr. */
  const beginn = useRef<number | null>(null);
  /** Nur was in dieser Sitzung laufen sah, meldet „fertig" (ein alter Stand auf dem Server bleibt still). */
  const gesehen = useRef(false);
  /** In dieser Sitzung gedrueckt: dann meldet auch ein Lauf, der schon vor der ersten Abfrage fertig war. */
  const geklickt = useRef(false);
  const fertigRef = useRef(onFertig);
  useEffect(() => {
    fertigRef.current = onFertig;
  });

  useEffect(() => {
    const hoere = (ereignis: Event) => {
      if ((ereignis as CustomEvent<boolean>).detail === true) {
        geklickt.current = true;
        aufgesetzt.current = false;
        setKlein(false);
        setLauf(null);
        setAufsetzen(true);
      } else {
        // Die Tafel bleibt stehen, bis die naechste Abfrage sagt, ob der Lauf rechnet: dazwischen laedt die Seite neu.
        aufgesetzt.current = true;
        setEnde((n) => n + 1);
      }
    };
    window.addEventListener(SAISONSTART_AUFSETZEN_EREIGNIS, hoere);
    return () => window.removeEventListener(SAISONSTART_AUFSETZEN_EREIGNIS, hoere);
  }, []);

  useEffect(() => {
    if (!saveId || saveId === "loading-save") return;
    let beendet = false;
    let uhr: ReturnType<typeof setTimeout> | null = null;
    const nochmal = (ms: number) => {
      uhr = setTimeout(() => void frage(), ms);
    };
    const frage = async () => {
      try {
        const antwort = (await (await fetch(`/api/season/preseason-workflow?saveId=${encodeURIComponent(saveId)}`, { cache: "no-store" })).json()) as {
          lauf: SaisonstartKaufStand | null;
        };
        if (beendet) return;
        const stand = antwort.lauf;
        if (stand?.status === "laeuft") {
          gesehen.current = true;
          setLauf(stand);
          setAufsetzen(false);
          nochmal(ABFRAGE_MS);
          return;
        }
        // Waehrend des Aufsetzens steht hier noch nichts oder der Lauf der alten Saison: weiter fragen.
        if (geklickt.current && !aufgesetzt.current) {
          nochmal(ABFRAGE_MS);
          return;
        }
        setAufsetzen(false);
        if (stand && (gesehen.current || (geklickt.current && stand.seasonId === seasonId))) {
          gesehen.current = false;
          setLauf(stand);
          if (stand.status === "fertig") {
            setKlein(false);
            void fertigRef.current();
          }
        } else if (stand?.status === "fehler") {
          setLauf(stand);
        }
        geklickt.current = false;
      } catch {
        // Server gerade nicht erreichbar (Neustart, ausgelastet): weiter fragen, wenn etwas lief oder gestartet wurde.
        if (!beendet && (gesehen.current || geklickt.current)) nochmal(ABFRAGE_MS * 2);
      }
    };
    // Direkt nach dem Klick erst nach kurzer Pause fragen: der Server hat den Start dann angenommen.
    if (geklickt.current && !aufgesetzt.current) nochmal(ABFRAGE_MS);
    else void frage();
    return () => {
      beendet = true;
      if (uhr) clearTimeout(uhr);
    };
  }, [saveId, seasonId, anstoss, wochenErledigt, aufsetzen, ende]);

  // Eigener Effekt: ein neuer Abfrage-Durchlauf (Neuladen des Stands) darf das Ausblenden nicht abbrechen.
  useEffect(() => {
    if (lauf?.status !== "fertig") return;
    const weg = setTimeout(() => setLauf(null), FERTIG_ANZEIGE_MS);
    return () => clearTimeout(weg);
  }, [lauf]);

  const sichtbar = aufsetzen || lauf != null;
  const laeuft = aufsetzen || lauf?.status === "laeuft";
  useEffect(() => {
    if (!sichtbar) {
      beginn.current = null;
      return;
    }
    beginn.current ??= lauf ? Date.parse(lauf.gestartetAm) : Date.now();
    if (!laeuft) return;
    const takt = setInterval(() => setSekunden(Math.max(0, Math.round((Date.now() - (beginn.current ?? Date.now())) / 1000))), 1000);
    return () => clearInterval(takt);
  }, [sichtbar, laeuft, lauf]);

  const fehler = !aufsetzen && lauf?.status === "fehler";
  const fertig = !aufsetzen && lauf?.status === "fertig";
  // Index in SCHRITTE: 0 = Aufsetzen, danach die Schritte des Nebenlaufs (1-basiert gemeldet).
  const aktiv = aufsetzen ? 0 : fertig ? SCHRITTE.length : (lauf?.schritt ?? 1);
  const laufenderSchritt = laeuft ? (SCHRITTE[aktiv] ?? null) : null;
  useEffect(() => {
    onSchritt(laufenderSchritt);
  }, [laufenderSchritt, onSchritt]);

  if (!sichtbar) return null;

  const zeit = `${Math.floor(sekunden / 60)}:${String(sekunden % 60).padStart(2, "0")}`;
  const titel = fehler ? "Die KI-Klubs sind nicht fertig geworden" : fertig ? "Die neue Saison steht" : "Die neue Saison startet";

  if (klein && !aufsetzen && !fehler && !fertig) {
    return (
      <button type="button" className="ssf-chip" data-testid="saisonstart-chip" onClick={() => setKlein(false)}>
        <span className="ssf-rad" aria-hidden />
        {SCHRITTE[aktiv]} · {aktiv + 1} von {SCHRITTE.length}
      </button>
    );
  }

  return (
    <div className="ssf-schleier" data-testid="saisonstart-fortschritt">
      <section className="ssf-tafel" role="status" aria-live="polite">
        <header className="ssf-kopf">
          <h2>{titel}</h2>
          <span className="ssf-zeit">{zeit}</span>
        </header>
        <div className="ssf-balken" aria-hidden>
          <i style={{ width: `${Math.round((Math.min(aktiv + (fertig ? 0 : 0.4), SCHRITTE.length) / SCHRITTE.length) * 100)}%` }} />
        </div>
        <ol className="ssf-schritte">
          {SCHRITTE.map((name, index) => (
            <li key={name} data-zustand={index < aktiv ? "fertig" : index === aktiv ? (fehler ? "fehler" : "aktiv") : "offen"}>
              <span className="ssf-marke" aria-hidden>
                {index < aktiv ? "✓" : index === aktiv && !fehler ? <span className="ssf-rad" /> : index === aktiv ? "!" : index + 1}
              </span>
              {name}
            </li>
          ))}
        </ol>
        <footer className="ssf-fuss">
          {fehler ? (
            <>
              <p>Die neue Saison ist angelegt, die Klubs haben aber noch nicht gehandelt. {lauf?.fehler}</p>
              <button
                type="button"
                className="ssf-knopf"
                onClick={() => {
                  setLauf(null);
                  geklickt.current = true;
                  void onErneut();
                }}
              >
                Erneut versuchen
              </button>
            </>
          ) : fertig ? (
            <p>Alle Klubs haben ihre Kader aufgestellt.</p>
          ) : (
            <>
              <p>Solange die Klubs handeln, wird nichts anderes gespeichert. Du kannst dich schon umsehen.</p>
              {aufsetzen ? null : (
                <button type="button" className="ssf-knopf" data-testid="saisonstart-umsehen" onClick={() => setKlein(true)}>
                  Schon umsehen
                </button>
              )}
            </>
          )}
        </footer>
      </section>
    </div>
  );
}
