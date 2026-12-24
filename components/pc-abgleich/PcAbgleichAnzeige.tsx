"use client";

/**
 * PC-Abgleich im Spiel. Auf der Website: „läuft gerade auf dem PC“ mit „Hier weiterspielen“, bzw. die Wahl, wenn zwei
 * Staende auseinandergelaufen sind. Am PC: kleiner Stand des Abgleichs, bzw. Sperre nach einer Uebernahme.
 */
import { useCallback, useEffect, useRef, useState } from "react";

import styles from "./PcAbgleichAnzeige.module.css";

type Stand = {
  rolle: "aus" | "server" | "pc";
  saveId?: string;
  nichtAbgeglichen?: boolean;
  ausleihe?: {
    status: "aktiv" | "zurueckgegeben" | "uebernommen";
    letzterAbgleich: string | null;
    zuletztGesehen: string | null;
    offen: boolean;
    hinweis: string | null;
    netz: string | null;
    ausgeliehenAm: string | null;
  } | null;
  nebenstand?: { saveId: string; name: string } | null;
};

const zeit = (iso: string | null | undefined) =>
  iso ? new Intl.DateTimeFormat("de-DE", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }).format(new Date(iso)) : "noch nie";

/** Der PC meldet sich alle zehn Sekunden; nach zwei Minuten Stille ist er aus oder ohne Netz. */
const still = (iso: string | null | undefined) => !iso || Date.now() - Date.parse(iso) > 120_000;
/** Am PC schreibt der Abgleich alle zehn Sekunden ein Lebenszeichen (gleiche Uhr, kein Netz dazwischen). */
const steht = (iso: string | null | undefined) => !iso || Date.now() - Date.parse(iso) > 60_000;

export function PcAbgleichAnzeige() {
  const [stand, setStand] = useState<Stand | null>(null);
  const [nurAnsehen, setNurAnsehen] = useState(false);
  const [abmeldenFragen, setAbmeldenFragen] = useState(false);
  const [laeuft, setLaeuft] = useState(false);
  const [fehler, setFehler] = useState("");
  const vorherVerliehen = useRef(false);
  const vorherAmPc = useRef<{ saveId: string; ausgeliehenAm: string | null; status: string } | null>(null);

  const lade = useCallback(async () => {
    const saveId = new URLSearchParams(window.location.search).get("saveId");
    try {
      const antwort = await fetch(`/api/ausleihe${saveId ? `?saveId=${encodeURIComponent(saveId)}` : ""}`, { cache: "no-store" });
      if (!antwort.ok) return;
      const neu = (await antwort.json()) as Stand;
      // Der PC hat zurueckgegeben, waehrend die Seite offen war: was hier steht, ist alt.
      if (neu.rolle === "server" && vorherVerliehen.current && neu.ausleihe && neu.ausleihe.status !== "aktiv") window.location.reload();
      vorherVerliehen.current = neu.ausleihe?.status === "aktiv";
      // Am PC wurde neu geholt (Neustart) oder die Sperre aufgehoben: was in diesem Fenster steht, ist alt.
      if (neu.rolle === "pc" && neu.saveId && neu.ausleihe) {
        const vorher = vorherAmPc.current;
        if (vorher?.saveId === neu.saveId && (vorher.ausgeliehenAm !== neu.ausleihe.ausgeliehenAm || (vorher.status === "uebernommen" && neu.ausleihe.status !== "uebernommen"))) {
          window.location.reload();
        }
        vorherAmPc.current = { saveId: neu.saveId, ausgeliehenAm: neu.ausleihe.ausgeliehenAm, status: neu.ausleihe.status };
      }
      setStand(neu);
    } catch {
      // ohne Netz bleibt die letzte Anzeige stehen
    }
  }, []);

  useEffect(() => {
    const erster = window.setTimeout(() => void lade(), 0);
    const takt = window.setInterval(() => void lade(), 10_000);
    window.addEventListener("focus", lade);
    return () => {
      window.clearTimeout(erster);
      window.clearInterval(takt);
      window.removeEventListener("focus", lade);
    };
  }, [lade]);

  async function sende(url: string, koerper: unknown) {
    const antwort = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(koerper) });
    if (!antwort.ok) {
      const inhalt = (await antwort.json().catch(() => null)) as { meldung?: string; message?: string; error?: string } | null;
      throw new Error(inhalt?.meldung ?? inhalt?.message ?? inhalt?.error ?? `Das hat nicht geklappt (${antwort.status}).`);
    }
  }

  async function tue(aktion: () => Promise<void>) {
    setLaeuft(true);
    setFehler("");
    try {
      await aktion();
    } catch (problem) {
      setFehler(problem instanceof Error ? problem.message : "Das hat nicht geklappt.");
      setLaeuft(false);
    }
  }

  if (!stand || stand.rolle === "aus") return null;
  const ausleihe = stand.ausleihe;

  if (stand.rolle === "pc") {
    if (ausleihe?.status === "uebernommen") {
      return (
        <div className={styles.schleier} role="alertdialog" aria-labelledby="pc-abgleich-titel">
          <div className={styles.tafel}>
            <h2 id="pc-abgleich-titel">Auf der Website weitergespielt</h2>
            <p>{ausleihe.hinweis}</p>
            <p>Hier am PC ist dieses Spiel jetzt gesperrt, damit nichts überschrieben wird. Zum Weiterspielen am PC das schwarze Fenster schließen und neu starten.</p>
          </div>
        </div>
      );
    }
    if (!ausleihe && !stand.nichtAbgeglichen) return null;
    const [art, text] = !ausleihe
      ? ["warnung", "Dieses Spiel ist nur auf dem PC und wird nicht abgeglichen"]
      : steht(ausleihe.zuletztGesehen)
        ? ["kaputt", "Der Abgleich läuft nicht. Bitte das schwarze Fenster schließen und neu starten."]
        : ausleihe.netz === "offline"
          ? ["warnung", `Kein Netz · wird nachgereicht (zuletzt ${zeit(ausleihe.letzterAbgleich)})`]
          : ausleihe.hinweis
            ? ["warnung", ausleihe.hinweis]
            : ausleihe.status !== "aktiv"
              ? ["warnung", "Noch nicht mit der Website verbunden · noch nicht übertragen"]
              : ausleihe.offen
                ? ["offen", "Auf diesem PC · wird übertragen …"]
                : ["gut", `Auf diesem PC · abgeglichen ${zeit(ausleihe.letzterAbgleich)}`];
    return (
      <div className={`${styles.marke} ${styles[art]}`} role="status">
        <span className={styles.punkt} aria-hidden="true" />
        {text}
      </div>
    );
  }

  const uebernimm = () =>
    tue(async () => {
      await sende("/api/ausleihe", { aktion: "uebernehmen", saveId: stand.saveId });
      window.location.reload();
    });

  if (ausleihe?.status === "aktiv") {
    if (nurAnsehen) {
      return (
        <div className={`${styles.marke} ${styles.offen} ${styles.bedienbar}`}>
          <span className={styles.punkt} aria-hidden="true" />
          Läuft auf dem PC · hier nur ansehen
          <button type="button" className={styles.knopfKlein} disabled={laeuft} onClick={uebernimm}>
            Hier weiterspielen
          </button>
        </div>
      );
    }
    return (
      <div className={styles.schleier} role="dialog" aria-labelledby="pc-abgleich-titel">
        <div className={styles.tafel}>
          <h2 id="pc-abgleich-titel">Dieses Spiel läuft gerade auf dem PC</h2>
          <dl>
            <dt>Letzter Abgleich</dt>
            <dd>{zeit(ausleihe.letzterAbgleich)}</dd>
          </dl>
          {ausleihe.offen ? (
            <p className={styles.achtung}>Auf dem PC gibt es Züge, die noch nicht angekommen sind. Spielst du jetzt hier weiter, werden sie später als eigener Spielstand abgelegt.</p>
          ) : still(ausleihe.zuletztGesehen) ? (
            <p>Der PC hat sich seit {zeit(ausleihe.zuletztGesehen)} nicht gemeldet. Er ist aus oder ohne Netz.</p>
          ) : null}
          <p>Du kannst alles ansehen, aber nichts ändern. Nach „Hier weiterspielen“ schreibt der PC diesen Spielstand nicht mehr.</p>
          {fehler ? <p className={styles.achtung}>{fehler}</p> : null}
          <div className={styles.knoepfe}>
            <button type="button" className={styles.knopfHaupt} disabled={laeuft} onClick={uebernimm}>
              Hier weiterspielen
            </button>
            <button type="button" className={styles.knopfNeben} disabled={laeuft} onClick={() => setNurAnsehen(true)}>
              Nur ansehen
            </button>
          </div>
          {abmeldenFragen ? (
            <p className={styles.nachfrage}>
              Wirklich alle PCs abmelden? Sie brauchen danach wieder das Passwort.{" "}
              <button
                type="button"
                className={styles.knopfKlein}
                disabled={laeuft}
                onClick={() =>
                  tue(async () => {
                    await sende("/api/ausleihe", { aktion: "geraete-sperren", saveId: stand.saveId });
                    await sende("/api/ausleihe", { aktion: "uebernehmen", saveId: stand.saveId });
                    window.location.reload();
                  })
                }
              >
                Ja, abmelden
              </button>
            </p>
          ) : (
            <button type="button" className={styles.verweis} disabled={laeuft} onClick={() => setAbmeldenFragen(true)}>
              Nicht dein PC? Alle PCs abmelden
            </button>
          )}
        </div>
      </div>
    );
  }

  if (!stand.nebenstand) return null;
  const nebenstand = stand.nebenstand;
  const gesehen = () => sende("/api/ausleihe", { aktion: "nebenstand-gesehen", saveId: stand.saveId });
  return (
    <div className={styles.schleier} role="dialog" aria-labelledby="pc-abgleich-titel">
      <div className={styles.tafel}>
        <h2 id="pc-abgleich-titel">Zwei Spielstände</h2>
        <p>Auf dem PC und auf der Website wurde getrennt weitergespielt. Beide Stände sind aufgehoben.</p>
        <p>
          Der Stand vom PC heißt <strong>„{nebenstand.name}“</strong> und bleibt auch später unter den Spielständen.
        </p>
        {fehler ? <p className={styles.achtung}>{fehler}</p> : null}
        <div className={styles.knoepfe}>
          <button
            type="button"
            className={styles.knopfHaupt}
            disabled={laeuft}
            onClick={() =>
              tue(async () => {
                await sende("/api/singleplayer-state", { action: "activate", saveId: nebenstand.saveId });
                await gesehen();
                window.location.href = "/foundation";
              })
            }
          >
            PC-Stand öffnen
          </button>
          <button
            type="button"
            className={styles.knopfNeben}
            disabled={laeuft}
            onClick={() =>
              tue(async () => {
                await gesehen();
                await lade();
                setLaeuft(false);
              })
            }
          >
            Beim Website-Stand bleiben
          </button>
        </div>
      </div>
    </div>
  );
}
