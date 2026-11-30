"use client";

import GebaeudeModern from "@/app/foundation/facilities-v2/GebaeudeModern";
import type { FacilitiesV2ClientProps } from "@/app/foundation/facilities-v2/facilities-v2-types";

export default function FacilitiesV2Client(props: FacilitiesV2ClientProps) {
  return <GebaeudeModern {...props} />;
}
