import { AppShell } from "@/components/shell/AppShell";
import { SetAuswertungPage } from "@/components/einkauf/SetAuswertungPage";
import { prisma } from "@/lib/db/client";
import { loadSetAuswertung } from "@/lib/sets/setAuswertungLoad";
import { loadDisplayErgebnis } from "@/lib/sets/displayErgebnisLoad";

export const dynamic = "force-dynamic";

export default async function Page() {
  const { zeilen, kosten } = await loadSetAuswertung(prisma);
  const { ergebnis } = await loadDisplayErgebnis(prisma);
  const annahmen = [
    "Umsatz ist brutto aus den Verkäufen der Sammelkarten, gruppiert nach dem Set-Kürzel im Code. Einzeln nachgekaufte Karten sind nicht von Karten aus Displays zu trennen und zählen mit.",
    "Das Einstelldatum ist das eBay-Einstelldatum, sonst aus der Angebotsnummer geschätzt, sonst der erste Verkauf. Ein Set gilt als eingestellt, wenn die Hälfte seiner Karten online war (Median).",
    `Netto (Schätzung) = Brutto ÷ 1,19 minus Provision ${(kosten.provision * 100).toFixed(1).replace(".", ",")} %, Fixgebühr ${kosten.fix.toFixed(2).replace(".", ",")} € je Verkauf, Anzeigen ${(kosten.anzeigen * 100).toFixed(0)} % und Porto ${kosten.porto.toFixed(2).replace(".", ",")} € je Stück. Wareneinsatz der Einzelkarten ist nicht abgezogen, der Displayeinsatz steht daneben.`,
    "Displaymenge und -preis sind in LEC nicht erfasst. Vorrang hat, was du je Set einträgst. Sonst gilt 4 Displays (Chris, Standard) zum heutigen Cardmarket-Trend des Displays (täglich geholt); bei MAMS 2 Displays zu 155 € nach Chris' Erinnerung, nicht belegt. Ohne Cardmarket-Preis: 55 €. Mit * markiert ist alles, was nicht von dir eingetragen ist. Bei älteren Sets kann der heutige Preis vom damaligen Kaufpreis abweichen.",
    "Erscheinungsdaten sind die deutschen Termine, soweit bekannt; fehlende lassen sich eintragen.",
  ];
  return (
    <AppShell title="Set-Auswertung" subtitle="Wie laufen die Karten je Set: Erscheinen, Einstellen, Umsatz pro Tag, erste Wochen, Rückfluss der Displays">
      <SetAuswertungPage zeilen={zeilen} annahmen={annahmen} display={ergebnis} />
    </AppShell>
  );
}
