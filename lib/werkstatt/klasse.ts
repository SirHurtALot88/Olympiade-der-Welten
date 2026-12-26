import { calculateDynamicClassName } from "@/lib/training/class-progression-config";
import type { WerkstattWerte } from "@/lib/werkstatt/typen";

/**
 * Die Klasse wird nie vergeben (Chris, 26.12.): sie ergibt sich aus den zwölf Werten, mit derselben Regel
 * wie im Spiel (`calculateDynamicClassName`).
 */
export const klasseAusWerten = (werte: Pick<WerkstattWerte, "attributes">): string => calculateDynamicClassName({ ...werte.attributes });
