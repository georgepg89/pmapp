import { redirect } from "next/navigation";
import { requireSession } from "@/lib/auth/session";
import { hasPermission } from "@/lib/authz/permissions";
import { listAuthorizedHotels } from "@/modules/hotels/service";
import { HotelsWorkspaceClient } from "./hotels-client";

export default async function HotelsPage() {
  const actor = await requireSession();
  if (!hasPermission(actor, "survey:view")) {
    redirect("/");
  }

  const { hotels, summary } = await listAuthorizedHotels(actor);

  return (
    <HotelsWorkspaceClient
      canCreate={hasPermission(actor, "survey:create")}
      canEdit={hasPermission(actor, "survey:edit")}
      summary={summary}
      hotels={hotels.map((h) => ({
        id: h.id,
        name: h.name,
        category: h.category,
        area: h.area,
        address: h.address,
        distanceToVenueKm: h.distanceToVenueKm ? h.distanceToVenueKm.toString() : null,
        totalRooms: h.totalRooms,
        blockedRooms: h.blockedRooms,
        guestsPerRoom: h.guestsPerRoom,
        bedCapacity: h.bedCapacity,
        nights: h.nights,
        ratePerNight: h.ratePerNight.toFixed(2),
        gstPercent: h.gstPercent.toFixed(2),
        currency: h.currency,
        mealPlan: h.mealPlan,
        totalWithGst: h.totalWithGst.toFixed(2),
        contactPerson: h.contactPerson,
        contactPhone: h.contactPhone,
        status: h.status,
        notes: h.notes,
      }))}
    />
  );
}
