import type { ScoutPlanSpieler } from "@/lib/scouting/scout-plan-ansicht";

/** Sein Klub will ihn gerade abgeben („Zu zahlen“ steht nur bei Gelisteten und Vereinslosen). */
export const aufTransferliste = (s: Pick<ScoutPlanSpieler, "verein" | "zuZahlen">): boolean => s.verein != null && s.zuZahlen != null;

/**
 * SCHNÄPPCHEN (Chris, 02.01.: „kann man noch nach schnäppchen suchen wo leute auf der TL stehen“): jetzt zu haben, hilft uns (Note 1 bis 3)
 * und kostet wenig für die Leistung (dasselbe Preis-Urteil wie in der Note, also nur aus dem, was der Scout weiß).
 */
export const istSchnaeppchen = (s: Pick<ScoutPlanSpieler, "verein" | "zuZahlen" | "note">): boolean =>
  (s.verein == null || s.zuZahlen != null) && s.note != null && s.note.stufe <= 3 && (s.note.preis.farbe === "blau" || s.note.preis.farbe === "gruen");
