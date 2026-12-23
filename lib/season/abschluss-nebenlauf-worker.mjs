// @ts-check
/**
 * Einstieg des Rechen-Threads fuer den Spieltagsabschluss (`abschluss-nebenlauf.ts`): meldet `tsx` an (der Thread laeuft ausserhalb des
 * Next-Baus und liest die TypeScript-Quellen samt `@/`-Pfaden) und startet `abschluss-nebenlauf-lauf.ts`.
 */
import { register as cjs } from "tsx/cjs/api";
import { register as esm } from "tsx/esm/api";

cjs();
esm();

await import("./abschluss-nebenlauf-lauf.ts");
