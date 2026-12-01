import { AppShell } from "@/components/shell/AppShell";
import { ForecastPage } from "@/components/forecast/ForecastPage";
import "@/components/forecast/forecast.css";
import { prisma } from "@/lib/db/client";
import { loadForecast } from "@/lib/forecast/store";

export const dynamic = "force-dynamic";

export default async function Page() {
  const data = await loadForecast(prisma);
  return (
    <AppShell title="Forecast" subtitle="Ist, Forecast, Vorjahr und Budget · Basis EÜR (Betriebseinnahmen)">
      <ForecastPage data={data} />
    </AppShell>
  );
}
