"use client";

import BestenlisteSeite, { type BestenlisteSeiteProps } from "@/app/foundation/bestenliste/BestenlisteSeite";

export type FoundationLeagueLeadersHostProps = BestenlisteSeiteProps;

export default function FoundationLeagueLeadersHost(props: FoundationLeagueLeadersHostProps) {
  return <BestenlisteSeite {...props} />;
}
