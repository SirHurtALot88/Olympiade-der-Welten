"use client";

import OptimizedMediaImage from "@/app/foundation/OptimizedMediaImage";
import type { PlayerDetailDrawerData } from "@/lib/foundation/player-detail-drawer";
import { formatNlNumber } from "@/components/foundation/new-look/nl-tones";

/** Ehemaliger, der nie in unseren Klubs war: von ihm bleiben nur Bild, Name, Volk, Alter und Marktwert. Die Stärke bleibt im Nebel. */
export function KurzAkte({ data }: { data: PlayerDetailDrawerData }) {
  const ende = data.nachfolge?.karriereEnde;
  return (
    <section className="spr-kurzakte" data-testid="spielerprofil-kurzakte">
      {data.portraitUrl ? <OptimizedMediaImage className="spr-kurzakte__bild" src={data.portraitUrl} alt="" fallbackLabel={data.name} /> : null}
      <div>
        <h2>{data.name}</h2>
        <p>
          {data.className} · {data.race}
          {ende ? ` · ${ende.alter} Jahre` : ""} · Karriere beendet
        </p>
        <dl>
          {data.marketValue != null ? (
            <div>
              <dt>Letzter Marktwert</dt>
              <dd>{formatNlNumber(data.marketValue, 1, 1)} C</dd>
            </div>
          ) : null}
        </dl>
      </div>
    </section>
  );
}
