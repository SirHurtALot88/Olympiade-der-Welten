"use client";

import BestenlisteSeite from "@/app/foundation/bestenliste/BestenlisteSeite";
import type { LeadersModernProps } from "@/app/foundation/league-leaders-v2/LeadersModern";

export type FoundationLeagueLeadersHostProps = LeadersModernProps;

export default function FoundationLeagueLeadersHost(props: FoundationLeagueLeadersHostProps) {
  return <BestenlisteSeite {...props} />;
}
