"use client";

import { useRef } from "react";
import { createPortal } from "react-dom";

/**
 * Online-Raum, Mitspieler (23.12.): schliesst der Gastgeber den Spieltag ab, waehrend der Mitspieler in der Arena steht, zeigte sie
 * kurz den alten Inhalt unter neuer Nummer und dann „noch nicht gewertet“ ohne Weiter-Knopf in der Vollflaeche. Dieses Deckblatt
 * liegt ueber der Arena und fuehrt mit einem Knopf zum Saisonstand. Es haengt nur an den Werten, die beim Betreten der Arena galten.
 */
export default function RaumSpieltagVorbei({
  aktiv,
  matchdayId,
  saisonLaeuft,
  onWeiter,
}: {
  aktiv: boolean;
  matchdayId: string | null;
  saisonLaeuft: boolean;
  onWeiter: () => void;
}) {
  const beimBetreten = useRef({ matchdayId, saisonLaeuft });
  const vorbei =
    aktiv &&
    (beimBetreten.current.matchdayId !== matchdayId || (beimBetreten.current.saisonLaeuft && !saisonLaeuft));
  if (!vorbei || typeof document === "undefined") return null;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Spieltag abgeschlossen"
      data-testid="raum-spieltag-vorbei"
      style={{
        position: "fixed",
        inset: 0,
        zIndex: "var(--z-toast)",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: 20,
        padding: 24,
        textAlign: "center",
        background: "var(--nl-bg, #0d1017)",
        color: "var(--nl-ink, #f2ead8)",
      }}
    >
      <h2 style={{ fontFamily: "var(--schrift-haus)", fontSize: "clamp(32px, 4vw, 56px)", margin: 0 }}>Spieltag abgeschlossen</h2>
      <p style={{ margin: 0, fontSize: 18 }}>Der Spieltag ist gewertet. Im Saisonstand siehst du, was er bewirkt hat.</p>
      <button
        type="button"
        autoFocus
        onClick={onWeiter}
        data-testid="raum-spieltag-vorbei-weiter"
        style={{ fontFamily: "var(--schrift-zahl)", fontSize: 22, fontWeight: 700, padding: "14px 38px", cursor: "pointer", border: 0, borderRadius: 6, background: "#f0c35a", color: "#1a1406" }}
      >
        Weiter zum Saisonstand
      </button>
    </div>,
    document.body,
  );
}
