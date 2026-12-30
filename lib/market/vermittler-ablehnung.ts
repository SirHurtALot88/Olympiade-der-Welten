/**
 * Warum eine Antwort auf ein Vermittler-Angebot nicht ging, als deutscher Satz (30.12.). Client-sicher. Kein Grund bleibt stumm, kein Rohcode.
 */
import { angebotGrundText } from "@/lib/market/angebot-lesen";
import { marktGrundText } from "@/lib/market/transfermarkt-gruende";
import { auslandsHindernisSatz } from "@/lib/schatten/auslands-lesen";

const EIGENE: Record<string, string> = {
  kaeufer_kein_platz: "Der Klub hat inzwischen keinen Platz mehr im Kader. Der Vermittler sucht den nächsten Käufer, die Liste ist neu geladen.",
  kaeufer_kein_geld: "Dem Klub fehlt inzwischen das Geld. Der Vermittler sucht den nächsten Käufer, die Liste ist neu geladen.",
  nicht_mehr_offen: "Dieses Angebot gilt nicht mehr. Die Liste ist neu geladen.",
  angebot_unbekannt: "Dieses Angebot gibt es nicht mehr. Die Liste ist neu geladen.",
  nicht_dein_angebot: "Dieses Angebot gehört nicht zu deinem Team.",
  regel_aus: "In diesem Spielstand kann man auf dieses Angebot nicht antworten.",
  kader_voll: "Der Klub hat keinen Platz mehr im Kader.",
};

export function vermittlerAblehnungSatz(grund: string | null | undefined, ausland: boolean): string {
  const code = (grund ?? "").trim();
  if (!code) return "Die Antwort hat nicht geklappt.";
  if (EIGENE[code]) return EIGENE[code]!;
  if (ausland) {
    const satz = auslandsHindernisSatz(code);
    if (satz !== code) return satz;
  }
  const bekannt = angebotGrundText(code);
  if (bekannt && bekannt !== "Das Geschäft kam nicht zustande") return `${bekannt}.`;
  return marktGrundText(code) ?? "Die Antwort hat nicht geklappt.";
}
