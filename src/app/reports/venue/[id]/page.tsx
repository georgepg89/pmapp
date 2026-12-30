import { notFound, redirect } from "next/navigation";
import { getCurrentActor } from "@/lib/auth/session";
import { getVenueHotelsReportData } from "@/modules/reports/venue-hotels-data";
import { VenuePresentationClient } from "./venue-presentation-client";

export const dynamic = "force-dynamic";

export default async function VenueExecutivePresentationPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const actor = await getCurrentActor();
  if (!actor) {
    redirect("/login");
  }

  const { id } = await params;

  let data;
  try {
    data = await getVenueHotelsReportData(actor, id);
  } catch {
    notFound();
  }

  if (!data) {
    notFound();
  }

  return <VenuePresentationClient data={data} />;
}
