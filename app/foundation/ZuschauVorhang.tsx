"use client";

import { useZuschauen } from "@/lib/room/use-zuschauen";
import { setzeZuschauen } from "@/lib/room/zuschauen";

/** Laeuft mein Spiel noch, verraet keine andere Seite Ergebnisse (28.12.). In der Arena selbst haengt nichts davor. */
export default function ZuschauVorhang({ roomCode, inArena, onZurueck }: { roomCode: string | null; inArena: boolean; onZurueck: () => void }) {
  const zuschauen = useZuschauen(roomCode);
  if (!zuschauen || inArena) return null;
  const knopf = { padding: "12px 22px", fontWeight: 800, fontSize: 15, borderRadius: 10, cursor: "pointer" } as const;
  return (
    <div
      role="dialog"
      aria-modal="true"
      data-testid="zuschau-vorhang"
      style={{ position: "fixed", inset: 0, zIndex: "var(--z-dialog)", background: "#0b0e14", color: "#f4f4f4", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 18, textAlign: "center", padding: 24 }}
    >
      <div style={{ fontFamily: "var(--schrift-haus)", fontSize: 40 }}>Ergebnisse folgen nach deinem Spiel</div>
      <div style={{ fontFamily: "var(--schrift-zahl)", fontSize: 18, opacity: 0.75 }}>Dein Spiel in der Arena ist noch nicht zu Ende.</div>
      <div style={{ display: "flex", gap: 14, flexWrap: "wrap", justifyContent: "center" }}>
        <button type="button" data-testid="zuschau-zurueck" onClick={onZurueck} style={{ ...knopf, border: 0, background: "#F2A03D", color: "#14110a" }}>
          Zurück zum Spiel
        </button>
        <button type="button" data-testid="zuschau-trotzdem" onClick={() => setzeZuschauen(null)} style={{ ...knopf, border: "1px solid rgba(255,255,255,0.3)", background: "transparent", color: "inherit" }}>
          Trotzdem anzeigen
        </button>
      </div>
    </div>
  );
}
