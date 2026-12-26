import type { Metadata } from "next";

import { WerkstattSeite } from "./WerkstattSeite";

export const metadata: Metadata = { title: "Spieler-Werkstatt" };

export default function WerkstattPage() {
  return <WerkstattSeite />;
}
