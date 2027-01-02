"use client";

/**
 * „MACH DU“ (Chris, 02.01.): Knopf oben neben „Weiter“. Erst die Liste, was die Assistentin tun würde, dann ein Ja; geschrieben wird
 * nacheinander über dieselben Wege wie von Hand. Scheitert ein Schritt, hält sie dort an und sagt es.
 */
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

import type { SaisonstartUebernehmenFn } from "@/app/foundation/saisonstart/SaisonstartSammel";
import type { GameState } from "@/lib/data/olyDataTypes";
import type { VorstandAktionFn } from "@/lib/finance/vorstand-aktion-typen";
import { readFoundationRoomContextFromLocation, withRoomContextBody, type FoundationRoomContext } from "@/lib/room/foundation-room-context-client";

import { MACH_DU_OEFFNEN, machDuSchritte, type MachDuSchritt } from "./mach-du-modell";
import "./mach-du.css";

export default function MachDu({
  gameState,
  saveId,
  source,
  teamId,
  roomContext,
  onVorstand,
  onUebernehmen,
  onNeuLaden,
  onVorDraftFertig,
}: {
  gameState: GameState;
  saveId: string;
  source: "sqlite" | "prisma";
  teamId: string;
  roomContext: FoundationRoomContext | null;
  onVorstand: VorstandAktionFn;
  onUebernehmen: SaisonstartUebernehmenFn;
  onNeuLaden: () => Promise<unknown>;
  /** Vor dem Draft unterschrieben: weiter ans Brett (Scouting macht der Chefscout von selbst). */
  onVorDraftFertig: (() => void) | null;
}) {
  const [offen, setOffen] = useState(false);
  const [laeuft, setLaeuft] = useState<string | null>(null);
  const [erledigt, setErledigt] = useState<MachDuSchritt[] | null>(null);
  const [fehler, setFehler] = useState<string | null>(null);

  useEffect(() => {
    const oeffne = () => setOffen(true);
    window.addEventListener(MACH_DU_OEFFNEN, oeffne);
    return () => window.removeEventListener(MACH_DU_OEFFNEN, oeffne);
  }, []);

  useEffect(() => {
    if (!offen) return;
    const taste = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOffen(false);
    };
    window.addEventListener("keydown", taste);
    return () => window.removeEventListener("keydown", taste);
  }, [offen]);

  // Nur rechnen, solange der Knopf oder das Fenster etwas zu zeigen hat.
  const schritte = machDuSchritte(gameState, teamId);
  if (!offen && schritte.length === 0) return null;

  async function sponsor(s: Extract<MachDuSchritt, { art: "sponsor" }>): Promise<{ ok: boolean; meldung: string }> {
    try {
      const antwort = await fetch("/api/sponsor/choose", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          withRoomContextBody(
            { saveId, teamId, activeManagerTeamId: teamId, offerId: s.offerId, vertragsart: s.vertragsart, dryRun: false, source },
            roomContext ?? readFoundationRoomContextFromLocation(),
          ),
        ),
      });
      const daten = (await antwort.json().catch(() => ({}))) as { success?: boolean };
      await onNeuLaden();
      return { ok: Boolean(antwort.ok && daten.success), meldung: "Der Vertrag ließ sich nicht unterschreiben." };
    } catch {
      return { ok: false, meldung: "Keine Verbindung zum Server." };
    }
  }

  async function los() {
    const liste = schritte;
    const fertig: MachDuSchritt[] = [];
    setFehler(null);
    for (const s of liste) {
      setLaeuft(s.titel);
      const r = s.art === "vorstand" ? await onVorstand(s.aktion) : s.art === "sponsor" ? await sponsor(s) : await onUebernehmen(s.empfehlung, teamId);
      if (!r.ok) {
        setFehler(`${s.titel}: ${r.meldung || "Das hat nicht geklappt."}`);
        break;
      }
      fertig.push(s);
    }
    setLaeuft(null);
    setErledigt(fertig);
  }

  function schliessen() {
    const warVorstand = erledigt?.some((s) => s.art === "vorstand");
    setOffen(false);
    setErledigt(null);
    setFehler(null);
    if (warVorstand) onVorDraftFertig?.();
  }

  const zeilen = erledigt ?? schritte;
  return (
    <>
      <button type="button" className="secondary-button foundation-screen-action-button mach-du-knopf" data-testid="mach-du-knopf" onClick={() => setOffen(true)}>
        Mach du
      </button>
      {offen ? createPortal(
        <div className="mach-du-schleier" onClick={(e) => (e.target === e.currentTarget && !laeuft ? schliessen() : undefined)}>
          <div className="mach-du" role="dialog" aria-label="Die Assistentin übernimmt" data-testid="mach-du-fenster">
            <h2>{erledigt ? "Erledigt" : "Das übernehme ich für dich"}</h2>
            <ul>
              {zeilen.map((s) => (
                <li key={s.art === "wahl" ? s.empfehlung.art : s.art}>
                  <b>{s.titel}</b>
                  <span>{s.kurz}</span>
                </li>
              ))}
              {!erledigt ? (
                <li>
                  <b>Scouting</b>
                  <span>Macht der Chefscout von selbst</span>
                </li>
              ) : null}
            </ul>
            <p>{erledigt ? "Alles bleibt änderbar: jede Seite hat ihre eigene Wahl." : "Alles kannst du danach noch ändern."}</p>
            {fehler ? (
              <p className="mach-du-fehler" role="status">
                {fehler}
              </p>
            ) : null}
            <div className="mach-du-fuss">
              {erledigt ? (
                <button type="button" className="is-ja" onClick={schliessen} data-testid="mach-du-fertig">
                  Fertig
                </button>
              ) : (
                <>
                  <button type="button" className="is-ja" disabled={Boolean(laeuft)} onClick={() => void los()} data-testid="mach-du-los">
                    {laeuft ? `${laeuft} …` : "Ja, mach du"}
                  </button>
                  <button type="button" disabled={Boolean(laeuft)} onClick={schliessen}>
                    Lass mal
                  </button>
                </>
              )}
            </div>
          </div>
        </div>,
        document.body,
      ) : null}
    </>
  );
}
