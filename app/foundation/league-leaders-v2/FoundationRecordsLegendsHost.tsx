"use client";

/** Reiter „Rekorde & Legenden“ der Historie: die Bestenliste, geöffnet auf den ewigen Rekorden. */
import BestenlisteSeite, { type BestenlisteSeiteProps } from "@/app/foundation/bestenliste/BestenlisteSeite";

export default function FoundationRecordsLegendsHost(props: BestenlisteSeiteProps) {
  return (
    <div data-testid="leaders-historie">
      <BestenlisteSeite {...props} einstieg="historie" />
    </div>
  );
}
