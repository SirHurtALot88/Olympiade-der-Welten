import { AppShell } from "@/components/shell/AppShell";
import { ForecastPage } from "@/components/forecast/ForecastPage";
import "@/components/forecast/forecast.css";
import { prisma } from "@/lib/db/client";
import { ladeHochrechnung } from "@/lib/forecast/hochrechnungLoad";
import { loadForecast } from "@/lib/forecast/store";

export const dynamic = "force-dynamic";

export default async function Page() {
  const [data, hochrechnung] = await Promise.all([loadForecast(prisma), ladeHochrechnung(prisma)]);
  return (
    <AppShell title="Forecast" subtitle="Ist, Forecast, Vorjahr und Budget · Basis EÜR (Betriebseinnahmen)">
      <ForecastPage data={data} hochrechnung={hochrechnung} />
    </AppShell>
  );
}
