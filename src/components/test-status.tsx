import { Badge } from "@/components/ui";
import { windowState } from "@/lib/timing";

export function TestStatusBadge({
  status,
  windowStart,
  windowEnd,
}: {
  status: "DRAFT" | "PUBLISHED";
  windowStart: Date;
  windowEnd: Date;
}) {
  if (status === "DRAFT") return <Badge>Draft</Badge>;
  const ws = windowState(new Date(), windowStart, windowEnd);
  if (ws === "UPCOMING") return <Badge color="sage">Scheduled</Badge>;
  if (ws === "LIVE") return <Badge color="green">Live now</Badge>;
  return <Badge color="brand">Closed</Badge>;
}
