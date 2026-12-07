import { afterEach, describe, expect, it } from "vitest";

import { entwicklungNeuFuer, entwicklungsRegelSchalter, entwicklungVerteilungFuer } from "@/lib/resolve/entwicklung-regel";
import {
  ENTWICKLUNGS_PARAMETER_NEU2,
  ENTWICKLUNGS_PARAMETER_NEU3,
  ENTWICKLUNGS_PARAMETER_STANDARD,
  ENTWICKLUNGS_TEMPO_NEU3,
  entwicklungsParameterFuer,
} from "@/lib/training/entwicklung-neu";

/** VORBEREITET (07.12.): Stempel "neu3" mit kleinerem Tempo, nur auf ausdruecklichen Schalter; die Vorgabe bleibt "neu2". */
const gemerkt = { e: process.env.OLY_ENTWICKLUNG, t: process.env.OLY_TRAINING_JE_SPIELTAG };
afterEach(() => {
  if (gemerkt.e === undefined) delete process.env.OLY_ENTWICKLUNG;
  else process.env.OLY_ENTWICKLUNG = gemerkt.e;
  if (gemerkt.t === undefined) delete process.env.OLY_TRAINING_JE_SPIELTAG;
  else process.env.OLY_TRAINING_JE_SPIELTAG = gemerkt.t;
});

const stand = (regel: string) => ({ seasonState: { seasonId: "s1", entwicklungsRegel: { seasonId: "s1", regel } } }) as never;

describe("Entwicklung neu3 (vorbereitet)", () => {
  it("die Vorgabe bleibt neu2; neu3 nur ausdruecklich", () => {
    delete process.env.OLY_ENTWICKLUNG;
    delete process.env.OLY_TRAINING_JE_SPIELTAG;
    expect(entwicklungsRegelSchalter()).toBe("neu2");
    process.env.OLY_ENTWICKLUNG = "neu3";
    expect(entwicklungsRegelSchalter()).toBe("neu3");
  });

  it("neu3 rechnet wie neu2 (je Spieltag, Guete), nur mit dem kleineren Tempo", () => {
    expect(entwicklungNeuFuer(stand("neu3"))).toBe(true);
    expect(entwicklungVerteilungFuer(stand("neu3"))).toBe(true);
    const p3 = entwicklungsParameterFuer(stand("neu3"));
    expect(p3.trainingsSkala).toBeCloseTo(ENTWICKLUNGS_PARAMETER_STANDARD.trainingsSkala * ENTWICKLUNGS_TEMPO_NEU3 * 1.25);
    expect(p3.abbauSkala).toBeCloseTo(ENTWICKLUNGS_TEMPO_NEU3);
    expect(p3.trainingsSkala).toBeLessThan(ENTWICKLUNGS_PARAMETER_NEU2.trainingsSkala);
    expect(entwicklungsParameterFuer(stand("neu2")).trainingsSkala).toBeCloseTo(ENTWICKLUNGS_PARAMETER_NEU2.trainingsSkala);
    expect(ENTWICKLUNGS_PARAMETER_NEU3.schwungStaerke).toBe(ENTWICKLUNGS_PARAMETER_NEU2.schwungStaerke);
  });
});
