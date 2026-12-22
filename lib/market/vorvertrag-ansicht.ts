/** Was die Route `angebote` zu `vorvertrag_lesen` liefert (nur Typen, fuer Server und Oberflaeche). */
import type { VorvertragWunsch } from "@/lib/market/vorvertrag";

export type VorvertragAnsicht = { wunsch: VorvertragWunsch | null };
