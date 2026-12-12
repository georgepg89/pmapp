"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Building2, Plus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  createHotelAction,
  updateHotelBookingAction,
} from "@/modules/hotels/actions";

interface HotelRow {
  id: string;
  name: string;
  category: string;
  area: string;
  address: string;
  distanceToVenueKm: string | null;
  totalRooms: number;
  blockedRooms: number;
  guestsPerRoom: number;
  bedCapacity: number;
  nights: number;
  ratePerNight: string;
  gstPercent: string;
  currency: string;
  mealPlan: string;
  totalWithGst: string;
  contactPerson: string | null;
  contactPhone: string | null;
  status: string;
  notes: string | null;
}

const HOTEL_STATUSES = [
  "SHORTLISTED",
  "SITE_VISITED",
  "PROPOSAL_RECEIVED",
  "NEGOTIATING",
  "BLOCKED",
  "CONFIRMED",
  "REJECTED",
] as const;

export function HotelsWorkspaceClient({
  hotels,
  summary,
  canCreate,
  canEdit,
}: {
  hotels: HotelRow[];
  summary: {
    totalEventAttendees: number;
    targetAttendees: number;
    totalHotels: number;
    totalBlockedRooms: number;
    totalBlockedBeds: number;
    confirmedBeds: number;
    remainingAttendeesToPlace: number;
    coveragePercent: number;
    estimatedTotalCostInr: string;
  };
  canCreate: boolean;
  canEdit: boolean;
}) {
  const router = useRouter();
  const [showCreate, setShowCreate] = React.useState(false);
  const [areaFilter, setAreaFilter] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState("ALL");

  const [name, setName] = React.useState("");
  const [category, setCategory] = React.useState("FOUR_STAR");
  const [area, setArea] = React.useState("Marine Drive");
  const [address, setAddress] = React.useState("");
  const [distanceToVenueKm, setDistanceToVenueKm] = React.useState("");
  const [totalRooms, setTotalRooms] = React.useState("100");
  const [blockedRooms, setBlockedRooms] = React.useState("50");
  const [guestsPerRoom, setGuestsPerRoom] = React.useState("2");
  const [nights, setNights] = React.useState("3");
  const [ratePerNight, setRatePerNight] = React.useState("5500");
  const [gstPercent, setGstPercent] = React.useState("12");
  const [mealPlan, setMealPlan] = React.useState("CP (Breakfast Included)");
  const [contactPerson, setContactPerson] = React.useState("");
  const [contactPhone, setContactPhone] = React.useState("");
  const [status, setStatus] = React.useState("SHORTLISTED");
  const [notes, setNotes] = React.useState("");
  const [feedback, setFeedback] = React.useState<{ type: "ok" | "err"; text: string } | null>(
    null
  );
  const [saving, setSaving] = React.useState(false);

  const filtered = hotels.filter((h) => {
    if (statusFilter !== "ALL" && h.status !== statusFilter) return false;
    const q = areaFilter.trim().toLowerCase();
    if (!q) return true;
    return (
      h.name.toLowerCase().includes(q) ||
      h.area.toLowerCase().includes(q) ||
      h.category.toLowerCase().includes(q)
    );
  });

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    const res = await createHotelAction({
      name,
      category,
      area,
      address,
      distanceToVenueKm: distanceToVenueKm ? Number(distanceToVenueKm) : null,
      totalRooms: Number(totalRooms || 0),
      blockedRooms: Number(blockedRooms || 0),
      guestsPerRoom: Number(guestsPerRoom || 2),
      nights: Number(nights || 3),
      ratePerNight: Number(ratePerNight || 0),
      gstPercent: Number(gstPercent || 12),
      currency: "INR",
      mealPlan,
      contactPerson,
      contactPhone,
      status,
      notes,
    });
    setSaving(false);
    if (!res.ok) {
      setFeedback({ type: "err", text: res.error.message });
      return;
    }
    setName("");
    setAddress("");
    setContactPerson("");
    setContactPhone("");
    setNotes("");
    setShowCreate(false);
    setFeedback({ type: "ok", text: "Hotel added to Kochi accommodation plan." });
    router.refresh();
  }

  async function handleStatusChange(hotelId: string, nextStatus: string) {
    const res = await updateHotelBookingAction({ hotelId, status: nextStatus });
    if (!res.ok) {
      setFeedback({ type: "err", text: res.error.message });
      return;
    }
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Kochi Hotels & Attendee Accommodation
          </h1>
          <p className="text-sm text-muted-foreground">
            Track room blocks, negotiated rates, GST, and bed capacity in Kochi for{" "}
            <strong>{summary.targetAttendees.toLocaleString()} stay guests</strong>{" "}
            (out of {summary.totalEventAttendees.toLocaleString()} total event attendees; rest self-arranged).
          </p>
        </div>
        {canCreate && (
          <Button onClick={() => setShowCreate((v) => !v)}>
            <Plus className="h-4 w-4" />
            {showCreate ? "Cancel" : "Add Hotel / Room Block"}
          </Button>
        )}
      </div>

      {/* 8,000-Attendee Capacity Progress Tracker */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle>
                Attendee Stay Coverage: {summary.totalBlockedBeds.toLocaleString()} /{" "}
                {summary.targetAttendees.toLocaleString()} Attendees ({summary.coveragePercent}%)
              </CardTitle>
              <CardDescription>
                Confirmed / Blocked beds: {summary.confirmedBeds.toLocaleString()} • Remaining to
                place: {summary.remainingAttendeesToPlace.toLocaleString()} attendees
              </CardDescription>
            </div>
            <div className="text-right">
              <div className="text-xs text-muted-foreground">Estimated Stay Budget (incl. GST)</div>
              <div className="text-lg font-bold text-primary">
                INR {Number(summary.estimatedTotalCostInr).toLocaleString()}
              </div>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="h-3 w-full overflow-hidden rounded-full bg-secondary">
            <div
              className="h-full bg-primary transition-all"
              style={{ width: `${summary.coveragePercent}%` }}
            />
          </div>
          <div className="grid gap-3 text-xs sm:grid-cols-4">
            <div className="rounded-md bg-muted/40 p-2.5">
              <span className="text-muted-foreground">Shortlisted / Partner Hotels</span>
              <div className="text-base font-semibold">{summary.totalHotels}</div>
            </div>
            <div className="rounded-md bg-muted/40 p-2.5">
              <span className="text-muted-foreground">Total Rooms Blocked</span>
              <div className="text-base font-semibold">
                {summary.totalBlockedRooms.toLocaleString()} rooms
              </div>
            </div>
            <div className="rounded-md bg-muted/40 p-2.5">
              <span className="text-muted-foreground">Confirmed Bed Capacity</span>
              <div className="text-base font-semibold text-emerald-700">
                {summary.confirmedBeds.toLocaleString()} pax
              </div>
            </div>
            <div className="rounded-md bg-muted/40 p-2.5">
              <span className="text-muted-foreground">Still Needed</span>
              <div className="text-base font-semibold text-amber-700">
                {summary.remainingAttendeesToPlace.toLocaleString()} pax
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {feedback && (
        <div
          className={`rounded-md border p-3 text-sm ${
            feedback.type === "ok"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-red-200 bg-red-50 text-red-700"
          }`}
        >
          {feedback.text}
        </div>
      )}

      {showCreate && canCreate && (
        <Card>
          <CardHeader>
            <CardTitle>Add Partner / Candidate Hotel in Kochi</CardTitle>
            <CardDescription>
              Automatically calculates bed capacity (Blocked Rooms × Guests/Room) and stay cost including GST.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreate} className="grid gap-3 md:grid-cols-4">
              <Input
                required
                className="md:col-span-2"
                placeholder="Hotel Name (e.g. Grand Hyatt Kochi Bolgatty) *"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
              <select
                className="h-9 rounded-md border border-input bg-card px-2 text-xs"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              >
                <option value="FIVE_STAR">5-Star Luxury</option>
                <option value="FOUR_STAR">4-Star Business</option>
                <option value="THREE_STAR">3-Star Comfort</option>
                <option value="RESORT">Resort / Waterfront</option>
                <option value="SERVICE_APARTMENT">Service Apartments</option>
                <option value="BUDGET">Budget / Group Stay</option>
              </select>
              <Input
                required
                placeholder="Kochi Area (e.g. Edappally, Marine Drive) *"
                value={area}
                onChange={(e) => setArea(e.target.value)}
              />
              <Input
                required
                className="md:col-span-2"
                placeholder="Address *"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
              />
              <Input
                type="number"
                step="any"
                min={0}
                placeholder="Distance to Main Venue (km)"
                value={distanceToVenueKm}
                onChange={(e) => setDistanceToVenueKm(e.target.value)}
              />
              <select
                className="h-9 rounded-md border border-input bg-card px-2 text-xs"
                value={status}
                onChange={(e) => setStatus(e.target.value)}
              >
                {HOTEL_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    Status: {st.replace(/_/g, " ")}
                  </option>
                ))}
              </select>

              <div className="space-y-1">
                <label className="text-[11px] text-muted-foreground">Total Hotel Rooms</label>
                <Input
                  type="number"
                  min={0}
                  value={totalRooms}
                  onChange={(e) => setTotalRooms(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] text-muted-foreground">Rooms to Block *</label>
                <Input
                  type="number"
                  min={0}
                  required
                  value={blockedRooms}
                  onChange={(e) => setBlockedRooms(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] text-muted-foreground">Guests / Room</label>
                <Input
                  type="number"
                  min={1}
                  max={10}
                  value={guestsPerRoom}
                  onChange={(e) => setGuestsPerRoom(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] text-muted-foreground">Nights</label>
                <Input
                  type="number"
                  min={1}
                  max={30}
                  value={nights}
                  onChange={(e) => setNights(e.target.value)}
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] text-muted-foreground">Rate / Night (INR)</label>
                <Input
                  type="number"
                  step="any"
                  min={0}
                  value={ratePerNight}
                  onChange={(e) => setRatePerNight(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] text-muted-foreground">GST (%)</label>
                <Input
                  type="number"
                  step="any"
                  min={0}
                  max={100}
                  value={gstPercent}
                  onChange={(e) => setGstPercent(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] text-muted-foreground">Meal Plan</label>
                <Input value={mealPlan} onChange={(e) => setMealPlan(e.target.value)} />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] text-muted-foreground">Hotel Contact Person</label>
                <Input
                  placeholder="Sales Manager Name"
                  value={contactPerson}
                  onChange={(e) => setContactPerson(e.target.value)}
                />
              </div>

              <Input
                placeholder="Contact Phone"
                value={contactPhone}
                onChange={(e) => setContactPhone(e.target.value)}
              />
              <Input
                className="md:col-span-3"
                placeholder="Negotiation notes, shuttle bus parking, check-in terms..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />

              <div className="md:col-span-4">
                <Button type="submit" disabled={saving}>
                  {saving ? "Saving..." : "Save Hotel"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle>Hotel Room Blocks ({filtered.length})</CardTitle>
            <CardDescription>Update negotiation & booking status inline as rooms are confirmed.</CardDescription>
          </div>
          <div className="flex gap-2">
            <select
              className="h-9 rounded-md border border-input bg-card px-2 text-xs"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="ALL">All Statuses</option>
              {HOTEL_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st.replace(/_/g, " ")}
                </option>
              ))}
            </select>
            <Input
              className="w-56"
              placeholder="Search hotel or Kochi area..."
              value={areaFilter}
              onChange={(e) => setAreaFilter(e.target.value)}
            />
          </div>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          {filtered.length === 0 ? (
            <div className="py-10 text-center text-sm text-muted-foreground">
              <Building2 className="mx-auto mb-2 h-6 w-6 opacity-50" />
              No hotels added yet. Click &ldquo;Add Hotel / Room Block&rdquo; to start planning stays for {summary.targetAttendees.toLocaleString()} guests.
            </div>
          ) : (
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-border uppercase text-muted-foreground">
                  <th className="py-2 pr-3">Hotel & Kochi Area</th>
                  <th className="py-2 pr-3">Rooms & Beds</th>
                  <th className="py-2 pr-3">Rate / Night & GST</th>
                  <th className="py-2 pr-3">Est. Total (incl. GST)</th>
                  <th className="py-2 pr-3">Contact</th>
                  <th className="py-2">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filtered.map((h) => (
                  <tr key={h.id} className="hover:bg-muted/40">
                    <td className="py-3 pr-3">
                      <div className="font-semibold text-sm">{h.name}</div>
                      <div className="text-muted-foreground">
                        {h.area} • {h.category.replace(/_/g, " ")}
                        {h.distanceToVenueKm ? ` • ${h.distanceToVenueKm} km to venue` : ""}
                      </div>
                    </td>
                    <td className="py-3 pr-3">
                      <div className="font-semibold">{h.blockedRooms} rooms ({h.bedCapacity} pax)</div>
                      <div className="text-muted-foreground">
                        {h.guestsPerRoom}/room • {h.nights} nights • {h.mealPlan}
                      </div>
                    </td>
                    <td className="py-3 pr-3 font-mono">
                      <div>{h.currency} {Number(h.ratePerNight).toLocaleString()}</div>
                      <div className="text-muted-foreground">+ {h.gstPercent}% GST</div>
                    </td>
                    <td className="py-3 pr-3 font-mono font-semibold text-primary">
                      {h.currency} {Number(h.totalWithGst).toLocaleString()}
                    </td>
                    <td className="py-3 pr-3 text-muted-foreground">
                      <div>{h.contactPerson ?? "—"}</div>
                      <div>{h.contactPhone ?? ""}</div>
                    </td>
                    <td className="py-3">
                      {canEdit ? (
                        <select
                          className="rounded border border-input bg-card px-2 py-1 text-xs"
                          value={h.status}
                          onChange={(e) => handleStatusChange(h.id, e.target.value)}
                        >
                          {HOTEL_STATUSES.map((st) => (
                            <option key={st} value={st}>
                              {st.replace(/_/g, " ")}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <Badge variant="outline">{h.status}</Badge>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
