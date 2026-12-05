import type { PrismaClient } from "@prisma/client";

export const REPORT_KIND_KEY = "trafficReportKind";

/** Welcher Bericht zuletzt eingelesen wurde: "traffic" (Fehlen im Bericht = beendet) oder "kampagne" (Status je Angebot). */
export async function setReportKind(prisma: PrismaClient, kind: "traffic" | "kampagne"): Promise<void> {
  await prisma.appSetting.upsert({ where: { key: REPORT_KIND_KEY }, create: { key: REPORT_KIND_KEY, value: kind }, update: { value: kind } });
}

export async function getReportKind(prisma: PrismaClient): Promise<"traffic" | "kampagne" | null> {
  const row = await prisma.appSetting.findUnique({ where: { key: REPORT_KIND_KEY } });
  return row?.value === "kampagne" ? "kampagne" : row?.value === "traffic" ? "traffic" : null;
}
