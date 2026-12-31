"use client";

import * as React from "react";
import { Building2, CheckCircle2, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

interface YesNoAnswer {
  choice: "" | "Yes" | "No";
  details: string;
}

interface DateWindowRankState {
  from: string;
  to: string;
}

const HOTEL_TYPE_CHOICES = [
  { code: "BUDGET", label: "Standard" },
  { code: "THREE_STAR", label: "3-star" },
  { code: "FOUR_STAR", label: "4-star" },
  { code: "FIVE_STAR", label: "5-star" },
] as const;

const RANK_LABELS = [
  "Option 1 (1st Choice — Highest Inventory / Lowest Price)",
  "Option 2 (2nd Choice)",
  "Option 3 (3rd Choice)",
  "Option 4 (4th Choice)",
] as const;

function resolveRankValue(rank: DateWindowRankState): string {
  const f = rank.from.trim();
  const t = rank.to.trim();
  if (f && t) return `${f} to ${t}`;
  return f || t;
}

export function HotelQuestionnaireClient({
  prefill,
  invalidLink,
}: {
  prefill: {
    hotelId: string;
    sig: string;
    hotelName: string;
    address: string;
    hotelType: "BUDGET" | "THREE_STAR" | "FOUR_STAR" | "FIVE_STAR";
  } | null;
  invalidLink: boolean;
}) {
  // 1. Hotel Details
  const [hotelName, setHotelName] = React.useState(prefill?.hotelName ?? "");
  const [address, setAddress] = React.useState(prefill?.address ?? "");
  const [hotelType, setHotelType] = React.useState<
    "" | "BUDGET" | "THREE_STAR" | "FOUR_STAR" | "FIVE_STAR"
  >(prefill?.hotelType ?? "");
  const [hotelTypeNotes, setHotelTypeNotes] = React.useState("");
  const [contactPerson, setContactPerson] = React.useState("");
  const [contactPhone, setContactPhone] = React.useState("");
  const [contactEmail, setContactEmail] = React.useState("");

  // 2. Check-In, Check-Out & Room Inventory (7-Night Min. / Flat Room Block)
  const [checkInTime, setCheckInTime] = React.useState("");
  const [checkInFlexible, setCheckInFlexible] = React.useState<"" | "Yes" | "No">("");
  const [checkOutTime, setCheckOutTime] = React.useState("");
  const [checkOutFlexible, setCheckOutFlexible] = React.useState<"" | "Yes" | "No">("");
  const [totalRoomsAvailable, setTotalRoomsAvailable] = React.useState("");
  const [totalRoomsNotes, setTotalRoomsNotes] = React.useState("");

  const [singleRoomsAvailable, setSingleRoomsAvailable] = React.useState("");
  const [singleRoomSize, setSingleRoomSize] = React.useState("");
  const [singleRoomsBlockable, setSingleRoomsBlockable] = React.useState("");
  const [singleRoomsBlockableNotes, setSingleRoomsBlockableNotes] = React.useState("");
  const [singleRoomRate, setSingleRoomRate] = React.useState("");
  const [singleRoomGst, setSingleRoomGst] = React.useState("");

  const [doubleRoomsAvailable, setDoubleRoomsAvailable] = React.useState("");
  const [doubleRoomSize, setDoubleRoomSize] = React.useState("");
  const [doubleRoomsBlockable, setDoubleRoomsBlockable] = React.useState("");
  const [doubleRoomsBlockableNotes, setDoubleRoomsBlockableNotes] = React.useState("");
  const [doubleRoomRate, setDoubleRoomRate] = React.useState("");
  const [doubleRoomGst, setDoubleRoomGst] = React.useState("");

  const [familyRoomsAvailable, setFamilyRoomsAvailable] = React.useState("");
  const [familyRoomSize, setFamilyRoomSize] = React.useState("");
  const [familyRoomsBlockable, setFamilyRoomsBlockable] = React.useState("");
  const [familyRoomsBlockableNotes, setFamilyRoomsBlockableNotes] = React.useState("");
  const [familyRoomRate, setFamilyRoomRate] = React.useState("");
  const [familyRoomGst, setFamilyRoomGst] = React.useState("");

  const [suitesAvailable, setSuitesAvailable] = React.useState("");
  const [suiteSize, setSuiteSize] = React.useState("");
  const [suitesBlockable, setSuitesBlockable] = React.useState("");
  const [suitesBlockableNotes, setSuitesBlockableNotes] = React.useState("");
  const [suiteRate, setSuiteRate] = React.useState("");
  const [suiteGst, setSuiteGst] = React.useState("");

  // 3. Dining & Hotel Facilities
  const [restaurantAvailable, setRestaurantAvailable] = React.useState<YesNoAnswer>({
    choice: "",
    details: "",
  });
  const [breakfastIncluded, setBreakfastIncluded] = React.useState<YesNoAnswer>({
    choice: "",
    details: "",
  });
  const [busParkingAvailable, setBusParkingAvailable] = React.useState<YesNoAnswer>({
    choice: "",
    details: "",
  });
  const [meetingRoomsLobby, setMeetingRoomsLobby] = React.useState<YesNoAnswer>({
    choice: "",
    details: "",
  });
  const [welcomeDeskLobby, setWelcomeDeskLobby] = React.useState<YesNoAnswer>({
    choice: "",
    details: "",
  });
  const [swimmingPoolAvailable, setSwimmingPoolAvailable] = React.useState<YesNoAnswer>({
    choice: "",
    details: "",
  });

  // 4. Commercial & Room Block Terms (Fact Sheet Alignment)
  const [flatRoomBlock7Nights, setFlatRoomBlock7Nights] = React.useState<YesNoAnswer>({
    choice: "",
    details: "",
  });
  const [complimentaryRatio1to20, setComplimentaryRatio1to20] = React.useState<YesNoAnswer>({
    choice: "",
    details: "",
  });
  const [commission10PercentOffer, setCommission10PercentOffer] = React.useState<YesNoAnswer>({
    choice: "",
    details: "",
  });
  const [meetingPlannerPoints, setMeetingPlannerPoints] = React.useState<YesNoAnswer>({
    choice: "",
    details: "",
  });
  const [advanceOnlineBooking8to12Months, setAdvanceOnlineBooking8to12Months] =
    React.useState<YesNoAnswer>({
      choice: "",
      details: "",
    });

  // Date Window Preference Ranking (Options 1 - 4)
  const [dateRanks, setDateRanks] = React.useState<DateWindowRankState[]>([
    { from: "", to: "" },
    { from: "", to: "" },
    { from: "", to: "" },
    { from: "", to: "" },
  ]);

  const [additionalComments, setAdditionalComments] = React.useState("");
  // Submission Details
  const [submittedByName, setSubmittedByName] = React.useState("");
  const [submittedByContact, setSubmittedByContact] = React.useState("");
  const [submissionDate, setSubmissionDate] = React.useState(() => {
    const now = new Date();
    const ist = new Date(now.getTime() + 5.5 * 60 * 60 * 1000);
    return ist.toISOString().slice(0, 10);
  });
  const [website, setWebsite] = React.useState(""); // honeypot

  const [submitting, setSubmitting] = React.useState(false);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
  const [submittedHotelName, setSubmittedHotelName] = React.useState<string | null>(null);

  function updateRank(index: number, patch: Partial<DateWindowRankState>) {
    setDateRanks((prev) =>
      prev.map((item, idx) => (idx === index ? { ...item, ...patch } : item))
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);

    if (hotelName.trim().length < 2) {
      setErrorMsg("Please enter the name of the hotel.");
      return;
    }
    if (address.trim().length < 3) {
      setErrorMsg("Please enter the hotel address / location.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/public/hotel-questionnaire", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          hotelId: prefill?.hotelId ?? "",
          sig: prefill?.sig ?? "",
          website,
          hotelName,
          address,
          hotelType: hotelType || "FOUR_STAR",
          hotelTypeNotes,
          contactPerson,
          contactPhone,
          contactEmail,
          checkInTime,
          checkInFlexible,
          checkOutTime,
          checkOutFlexible,
          totalRoomsAvailable,
          totalRoomsNotes,
          singleRoomsAvailable,
          singleRoomSize,
          singleRoomsBlockable,
          singleRoomsBlockableNotes,
          singleRoomRate,
          singleRoomGst,
          doubleRoomsAvailable,
          doubleRoomSize,
          doubleRoomsBlockable,
          doubleRoomsBlockableNotes,
          doubleRoomRate,
          doubleRoomGst,
          familyRoomsAvailable,
          familyRoomSize,
          familyRoomsBlockable,
          familyRoomsBlockableNotes,
          familyRoomRate,
          familyRoomGst,
          suitesAvailable,
          suiteSize,
          suitesBlockable,
          suitesBlockableNotes,
          suiteRate,
          suiteGst,
          restaurantAvailable,
          breakfastIncluded,
          busParkingAvailable,
          meetingRoomsLobby,
          welcomeDeskLobby,
          swimmingPoolAvailable,
          flatRoomBlock7Nights,
          complimentaryRatio1to20,
          commission10PercentOffer,
          meetingPlannerPoints,
          advanceOnlineBooking8to12Months,
          dateWindowOption1: resolveRankValue(dateRanks[0] ?? { from: "", to: "" }),
          dateWindowOption2: resolveRankValue(dateRanks[1] ?? { from: "", to: "" }),
          dateWindowOption3: resolveRankValue(dateRanks[2] ?? { from: "", to: "" }),
          dateWindowOption4: resolveRankValue(dateRanks[3] ?? { from: "", to: "" }),
          additionalComments,
          submittedByName,
          submittedByContact,
          submissionDate,
        }),
      });
      const payload = (await res.json()) as {
        ok: boolean;
        data?: { hotelName?: string };
        error?: { message?: string };
      };
      if (!res.ok || !payload.ok) {
        setErrorMsg(payload.error?.message ?? "Could not submit form. Please try again.");
        setSubmitting(false);
        return;
      }
      setSubmittedHotelName(payload.data?.hotelName ?? hotelName);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch {
      setErrorMsg("Network error while submitting. Please check your connection and try again.");
    } finally {
      setSubmitting(false);
    }
  }

  if (invalidLink) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-4">
        <Card className="w-full max-w-md border-amber-200">
          <CardHeader>
            <CardTitle className="text-lg">Questionnaire Link Not Valid</CardTitle>
            <CardDescription>
              This hotel link appears to be incomplete or expired. Please ask the event coordinator
              to share the form link again.
            </CardDescription>
          </CardHeader>
        </Card>
      </div>
    );
  }

  if (submittedHotelName) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-4">
        <Card className="w-full max-w-lg border-emerald-200 shadow-sm">
          <CardHeader className="text-center">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
              <CheckCircle2 className="h-7 w-7" />
            </div>
            <CardTitle className="text-xl text-emerald-900">
              Thank You! Questionnaire Submitted
            </CardTitle>
            <CardDescription className="text-sm">
              We have received the RFP &amp; Room Block details for{" "}
              <strong className="text-foreground">{submittedHotelName}</strong>. Our Rooming
              Coordination team has been notified and will review your response shortly.
            </CardDescription>
          </CardHeader>
          <CardContent className="text-center text-xs text-muted-foreground">
            You may safely close this page now.
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 px-3 py-6 sm:px-6 sm:py-10">
      <div className="mx-auto max-w-3xl space-y-6">
        {/* Header */}
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#0A2E36]/10 text-[#0A2E36]">
              <Building2 className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
                Hotel RFP &amp; Room Block Questionnaire
              </h1>
              <p className="mt-1 text-sm text-muted-foreground">
                Please fill in the room inventory, per-night rates &amp; GST %, facilities, room
                block terms, and date window preference ranking below, then click{" "}
                <strong>Submit Questionnaire</strong>.
              </p>
            </div>
          </div>
        </div>

        {errorMsg && (
          <div className="rounded-lg border border-red-200 bg-red-50 p-3.5 text-sm text-red-700">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Anti-spam honeypot */}
          <input
            type="text"
            name="website"
            tabIndex={-1}
            autoComplete="off"
            value={website}
            onChange={(e) => setWebsite(e.target.value)}
            className="hidden"
          />

          {/* SECTION 1: HOTEL DETAILS */}
          <Card className="bg-white shadow-sm">
            <CardHeader className="border-b border-slate-100 pb-3">
              <CardTitle className="text-base font-bold text-[#1E3A8A]">
                1. Hotel Details
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 pt-5">
              <div className="space-y-1.5">
                <label className="text-sm font-semibold text-slate-800">
                  Name of the hotel <span className="text-red-500">*</span>
                </label>
                <Input
                  required
                  placeholder="Enter full hotel name"
                  value={hotelName}
                  onChange={(e) => setHotelName(e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-sm font-semibold text-slate-800">
                  Address / location <span className="text-red-500">*</span>
                </label>
                <textarea
                  required
                  rows={2}
                  placeholder="Enter full address and landmark / area"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="w-full rounded-md border border-input bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
                />
              </div>

              <div className="space-y-2">
                <label className="text-sm font-semibold text-slate-800">Hotel type</label>
                <div className="grid gap-2 sm:grid-cols-2">
                  <select
                    value={hotelType}
                    onChange={(e) =>
                      setHotelType(
                        e.target.value as "" | "BUDGET" | "THREE_STAR" | "FOUR_STAR" | "FIVE_STAR"
                      )
                    }
                    className="h-10 rounded-md border border-input bg-white px-3 text-sm font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-primary/30"
                  >
                    <option value="">Select Star Rating...</option>
                    {HOTEL_TYPE_CHOICES.map((opt) => (
                      <option key={opt.code} value={opt.code}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                  <Input
                    placeholder="Optional remarks about star rating..."
                    value={hotelTypeNotes}
                    onChange={(e) => setHotelTypeNotes(e.target.value)}
                    className="text-sm"
                  />
                </div>
              </div>

              <div className="grid gap-3 border-t border-slate-100 pt-4 sm:grid-cols-3">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">
                    Contact Person Name (optional)
                  </label>
                  <Input
                    placeholder="e.g. Sales Manager Name"
                    value={contactPerson}
                    onChange={(e) => setContactPerson(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">
                    Contact Phone (optional)
                  </label>
                  <Input
                    placeholder="e.g. +91 98..."
                    value={contactPhone}
                    onChange={(e) => setContactPhone(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">
                    Contact Email (optional)
                  </label>
                  <Input
                    type="email"
                    placeholder="e.g. sales@hotel.com"
                    value={contactEmail}
                    onChange={(e) => setContactEmail(e.target.value)}
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* SECTION 2: CHECK-IN, CHECK-OUT AND ROOM INVENTORY (7-NIGHT MIN. / FLAT ROOM BLOCK) */}
          <Card className="bg-white shadow-sm">
            <CardHeader className="border-b border-slate-100 pb-3">
              <CardTitle className="text-base font-bold text-[#1E3A8A]">
                2. Check-In, Check-Out and Room Inventory (7-Night Min. / Flat Room Block)
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-5 pt-5">
              {/* Check-in time + Flexible? */}
              <div className="space-y-1.5">
                <label className="text-sm font-semibold text-slate-800">
                  What is the check-in time? Is it flexible?
                </label>
                <div className="grid gap-2 sm:grid-cols-2">
                  <Input
                    placeholder="Check-in time (e.g. 2:00 PM)"
                    value={checkInTime}
                    onChange={(e) => setCheckInTime(e.target.value)}
                  />
                  <select
                    value={checkInFlexible}
                    onChange={(e) =>
                      setCheckInFlexible(e.target.value as "" | "Yes" | "No")
                    }
                    className="h-10 rounded-md border border-input bg-white px-3 text-sm font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-primary/30"
                  >
                    <option value="">Flexible? — Select Yes / No...</option>
                    <option value="Yes">Flexible: Yes</option>
                    <option value="No">Flexible: No</option>
                  </select>
                </div>
              </div>

              {/* Check-out time + Flexible? */}
              <div className="space-y-1.5">
                <label className="text-sm font-semibold text-slate-800">
                  What is the check-out time? Is it flexible?
                </label>
                <div className="grid gap-2 sm:grid-cols-2">
                  <Input
                    placeholder="Check-out time (e.g. 12:00 PM)"
                    value={checkOutTime}
                    onChange={(e) => setCheckOutTime(e.target.value)}
                  />
                  <select
                    value={checkOutFlexible}
                    onChange={(e) =>
                      setCheckOutFlexible(e.target.value as "" | "Yes" | "No")
                    }
                    className="h-10 rounded-md border border-input bg-white px-3 text-sm font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-primary/30"
                  >
                    <option value="">Flexible? — Select Yes / No...</option>
                    <option value="Yes">Flexible: Yes</option>
                    <option value="No">Flexible: No</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-sm font-semibold text-slate-800">
                  How many rooms are available in total?
                </label>
                <div className="grid gap-2 sm:grid-cols-3">
                  <Input
                    placeholder="Total rooms (e.g. 150)"
                    value={totalRoomsAvailable}
                    onChange={(e) => setTotalRoomsAvailable(e.target.value)}
                  />
                  <Input
                    placeholder="Additional details (optional)"
                    value={totalRoomsNotes}
                    onChange={(e) => setTotalRoomsNotes(e.target.value)}
                    className="sm:col-span-2"
                  />
                </div>
              </div>

              {/* Single Rooms */}
              <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50/50 p-4">
                <div className="text-xs font-bold uppercase tracking-wide text-[#176C76]">
                  Single Occupancy Rooms
                </div>
                <div className="space-y-1.5">
                  <label className="text-sm font-semibold text-slate-800">
                    How many single rooms are available? Include room size.
                  </label>
                  <div className="grid gap-2 sm:grid-cols-3">
                    <Input
                      placeholder="No. of rooms (e.g. 40)"
                      value={singleRoomsAvailable}
                      onChange={(e) => setSingleRoomsAvailable(e.target.value)}
                      className="bg-white"
                    />
                    <Input
                      placeholder="Room size (e.g. 280 sq. ft.)"
                      value={singleRoomSize}
                      onChange={(e) => setSingleRoomSize(e.target.value)}
                      className="bg-white sm:col-span-2"
                    />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <label className="text-sm font-semibold text-slate-800">
                    How many single rooms can be blocked for us (flat room block)?
                  </label>
                  <div className="grid gap-2 sm:grid-cols-3">
                    <Input
                      placeholder="Blockable count (e.g. 25)"
                      value={singleRoomsBlockable}
                      onChange={(e) => setSingleRoomsBlockable(e.target.value)}
                      className="bg-white"
                    />
                    <Input
                      placeholder="Notes (optional)"
                      value={singleRoomsBlockableNotes}
                      onChange={(e) => setSingleRoomsBlockableNotes(e.target.value)}
                      className="bg-white sm:col-span-2"
                    />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <label className="text-sm font-semibold text-slate-800">
                    Single occupancy room rate / charges per night &amp; applicable GST %
                  </label>
                  <div className="grid gap-2 sm:grid-cols-3">
                    <Input
                      placeholder="Rate per night (₹) e.g. 5500"
                      value={singleRoomRate}
                      onChange={(e) => setSingleRoomRate(e.target.value)}
                      className="bg-white sm:col-span-2"
                    />
                    <Input
                      placeholder="GST % (e.g. 12)"
                      value={singleRoomGst}
                      onChange={(e) => setSingleRoomGst(e.target.value)}
                      className="bg-white"
                    />
                  </div>
                </div>
              </div>

              {/* Double Rooms */}
              <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50/50 p-4">
                <div className="text-xs font-bold uppercase tracking-wide text-[#176C76]">
                  Double Rooms
                </div>
                <div className="space-y-1.5">
                  <label className="text-sm font-semibold text-slate-800">
                    How many double rooms are available? Include room size.
                  </label>
                  <div className="grid gap-2 sm:grid-cols-3">
                    <Input
                      placeholder="No. of rooms (e.g. 100)"
                      value={doubleRoomsAvailable}
                      onChange={(e) => setDoubleRoomsAvailable(e.target.value)}
                      className="bg-white"
                    />
                    <Input
                      placeholder="Room size (e.g. 320 sq. ft. / King & Twin)"
                      value={doubleRoomSize}
                      onChange={(e) => setDoubleRoomSize(e.target.value)}
                      className="bg-white sm:col-span-2"
                    />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <label className="text-sm font-semibold text-slate-800">
                    How many double rooms can be blocked for us (flat room block)?
                  </label>
                  <div className="grid gap-2 sm:grid-cols-3">
                    <Input
                      placeholder="Blockable count (e.g. 60)"
                      value={doubleRoomsBlockable}
                      onChange={(e) => setDoubleRoomsBlockable(e.target.value)}
                      className="bg-white"
                    />
                    <Input
                      placeholder="Notes (optional)"
                      value={doubleRoomsBlockableNotes}
                      onChange={(e) => setDoubleRoomsBlockableNotes(e.target.value)}
                      className="bg-white sm:col-span-2"
                    />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <label className="text-sm font-semibold text-slate-800">
                    Double room rate / charges per night &amp; applicable GST %
                  </label>
                  <div className="grid gap-2 sm:grid-cols-3">
                    <Input
                      placeholder="Rate per night (₹) e.g. 6500"
                      value={doubleRoomRate}
                      onChange={(e) => setDoubleRoomRate(e.target.value)}
                      className="bg-white sm:col-span-2"
                    />
                    <Input
                      placeholder="GST % (e.g. 12)"
                      value={doubleRoomGst}
                      onChange={(e) => setDoubleRoomGst(e.target.value)}
                      className="bg-white"
                    />
                  </div>
                </div>
              </div>

              {/* Family Rooms */}
              <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50/50 p-4">
                <div className="text-xs font-bold uppercase tracking-wide text-[#176C76]">
                  Family Rooms
                </div>
                <div className="space-y-1.5">
                  <label className="text-sm font-semibold text-slate-800">
                    How many family rooms are available? Include room size.
                  </label>
                  <div className="grid gap-2 sm:grid-cols-3">
                    <Input
                      placeholder="No. of rooms (e.g. 20)"
                      value={familyRoomsAvailable}
                      onChange={(e) => setFamilyRoomsAvailable(e.target.value)}
                      className="bg-white"
                    />
                    <Input
                      placeholder="Room size (e.g. 480 sq. ft.)"
                      value={familyRoomSize}
                      onChange={(e) => setFamilyRoomSize(e.target.value)}
                      className="bg-white sm:col-span-2"
                    />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <label className="text-sm font-semibold text-slate-800">
                    How many family rooms can be blocked for us (flat room block)?
                  </label>
                  <div className="grid gap-2 sm:grid-cols-3">
                    <Input
                      placeholder="Blockable count (e.g. 15)"
                      value={familyRoomsBlockable}
                      onChange={(e) => setFamilyRoomsBlockable(e.target.value)}
                      className="bg-white"
                    />
                    <Input
                      placeholder="Notes (optional)"
                      value={familyRoomsBlockableNotes}
                      onChange={(e) => setFamilyRoomsBlockableNotes(e.target.value)}
                      className="bg-white sm:col-span-2"
                    />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <label className="text-sm font-semibold text-slate-800">
                    Family room rate / charges per night &amp; applicable GST %
                  </label>
                  <div className="grid gap-2 sm:grid-cols-3">
                    <Input
                      placeholder="Rate per night (₹) e.g. 8500"
                      value={familyRoomRate}
                      onChange={(e) => setFamilyRoomRate(e.target.value)}
                      className="bg-white sm:col-span-2"
                    />
                    <Input
                      placeholder="GST % (e.g. 18)"
                      value={familyRoomGst}
                      onChange={(e) => setFamilyRoomGst(e.target.value)}
                      className="bg-white"
                    />
                  </div>
                </div>
              </div>

              {/* Suites */}
              <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50/50 p-4">
                <div className="text-xs font-bold uppercase tracking-wide text-[#176C76]">
                  Suites
                </div>
                <div className="space-y-1.5">
                  <label className="text-sm font-semibold text-slate-800">
                    How many suites are available? Include suite size.
                  </label>
                  <div className="grid gap-2 sm:grid-cols-3">
                    <Input
                      placeholder="No. of suites (e.g. 10)"
                      value={suitesAvailable}
                      onChange={(e) => setSuitesAvailable(e.target.value)}
                      className="bg-white"
                    />
                    <Input
                      placeholder="Suite size (e.g. 650 sq. ft.)"
                      value={suiteSize}
                      onChange={(e) => setSuiteSize(e.target.value)}
                      className="bg-white sm:col-span-2"
                    />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <label className="text-sm font-semibold text-slate-800">
                    How many suites can be blocked for us (flat room block)?
                  </label>
                  <div className="grid gap-2 sm:grid-cols-3">
                    <Input
                      placeholder="Blockable count (e.g. 5)"
                      value={suitesBlockable}
                      onChange={(e) => setSuitesBlockable(e.target.value)}
                      className="bg-white"
                    />
                    <Input
                      placeholder="Notes (optional)"
                      value={suitesBlockableNotes}
                      onChange={(e) => setSuitesBlockableNotes(e.target.value)}
                      className="bg-white sm:col-span-2"
                    />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <label className="text-sm font-semibold text-slate-800">
                    Suite rate / charges per night &amp; applicable GST %
                  </label>
                  <div className="grid gap-2 sm:grid-cols-3">
                    <Input
                      placeholder="Rate per night (₹) e.g. 14000"
                      value={suiteRate}
                      onChange={(e) => setSuiteRate(e.target.value)}
                      className="bg-white sm:col-span-2"
                    />
                    <Input
                      placeholder="GST % (e.g. 18)"
                      value={suiteGst}
                      onChange={(e) => setSuiteGst(e.target.value)}
                      className="bg-white"
                    />
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* SECTION 3: DINING AND HOTEL FACILITIES */}
          <Card className="bg-white shadow-sm">
            <CardHeader className="border-b border-slate-100 pb-3">
              <CardTitle className="text-base font-bold text-[#1E3A8A]">
                3. Dining and Hotel Facilities
              </CardTitle>
            </CardHeader>
            <CardContent className="divide-y divide-slate-100 pt-2">
              <YesNoSelectRow
                label="Is a regular restaurant available in the hotel?"
                placeholder="Optional details (seating capacity, timings, cuisine)..."
                value={restaurantAvailable}
                onChange={setRestaurantAvailable}
              />
              <YesNoSelectRow
                label="Is complimentary daily breakfast included for every delegate? If yes, specify the type."
                detailsLabel="Breakfast type (if Yes):"
                placeholder="e.g. Buffet breakfast (Indian & Continental), timings..."
                value={breakfastIncluded}
                onChange={setBreakfastIncluded}
              />
              <YesNoSelectRow
                label="Is there sufficient space for a bus staging/parking area outside the hotel and/or public transit access?"
                placeholder="Optional details (coach bays, public transit access)..."
                value={busParkingAvailable}
                onChange={setBusParkingAvailable}
              />
              <YesNoSelectRow
                label="Will a designated meeting room be available to organize volunteers and delegate groups near/in the lobby?"
                placeholder="Optional details (complimentary/chargeable, capacity)..."
                value={meetingRoomsLobby}
                onChange={setMeetingRoomsLobby}
              />
              <YesNoSelectRow
                label="Will space be available for a welcome desk in the lobby to greet and assist delegates?"
                placeholder="Optional details (table & chairs in main lobby)..."
                value={welcomeDeskLobby}
                onChange={setWelcomeDeskLobby}
              />
              <YesNoSelectRow
                label="Is a swimming pool available?"
                placeholder="Optional details (timings, indoor/outdoor)..."
                value={swimmingPoolAvailable}
                onChange={setSwimmingPoolAvailable}
              />
            </CardContent>
          </Card>

          {/* SECTION 4: COMMERCIAL & ROOM BLOCK TERMS (FACT SHEET ALIGNMENT) */}
          <Card className="bg-white shadow-sm">
            <CardHeader className="border-b border-slate-100 pb-3">
              <CardTitle className="text-base font-bold text-[#1E3A8A]">
                4. Commercial &amp; Room Block Terms (Fact Sheet Alignment)
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6 pt-2">
              <div className="divide-y divide-slate-100">
                <YesNoSelectRow
                  label="Can you provide a flat room block for a 7-night minimum (up to 10+ nights) at competitive commissioned rates?"
                  placeholder="Optional details (max nights, rate flexibility)..."
                  value={flatRoomBlock7Nights}
                  onChange={setFlatRoomBlock7Nights}
                />
                <YesNoSelectRow
                  label="Can you provide 1 complimentary room night per 20 room nights booked (1:20 ratio or better)?"
                  placeholder="Optional details (e.g. 1:15 ratio, cumulative calculation)..."
                  value={complimentaryRatio1to20}
                  onChange={setComplimentaryRatio1to20}
                />
                <YesNoSelectRow
                  label="Can you offer a 10% commission (or better) on all delegate room revenue booked in the block?"
                  placeholder="Optional details (commission % and payment schedule)..."
                  value={commission10PercentOffer}
                  onChange={setCommission10PercentOffer}
                />
                <YesNoSelectRow
                  label="Are meeting planner points awarded on the room block per your hotel's planner policy?"
                  placeholder="Optional details (loyalty program / points cap)..."
                  value={meetingPlannerPoints}
                  onChange={setMeetingPlannerPoints}
                />
                <YesNoSelectRow
                  label="Can reservations be booked 8–12 months in advance via an online booking link/code with a 1-night deposit guarantee?"
                  placeholder="Optional details (booking window, cancellation / deposit terms)..."
                  value={advanceOnlineBooking8to12Months}
                  onChange={setAdvanceOnlineBooking8to12Months}
                />
              </div>

              {/* Date Window Preference Ranking Table */}
              <div className="space-y-2.5 border-t border-slate-200 pt-5">
                <div className="text-sm font-bold text-[#1E3A8A]">
                  Date Window Preference Ranking (Option 1 = Highest Inventory / Lowest Price):
                </div>
                <div className="overflow-hidden rounded-lg border border-slate-200">
                  <div className="hidden grid-cols-12 bg-[#1E3A8A] px-4 py-2.5 text-xs font-semibold text-white sm:grid">
                    <div className="col-span-6">
                      Preference Rank (Highest Inventory / Lowest Price)
                    </div>
                    <div className="col-span-6">Enter Custom Date Window (From – To)</div>
                  </div>
                  <div className="divide-y divide-slate-200">
                    {RANK_LABELS.map((rankLabel, idx) => {
                      const rank = dateRanks[idx] ?? { from: "", to: "" };
                      return (
                        <div
                          key={rankLabel}
                          className="grid gap-2.5 bg-white p-3.5 sm:grid-cols-12 sm:items-center"
                        >
                          <div className="text-sm font-semibold text-slate-800 sm:col-span-6">
                            {rankLabel}
                          </div>
                          <div className="grid grid-cols-2 gap-2 sm:col-span-6">
                            <div className="space-y-1">
                              <label className="text-[11px] font-medium text-slate-500">From</label>
                              <Input
                                type="date"
                                aria-label={`Option ${idx + 1} From Date`}
                                value={rank.from}
                                onChange={(e) => updateRank(idx, { from: e.target.value })}
                                className="h-9 text-xs"
                              />
                            </div>
                            <div className="space-y-1">
                              <label className="text-[11px] font-medium text-slate-500">To</label>
                              <Input
                                type="date"
                                aria-label={`Option ${idx + 1} To Date`}
                                value={rank.to}
                                onChange={(e) => updateRank(idx, { to: e.target.value })}
                                className="h-9 text-xs"
                              />
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="space-y-1.5 border-t border-slate-100 pt-4">
                <label className="text-sm font-semibold text-slate-800">
                  Any additional comments, group rates, or incentives you wish to add?
                </label>
                <textarea
                  rows={3}
                  placeholder="Share any additional information, group rates, concessions, or incentives..."
                  value={additionalComments}
                  onChange={(e) => setAdditionalComments(e.target.value)}
                  className="w-full rounded-md border border-input bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
                />
              </div>
            </CardContent>
          </Card>

          {/* SECTION 5: SUBMISSION DETAILS */}
          <Card className="bg-white shadow-sm">
            <CardHeader className="border-b border-slate-100 pb-3">
              <CardTitle className="text-base font-bold text-[#1E3A8A]">
                5. Submission Details
              </CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4 pt-5 sm:grid-cols-3">
              <div className="space-y-1.5">
                <label className="text-sm font-semibold text-slate-800">
                  1. Name of the Person Submitting the Form <span className="text-red-500">*</span>
                </label>
                <Input
                  required
                  placeholder="Enter full name"
                  value={submittedByName}
                  onChange={(e) => setSubmittedByName(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-sm font-semibold text-slate-800">
                  2. Contact Number <span className="text-red-500">*</span>
                </label>
                <Input
                  required
                  placeholder="e.g. +91 98..."
                  value={submittedByContact}
                  onChange={(e) => setSubmittedByContact(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-sm font-semibold text-slate-800">
                  3. Date of Submission <span className="text-red-500">*</span>
                </label>
                <Input
                  type="date"
                  required
                  value={submissionDate}
                  onChange={(e) => setSubmissionDate(e.target.value)}
                />
              </div>
            </CardContent>
          </Card>

          {/* Submit */}
          <div className="flex flex-col items-stretch justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center">
            <p className="text-xs text-muted-foreground">
              Your responses will be sent directly to our Rooming Coordination team.
            </p>
            <Button
              type="submit"
              size="lg"
              disabled={submitting}
              className="bg-[#0A2E36] hover:bg-[#176C76] sm:min-w-[220px]"
            >
              <Send className="h-4 w-4" />
              {submitting ? "Submitting..." : "Submit Questionnaire"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

function YesNoSelectRow({
  label,
  detailsLabel,
  placeholder,
  value,
  onChange,
}: {
  label: string;
  detailsLabel?: string;
  placeholder: string;
  value: YesNoAnswer;
  onChange: (next: YesNoAnswer) => void;
}) {
  return (
    <div className="space-y-2 py-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <label className="text-sm font-semibold text-slate-800">{label}</label>
        <select
          value={value.choice}
          onChange={(e) =>
            onChange({ ...value, choice: e.target.value as "" | "Yes" | "No" })
          }
          className="h-9 shrink-0 rounded-md border border-input bg-white px-3 text-sm font-medium text-slate-800 sm:w-44 focus:outline-none focus:ring-2 focus:ring-primary/30"
        >
          <option value="">Select Yes / No...</option>
          <option value="Yes">Yes</option>
          <option value="No">No</option>
        </select>
      </div>
      {detailsLabel ? (
        <div className="flex flex-col gap-1.5 sm:flex-row sm:items-center">
          <span className="shrink-0 text-xs font-medium text-slate-600">{detailsLabel}</span>
          <Input
            placeholder={placeholder}
            value={value.details}
            onChange={(e) => onChange({ ...value, details: e.target.value })}
            className="text-sm"
          />
        </div>
      ) : (
        <Input
          placeholder={placeholder}
          value={value.details}
          onChange={(e) => onChange({ ...value, details: e.target.value })}
          className="text-sm"
        />
      )}
    </div>
  );
}
