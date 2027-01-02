import { AppShell } from "@/components/shell/AppShell";
import { ForecastPage } from "@/components/forecast/ForecastPage";
import "@/components/forecast/forecast.css";
import { prisma } from "@/lib/db/client";
import { ladeHochrechnung } from "@/lib/forecast/hochrechnungLoad";
import { loadForecast } from "@/lib/forecast/store";
import { loadMorningSettings } from "@/lib/report/store";

export const dynamic = "force-dynamic";

export default async function Page() {
  const [data, hochrechnung, morgen] = await Promise.all([loadForecast(prisma), ladeHochrechnung(prisma), loadMorningSettings(prisma).catch(() => null)]);
  // Gewinngrenzen: eigener Wert je Jahr, sonst die allgemeine Grenze, falls eine gesetzt ist.
  const grenzen: Record<string, number> = {};
  if (morgen) for (const jahr of ["2027", "2028"]) {
    const g = morgen.hinweise.gewinnGrenzen[jahr] ?? (morgen.hinweise.gewinnGrenze !== 0 ? morgen.hinweise.gewinnGrenze : undefined);
    if (g !== undefined) grenzen[jahr] = g;
  }
  return (
    <AppShell title="Forecast" subtitle="Ist, Forecast, Vorjahr und Budget · Basis EÜR (Betriebseinnahmen)">
      <ForecastPage data={data} hochrechnung={hochrechnung} grenzen={grenzen} />
    </AppShell>
  );
}
