import type { ReactNode } from "react";

import type { OrtTyp } from "@/lib/welt/weltkarte";

/** Die gezeichneten Ortszeichen, je Typ eines. Ursprung in der Mitte, passend zu einem Kreis mit Radius 13 bis 15. */
export const ORT_ZEICHEN: Record<OrtTyp, ReactNode> = {
  hof: <path className="wkarte-zei" d="M-8,6 L-9.5,-4 L-4.5,1 L0,-7.5 L4.5,1 L9.5,-4 L8,6Z" />,
  stadt: <path className="wkarte-zei" d="M-8,6.5 v-8 h4.5 v-5 h6 v7 h5.5 v6Z" />,
  festung: <path className="wkarte-zei" d="M-7.5,6.5 v-12 h3.2 v3 h2.7 v-3 h3.2 v3 h2.7 v-3 h3.2 v12Z" />,
  heilig: (
    <>
      <path className="wkarte-strich" d="M-8,6.5 h16 M-5.5,6 v-6.5 M0,6 v-6.5 M5.5,6 v-6.5" />
      <path className="wkarte-zei" d="M-8.5,-1 L0,-8 L8.5,-1Z" />
    </>
  ),
  dorf: <circle className="wkarte-zei" r="4.4" />,
  lager: <path className="wkarte-strich" d="M-8,6.5 L0,-7 L8,6.5Z M0,-7 L0,6.5" />,
  ruine: <path className="wkarte-strich" d="M-8,6.5 h16 M-5.5,6 v-9 M0,6 v-5 M5.5,6 v-11.5 M3.5,-5.5 h4" />,
  tor: (
    <>
      <path className="wkarte-strich" d="M-6,7 v-8 a6,6.5 0 0 1 12,0 v8" style={{ strokeWidth: 2.6 }} />
      <circle r="2" cy="1.5" fill="#ff7a2e" />
    </>
  ),
  hafen: (
    <>
      <path className="wkarte-strich" d="M0,-5 v11.5 M-4,-1.5 h8 M-7,2 a7,5.5 0 0 0 14,0" />
      <circle className="wkarte-strich" cy="-6.5" r="1.8" />
    </>
  ),
  berg: <path className="wkarte-zei" d="M-9.5,6.5 L-1.5,-8 L2.5,-1.5 L5,-4.5 L9.5,6.5Z" />,
  tief: <path className="wkarte-strich" d="M-8,-2.5 q4,-5 8,0 t8,0 M-8,4 q4,-5 8,0 t8,0" />,
  insel: (
    <text className="wkarte-zei wkarte-frage" y="7" textAnchor="middle">
      ?
    </text>
  ),
  rand: (
    <>
      <circle className="wkarte-strich" r="6" />
      <circle className="wkarte-zei" r="2.2" />
    </>
  ),
  traum: <path className="wkarte-strich" d="M4,-7 a8,8 0 1 0 4,12 a7,7 0 0 1 -4,-12Z" />,
};

export const zeichenRadius = (typ: OrtTyp) => (typ === "hof" ? 15 : 13);
