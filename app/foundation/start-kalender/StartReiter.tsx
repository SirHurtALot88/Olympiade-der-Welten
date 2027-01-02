"use client";

/** „Übersicht / Office“ als Reiter-Zeile unter der Kopfzeile (02.01.): in Zeile 1 drückten sie „Weiter“ nach unten. */
import { BcIcon, BcReiter, BcReiterZeile } from "@/components/foundation/broadcast";

import "./start-reiter.css";

export default function StartReiter({ wappen, tab, onSelect }: { wappen: string | null; tab: string; onSelect: (tab: "overview" | "office") => void }) {
  return (
    <div className="bc start-reiter">
      <BcReiterZeile wappen={wappen} wappenAlt="Start">
        <BcReiter aktiv={tab !== "office"} onClick={() => onSelect("overview")} titel="Übersicht" symbol={<BcIcon name="liste" />} testId="start-reiter-uebersicht" />
        <BcReiter aktiv={tab === "office"} onClick={() => onSelect("office")} titel="Office" symbol={<BcIcon name="bank" />} testId="start-reiter-office" />
      </BcReiterZeile>
    </div>
  );
}
