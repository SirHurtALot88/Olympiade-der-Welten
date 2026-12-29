/**
 * Offene Plätze der Einsatzliste, solange sie auf dem Schirm ist: der Stand im Browser (auch Ungespeichertes) und ihre eigenen
 * Aktionen. Die Assistentin bietet damit „Lücken füllen“ an, ohne selbst aufzustellen.
 */
export type EinsatzlisteLuecken = {
  /** Offene Plätze der gerade gewählten Disziplin; nur diese füllt „Lücken füllen“. */
  aktiv: { name: string; frei: number };
  andere: { name: string; frei: number };
  /** `false`: abgegeben, gesperrt oder nur ansehen. */
  bedienbar: boolean;
  fuellen: () => void;
  wechseln: () => void;
  karten: () => void;
};

let aktuell: EinsatzlisteLuecken | null = null;
const hoerer = new Set<() => void>();

export function getEinsatzlisteLuecken(): EinsatzlisteLuecken | null {
  return aktuell;
}

export function setEinsatzlisteLuecken(wert: EinsatzlisteLuecken | null): void {
  aktuell = wert;
  hoerer.forEach((fn) => fn());
}

export function abonniereEinsatzlisteLuecken(fn: () => void): () => void {
  hoerer.add(fn);
  return () => {
    hoerer.delete(fn);
  };
}
