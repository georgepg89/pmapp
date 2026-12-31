"use client";

import * as React from "react";
import { CheckCircle2, MapPin, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

const VENUE_TYPE_OPTIONS = [
  { code: "INDOOR_HALL", label: "Indoor" },
  { code: "EXHIBITION_HALL", label: "Exhibition Hall" },
  { code: "OUTDOOR", label: "Outdoor" },
] as const;

const HALL_LAYOUT_OPTIONS = [
  "Single level",
  "Multiple levels / balcony",
  "Theater-style",
  "Other",
] as const;

const ROOF_TYPE_OPTIONS = ["Concrete", "Sheet / metal", "Other"] as const;
const CONDITION_OPTIONS = ["Poor", "Fair", "Good", "Excellent"] as const;

export function VenueQuestionnaireClient({
  prefill,
  invalidLink,
}: {
  prefill: {
    surveyId: string;
    sig: string;
    venueName: string;
    address: string;
    venueType: "INDOOR_HALL" | "EXHIBITION_HALL" | "OUTDOOR";
  } | null;
  invalidLink: boolean;
}) {
  // 1. Venue Details
  const [venueName, setVenueName] = React.useState(prefill?.venueName ?? "");
  const [address, setAddress] = React.useState(prefill?.address ?? "");
  const [inspectionDateTime, setInspectionDateTime] = React.useState("");
  const [contactPerson, setContactPerson] = React.useState("");
  const [contactComments, setContactComments] = React.useState("");
  const [availableDates, setAvailableDates] = React.useState("");
  const [venueType, setVenueType] = React.useState<"INDOOR_HALL" | "EXHIBITION_HALL" | "OUTDOOR">(
    prefill?.venueType ?? "INDOOR_HALL"
  );
  const [venueTypeDetails, setVenueTypeDetails] = React.useState("");
  const [venueTypeComments, setVenueTypeComments] = React.useState("");
  const [subVenueName, setSubVenueName] = React.useState("Sub Venue 1");

  // 2. Sub Venue 1
  const [usableArea, setUsableArea] = React.useState("");
  const [usableAreaComments, setUsableAreaComments] = React.useState("");
  const [entryExitDoors, setEntryExitDoors] = React.useState("");
  const [entryExitDoorsComments, setEntryExitDoorsComments] = React.useState("");
  const [hallLayout, setHallLayout] = React.useState("");
  const [hallLayoutDetails, setHallLayoutDetails] = React.useState("");
  const [liftsElevators, setLiftsElevators] = React.useState("");
  const [wifiAvailable, setWifiAvailable] = React.useState("");
  const [internetCostInr, setInternetCostInr] = React.useState("");
  const [internetCostComments, setInternetCostComments] = React.useState("");
  const [acAvailable, setAcAvailable] = React.useState("");
  const [acObservations, setAcObservations] = React.useState("");
  const [audioPaAvailable, setAudioPaAvailable] = React.useState("");
  const [videoProjectionAvailable, setVideoProjectionAvailable] = React.useState("");
  const [floorTypeCondition, setFloorTypeCondition] = React.useState("");
  const [acousticsSoundproofing, setAcousticsSoundproofing] = React.useState("");
  const [powerBackup, setPowerBackup] = React.useState("");
  const [roofType, setRoofType] = React.useState("");
  const [roofTypeDetails, setRoofTypeDetails] = React.useState("");
  const [roofWallsCondition, setRoofWallsCondition] = React.useState("");
  const [roofWallsDetails, setRoofWallsDetails] = React.useState("");
  const [fixedSeatsAvailable, setFixedSeatsAvailable] = React.useState("");
  const [movableChairsAvailable, setMovableChairsAvailable] = React.useState("");
  const [greenRoomsCount, setGreenRoomsCount] = React.useState("");
  const [greenRoomsComments, setGreenRoomsComments] = React.useState("");
  const [additionalRoomsAvailable, setAdditionalRoomsAvailable] = React.useState("");
  const [additionalRoomsComments, setAdditionalRoomsComments] = React.useState("");
  const [stageSizeMetres, setStageSizeMetres] = React.useState("");
  const [stageSizeComments, setStageSizeComments] = React.useState("");
  const [stageFacingLights, setStageFacingLights] = React.useState("");
  const [mensToiletsCount, setMensToiletsCount] = React.useState("");
  const [mensToiletsComments, setMensToiletsComments] = React.useState("");
  const [womensToiletsCount, setWomensToiletsCount] = React.useState("");
  const [womensToiletsComments, setWomensToiletsComments] = React.useState("");
  const [portableToiletsSpace, setPortableToiletsSpace] = React.useState("");
  const [toiletObservations, setToiletObservations] = React.useState("");
  const [waterSupplyAvailable, setWaterSupplyAvailable] = React.useState("");
  const [waterObservations, setWaterObservations] = React.useState("");
  const [lobbySecurityArea, setLobbySecurityArea] = React.useState("");
  const [vehicleDropOff, setVehicleDropOff] = React.useState("");
  const [vehicleDropOffComments, setVehicleDropOffComments] = React.useState("");
  const [parkingDistance, setParkingDistance] = React.useState("");
  const [parkingDistanceComments, setParkingDistanceComments] = React.useState("");
  const [parkingCapacity, setParkingCapacity] = React.useState("");
  const [parkingComments, setParkingComments] = React.useState("");
  const [additionalParkingLocation, setAdditionalParkingLocation] = React.useState("");
  const [additionalParkingComments, setAdditionalParkingComments] = React.useState("");
  const [officeConferenceRooms, setOfficeConferenceRooms] = React.useState("");
  const [storageRooms, setStorageRooms] = React.useState("");
  const [immediateSurroundings, setImmediateSurroundings] = React.useState("");
  const [emergencyAssembly, setEmergencyAssembly] = React.useState("");
  const [fireFirstAidSafety, setFireFirstAidSafety] = React.useState("");
  const [cleaningHousekeeping, setCleaningHousekeeping] = React.useState("");

  // 3. Rental & Cost Summary
  const [quotedRentalInr, setQuotedRentalInr] = React.useState("");
  const [quotedRentalComments, setQuotedRentalComments] = React.useState("");
  const [includedInRental, setIncludedInRental] = React.useState("");
  const [excludedFromRental, setExcludedFromRental] = React.useState("");
  const [taxesDepositsCharges, setTaxesDepositsCharges] = React.useState("");
  const [totalEstimatedCostInr, setTotalEstimatedCostInr] = React.useState("");

  // 4. Submission Details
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
  const [submittedVenueName, setSubmittedVenueName] = React.useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    if (venueName.trim().length < 2) {
      setErrorMsg("Please enter the name of the venue.");
      return;
    }
    if (address.trim().length < 3) {
      setErrorMsg("Please enter the venue address / location.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/public/venue-questionnaire", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          surveyId: prefill?.surveyId ?? "",
          sig: prefill?.sig ?? "",
          website,
          venueName,
          address,
          inspectionDateTime,
          contactPerson,
          contactComments,
          availableDates,
          venueType,
          venueTypeDetails,
          venueTypeComments,
          subVenueName,
          usableArea,
          usableAreaComments,
          entryExitDoors,
          entryExitDoorsComments,
          hallLayout,
          hallLayoutDetails,
          liftsElevators,
          wifiAvailable,
          internetCostInr,
          internetCostComments,
          acAvailable,
          acObservations,
          audioPaAvailable,
          videoProjectionAvailable,
          floorTypeCondition,
          acousticsSoundproofing,
          powerBackup,
          roofType,
          roofTypeDetails,
          roofWallsCondition,
          roofWallsDetails,
          fixedSeatsAvailable,
          movableChairsAvailable,
          greenRoomsCount,
          greenRoomsComments,
          additionalRoomsAvailable,
          additionalRoomsComments,
          stageSizeMetres,
          stageSizeComments,
          stageFacingLights,
          mensToiletsCount,
          mensToiletsComments,
          womensToiletsCount,
          womensToiletsComments,
          portableToiletsSpace,
          toiletObservations,
          waterSupplyAvailable,
          waterObservations,
          lobbySecurityArea,
          vehicleDropOff,
          vehicleDropOffComments,
          parkingDistance,
          parkingDistanceComments,
          parkingCapacity,
          parkingComments,
          additionalParkingLocation,
          additionalParkingComments,
          officeConferenceRooms,
          storageRooms,
          immediateSurroundings,
          emergencyAssembly,
          fireFirstAidSafety,
          cleaningHousekeeping,
          quotedRentalInr,
          quotedRentalComments,
          includedInRental,
          excludedFromRental,
          taxesDepositsCharges,
          totalEstimatedCostInr,
          submittedByName,
          submittedByContact,
          submissionDate,
        }),
      });
      const payload = (await res.json()) as {
        ok: boolean;
        data?: { venueName?: string };
        error?: { message?: string };
      };
      if (!res.ok || !payload.ok) {
        setErrorMsg(payload.error?.message ?? "Could not submit form. Please try again.");
        setSubmitting(false);
        return;
      }
      setSubmittedVenueName(payload.data?.venueName ?? venueName);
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
              This venue link appears to be incomplete or expired. Please ask the event coordinator
              to share the form link again.
            </CardDescription>
          </CardHeader>
        </Card>
      </div>
    );
  }

  if (submittedVenueName) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-4">
        <Card className="w-full max-w-lg border-emerald-200 shadow-sm">
          <CardHeader className="text-center">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
              <CheckCircle2 className="h-7 w-7" />
            </div>
            <CardTitle className="text-xl text-emerald-900">
              Thank You! Venue Questionnaire Submitted
            </CardTitle>
            <CardDescription className="text-sm">
              We have received the venue details for{" "}
              <strong className="text-foreground">{submittedVenueName}</strong>. Our Contract
              Negotiation &amp; Coordination team has been notified and will review your response
              shortly.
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
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <MapPin className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
                JW Event Questionnaire for Venue
              </h1>
              <p className="mt-1 text-sm text-muted-foreground">
                Please fill in the venue details below and click{" "}
                <strong>Submit Questionnaire</strong>. All amounts are in Indian Rupees (₹).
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
          <input
            type="text"
            name="website"
            tabIndex={-1}
            autoComplete="off"
            value={website}
            onChange={(e) => setWebsite(e.target.value)}
            className="hidden"
          />

          {/* SECTION 1: VENUE DETAILS */}
          <Card className="bg-white shadow-sm">
            <CardHeader className="border-b border-slate-100 pb-3">
              <CardTitle className="text-base font-bold uppercase tracking-wide text-primary">
                Venue Details
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 pt-5">
              <FieldBlock label="Name of the venue:" required>
                <Input
                  required
                  placeholder="Enter full venue name"
                  value={venueName}
                  onChange={(e) => setVenueName(e.target.value)}
                />
              </FieldBlock>

              <FieldBlock label="Venue address / location:" required>
                <textarea
                  required
                  rows={2}
                  placeholder="Enter full address and landmark"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="w-full rounded-md border border-input bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
                />
              </FieldBlock>

              <FieldBlock label="Date and time of inspection:">
                <Input
                  type="datetime-local"
                  value={inspectionDateTime}
                  onChange={(e) => setInspectionDateTime(e.target.value)}
                />
              </FieldBlock>

              <FieldBlock label="Name and designation of the person contacted:">
                <Input
                  placeholder="e.g. Mr. Rajesh Kumar — General Manager (Phone / Email)"
                  value={contactPerson}
                  onChange={(e) => setContactPerson(e.target.value)}
                />
                <CommentInput
                  placeholder="Comments / observations..."
                  value={contactComments}
                  onChange={setContactComments}
                />
              </FieldBlock>

              <FieldBlock label="Which dates are available for the proposed event?">
                <Input
                  placeholder="e.g. 15–17 Dec 2028, 22–24 Dec 2028"
                  value={availableDates}
                  onChange={(e) => setAvailableDates(e.target.value)}
                />
              </FieldBlock>

              <FieldBlock label="Venue type:">
                <div className="flex flex-wrap gap-2">
                  {VENUE_TYPE_OPTIONS.map((opt) => {
                    const selected = venueType === opt.code;
                    return (
                      <button
                        key={opt.code}
                        type="button"
                        onClick={() => setVenueType(opt.code)}
                        className={`inline-flex items-center gap-1.5 rounded-md border px-3.5 py-2 text-sm font-medium transition-colors ${
                          selected
                            ? "border-primary bg-primary text-primary-foreground shadow-sm"
                            : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                        }`}
                      >
                        <span className="text-xs">{selected ? "☑" : "☐"}</span>
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
                <Input
                  placeholder="Specific hall / ground name (e.g. Main Convention Hall, Ground A)..."
                  value={subVenueName}
                  onChange={(e) => setSubVenueName(e.target.value)}
                />
                <Input
                  placeholder="Additional details about venue type..."
                  value={venueTypeDetails}
                  onChange={(e) => setVenueTypeDetails(e.target.value)}
                />
                <CommentInput
                  placeholder="Comments / observations..."
                  value={venueTypeComments}
                  onChange={setVenueTypeComments}
                />
              </FieldBlock>
            </CardContent>
          </Card>

          {/* SECTION 2: SUB VENUE 1 (INDOOR / OUTDOOR / EXHIBITION HALL) */}
          <Card className="bg-white shadow-sm">
            <CardHeader className="border-b border-slate-100 pb-3">
              <CardTitle className="text-base font-bold uppercase tracking-wide text-primary">
                Sub Venue 1 (Indoor / Outdoor / Exhibition Hall)
              </CardTitle>
              <CardDescription>
                Complete the applicable details below for this hall or venue space.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5 pt-5">
              <FieldBlock label="What is the total usable area of the venue? Please specify the unit (sq. ft. or sq. m.).">
                <Input
                  placeholder="e.g. 45,000 sq. ft. (or 4,180 sq. m.)"
                  value={usableArea}
                  onChange={(e) => setUsableArea(e.target.value)}
                />
                <CommentInput value={usableAreaComments} onChange={setUsableAreaComments} />
              </FieldBlock>

              <FieldBlock label="How many entry and exit doors are available?">
                <Input
                  placeholder="e.g. 6 double doors (4 main entry, 2 emergency exit)"
                  value={entryExitDoors}
                  onChange={(e) => setEntryExitDoors(e.target.value)}
                />
                <CommentInput value={entryExitDoorsComments} onChange={setEntryExitDoorsComments} />
              </FieldBlock>

              <FieldBlock label="What is the hall layout?">
                <ChoiceRow
                  options={HALL_LAYOUT_OPTIONS}
                  value={hallLayout}
                  onChange={setHallLayout}
                />
                <Input
                  placeholder="Specify details (or Other)..."
                  value={hallLayoutDetails}
                  onChange={(e) => setHallLayoutDetails(e.target.value)}
                />
              </FieldBlock>

              <FieldBlock label="If the venue has multiple levels, are lifts or elevators available and accessible? If yes, how many lifts or elevators are available?">
                <Input
                  placeholder="e.g. 2 passenger lifts + 1 service lift (or N/A — Single level)"
                  value={liftsElevators}
                  onChange={(e) => setLiftsElevators(e.target.value)}
                />
              </FieldBlock>

              <FieldBlock label="Is built-in Wi-Fi / internet access available?">
                <Input
                  placeholder="e.g. Yes — 200 Mbps leased line available"
                  value={wifiAvailable}
                  onChange={(e) => setWifiAvailable(e.target.value)}
                />
              </FieldBlock>

              <FieldBlock label="What is the additional cost, if any, for internet access?">
                <div className="grid gap-2 sm:grid-cols-3">
                  <Input
                    placeholder="Estimated amount (₹)"
                    value={internetCostInr}
                    onChange={(e) => setInternetCostInr(e.target.value)}
                  />
                  <Input
                    placeholder="Comments..."
                    value={internetCostComments}
                    onChange={(e) => setInternetCostComments(e.target.value)}
                    className="sm:col-span-2"
                  />
                </div>
              </FieldBlock>

              <FieldBlock label="Is air-conditioning available? If yes, describe its capacity, coverage and present condition.">
                <Input
                  placeholder="e.g. Central AC — 400 TR, full hall coverage, good condition"
                  value={acAvailable}
                  onChange={(e) => setAcAvailable(e.target.value)}
                />
                <CommentInput
                  placeholder="Any other observations regarding air-conditioning..."
                  value={acObservations}
                  onChange={setAcObservations}
                />
              </FieldBlock>

              <FieldBlock label="Is an audio / public-address system available? If yes, describe the equipment and its condition.">
                <Input
                  placeholder="Describe available audio / PA equipment and condition..."
                  value={audioPaAvailable}
                  onChange={(e) => setAudioPaAvailable(e.target.value)}
                />
              </FieldBlock>

              <FieldBlock label="Is a video / projection system available? If yes, describe the equipment and its condition.">
                <Input
                  placeholder="Describe available LED screens / projectors and condition..."
                  value={videoProjectionAvailable}
                  onChange={(e) => setVideoProjectionAvailable(e.target.value)}
                />
              </FieldBlock>

              <FieldBlock label="What is the floor type (concrete, tiles, matting or other), and what is its present condition?">
                <Input
                  placeholder="e.g. Vitrified tiles — Good condition"
                  value={floorTypeCondition}
                  onChange={(e) => setFloorTypeCondition(e.target.value)}
                />
              </FieldBlock>

              <FieldBlock label="Is acoustic treatment or soundproofing / sound paneling available?">
                <Input
                  placeholder="e.g. Full wall acoustic panels / Partial / None"
                  value={acousticsSoundproofing}
                  onChange={(e) => setAcousticsSoundproofing(e.target.value)}
                />
              </FieldBlock>

              <FieldBlock label="Is a reliable power backup system available? If yes, specify its capacity and coverage.">
                <Input
                  placeholder="e.g. 2 × 500 kVA DG sets covering 100% AC & lighting"
                  value={powerBackup}
                  onChange={(e) => setPowerBackup(e.target.value)}
                />
              </FieldBlock>

              <FieldBlock label="What is the roof type?">
                <ChoiceRow options={ROOF_TYPE_OPTIONS} value={roofType} onChange={setRoofType} />
                <Input
                  placeholder="Specify details (e.g. insulated metal sheet / height)..."
                  value={roofTypeDetails}
                  onChange={(e) => setRoofTypeDetails(e.target.value)}
                />
              </FieldBlock>

              <FieldBlock label="What is the overall condition of the roof and walls?">
                <ChoiceRow
                  options={CONDITION_OPTIONS}
                  value={roofWallsCondition}
                  onChange={setRoofWallsCondition}
                />
                <Input
                  placeholder="Additional notes on roof and walls..."
                  value={roofWallsDetails}
                  onChange={(e) => setRoofWallsDetails(e.target.value)}
                />
              </FieldBlock>

              <FieldBlock label="Are fixed seats available? If yes, specify the type (standard, bucket or push-back seats) and total number.">
                <Input
                  placeholder="e.g. No fixed seats (flat floor) OR 1,200 push-back seats"
                  value={fixedSeatsAvailable}
                  onChange={(e) => setFixedSeatsAvailable(e.target.value)}
                />
              </FieldBlock>

              <FieldBlock label="Are movable / loose chairs available? If yes, specify whether they have armrests and state the quantity.">
                <Input
                  placeholder="e.g. 2,500 banquet chairs without armrests (included)"
                  value={movableChairsAvailable}
                  onChange={(e) => setMovableChairsAvailable(e.target.value)}
                />
              </FieldBlock>

              <FieldBlock label="How many green rooms are available?">
                <Input
                  placeholder="e.g. 4 AC green rooms with attached washrooms"
                  value={greenRoomsCount}
                  onChange={(e) => setGreenRoomsCount(e.target.value)}
                />
                <CommentInput value={greenRoomsComments} onChange={setGreenRoomsComments} />
              </FieldBlock>

              <FieldBlock label="Are any additional rooms available? If yes, state the purpose, number and rental rate.">
                <Input
                  placeholder="e.g. 2 VIP lounges + 1 dining hall (specify rental rate if extra)"
                  value={additionalRoomsAvailable}
                  onChange={(e) => setAdditionalRoomsAvailable(e.target.value)}
                />
                <CommentInput
                  value={additionalRoomsComments}
                  onChange={setAdditionalRoomsComments}
                />
              </FieldBlock>

              <FieldBlock label="What is the stage size (length × breadth, in meters)? Record the calculated area in square meters.">
                <Input
                  placeholder="e.g. 18 m × 10 m (180 sq. m.)"
                  value={stageSizeMetres}
                  onChange={(e) => setStageSizeMetres(e.target.value)}
                />
                <CommentInput value={stageSizeComments} onChange={setStageSizeComments} />
              </FieldBlock>

              <FieldBlock label="Are stage-facing / focusing lights available? If yes, describe their condition.">
                <Input
                  placeholder="e.g. Yes — 12 LED par/focusing lights in good condition"
                  value={stageFacingLights}
                  onChange={(e) => setStageFacingLights(e.target.value)}
                />
              </FieldBlock>

              <FieldBlock label="How many men's urinals and toilets are available?">
                <Input
                  placeholder="e.g. 16 urinals + 8 closets"
                  value={mensToiletsCount}
                  onChange={(e) => setMensToiletsCount(e.target.value)}
                />
                <CommentInput value={mensToiletsComments} onChange={setMensToiletsComments} />
              </FieldBlock>

              <FieldBlock label="How many women's toilets are available?">
                <Input
                  placeholder="e.g. 20 closets"
                  value={womensToiletsCount}
                  onChange={(e) => setWomensToiletsCount(e.target.value)}
                />
                <CommentInput value={womensToiletsComments} onChange={setWomensToiletsComments} />
              </FieldBlock>

              <FieldBlock label="Where could additional portable toilets be installed, if required?">
                <Input
                  placeholder="e.g. Rear open service yard adjacent to East exit"
                  value={portableToiletsSpace}
                  onChange={(e) => setPortableToiletsSpace(e.target.value)}
                />
                <CommentInput
                  placeholder="Any other comments / observations regarding toilet facilities..."
                  value={toiletObservations}
                  onChange={setToiletObservations}
                />
              </FieldBlock>

              <FieldBlock label="Is a reliable water supply available at the venue?">
                <Input
                  placeholder="e.g. Yes — 24/7 KWA + overhead tank storage"
                  value={waterSupplyAvailable}
                  onChange={(e) => setWaterSupplyAvailable(e.target.value)}
                />
                <CommentInput
                  placeholder="Any other comments / observations regarding water supply..."
                  value={waterObservations}
                  onChange={setWaterObservations}
                />
              </FieldBlock>

              <FieldBlock label="Is there a designated lobby area available for departments and security check-in?">
                <Input
                  placeholder="e.g. Yes — 4,000 sq. ft. covered pre-function lobby"
                  value={lobbySecurityArea}
                  onChange={(e) => setLobbySecurityArea(e.target.value)}
                />
              </FieldBlock>

              <FieldBlock label="Are there suitable and safe designated areas for dropping off and picking up attendees?">
                <Input
                  placeholder="e.g. Yes — wide covered porch with separate entry/exit gates"
                  value={vehicleDropOff}
                  onChange={(e) => setVehicleDropOff(e.target.value)}
                />
                <CommentInput
                  placeholder="Additional comments or observations regarding pick-up and drop-off arrangements..."
                  value={vehicleDropOffComments}
                  onChange={setVehicleDropOffComments}
                />
              </FieldBlock>

              <FieldBlock label="How far is the parking area from the venue?">
                <Input
                  placeholder="e.g. Within campus, 50 meters from main entrance"
                  value={parkingDistance}
                  onChange={(e) => setParkingDistance(e.target.value)}
                />
                <CommentInput
                  value={parkingDistanceComments}
                  onChange={setParkingDistanceComments}
                />
              </FieldBlock>

              <FieldBlock label="What is the parking capacity for cars, two-wheelers and buses?">
                <Input
                  placeholder="e.g. 500 cars, 300 two-wheelers, 40 buses"
                  value={parkingCapacity}
                  onChange={(e) => setParkingCapacity(e.target.value)}
                />
                <CommentInput
                  placeholder="Any other comments / observations regarding parking..."
                  value={parkingComments}
                  onChange={setParkingComments}
                />
              </FieldBlock>

              <FieldBlock label="If additional parking is required, where is it located and how far is it from the venue?">
                <Input
                  placeholder="e.g. Adjacent ground 200 m away (capacity 300 cars)"
                  value={additionalParkingLocation}
                  onChange={(e) => setAdditionalParkingLocation(e.target.value)}
                />
                <CommentInput
                  placeholder="Any other comments / observations regarding the above..."
                  value={additionalParkingComments}
                  onChange={setAdditionalParkingComments}
                />
              </FieldBlock>

              <FieldBlock label="Are office or conference rooms available? If yes, provide details and any applicable charges.">
                <Input
                  placeholder="e.g. 2 air-conditioned conference rooms (included / ₹ rate)"
                  value={officeConferenceRooms}
                  onChange={(e) => setOfficeConferenceRooms(e.target.value)}
                />
              </FieldBlock>

              <FieldBlock label="Are storage rooms available? If yes, provide details and any applicable charges.">
                <Input
                  placeholder="e.g. 1 lockable store room near stage (included / ₹ rate)"
                  value={storageRooms}
                  onChange={(e) => setStorageRooms(e.target.value)}
                />
              </FieldBlock>

              <FieldBlock label="How would you describe the immediate surroundings of the hall?">
                <Input
                  placeholder="e.g. Clean, quiet campus off NH with easy highway access"
                  value={immediateSurroundings}
                  onChange={(e) => setImmediateSurroundings(e.target.value)}
                />
              </FieldBlock>

              <FieldBlock label="Is there a designated emergency assembly point? If not, what evacuation arrangements are proposed?">
                <Input
                  placeholder="e.g. Yes — open front lawn clearly marked for assembly"
                  value={emergencyAssembly}
                  onChange={(e) => setEmergencyAssembly(e.target.value)}
                />
              </FieldBlock>

              <FieldBlock label="What fire, first-aid and other safety equipment is available? Note its condition and accessibility.">
                <Input
                  placeholder="e.g. Hydrants, sprinklers, 24 fire extinguishers & first-aid room"
                  value={fireFirstAidSafety}
                  onChange={(e) => setFireFirstAidSafety(e.target.value)}
                />
              </FieldBlock>

              <FieldBlock label="How will cleaning and housekeeping be managed before, during and after the event? Who is responsible?">
                <Input
                  placeholder="e.g. Venue housekeeping staff included (or external agency needed)"
                  value={cleaningHousekeeping}
                  onChange={(e) => setCleaningHousekeeping(e.target.value)}
                />
              </FieldBlock>
            </CardContent>
          </Card>

          {/* SECTION 3: RENTAL AND COST SUMMARY OF SUB VENUE 1 */}
          <Card className="bg-white shadow-sm">
            <CardHeader className="border-b border-slate-100 pb-3">
              <CardTitle className="text-base font-bold uppercase tracking-wide text-primary">
                Rental and Cost Summary of Sub Venue 1
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 pt-5">
              <FieldBlock label="What is the quoted net venue rental for the three event days, excluding setup and dismantling periods? Record charges for those periods separately.">
                <Input
                  placeholder="e.g. ₹ 15,00,000 for 3 event days (Setup day: ₹ 2,00,000)"
                  value={quotedRentalInr}
                  onChange={(e) => setQuotedRentalInr(e.target.value)}
                />
                <CommentInput
                  value={quotedRentalComments}
                  onChange={setQuotedRentalComments}
                />
              </FieldBlock>

              <FieldBlock label="What items, facilities and services are included in the quoted rental?">
                <textarea
                  rows={2}
                  placeholder="e.g. Main hall, central AC (8 hrs/day), basic lighting, chairs, parking..."
                  value={includedInRental}
                  onChange={(e) => setIncludedInRental(e.target.value)}
                  className="w-full rounded-md border border-input bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
                />
              </FieldBlock>

              <FieldBlock label="What items, facilities and services are excluded from the quoted rental?">
                <textarea
                  rows={2}
                  placeholder="e.g. GST 18%, DG diesel actuals, AV/LED screens, extra chairs..."
                  value={excludedFromRental}
                  onChange={(e) => setExcludedFromRental(e.target.value)}
                  className="w-full rounded-md border border-input bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
                />
              </FieldBlock>

              <FieldBlock label="Are taxes, service charges, deposits, security charges or other fees applicable? Please specify.">
                <textarea
                  rows={2}
                  placeholder="e.g. 18% GST + ₹ 1,00,000 refundable caution deposit"
                  value={taxesDepositsCharges}
                  onChange={(e) => setTaxesDepositsCharges(e.target.value)}
                  className="w-full rounded-md border border-input bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
                />
              </FieldBlock>

              <FieldBlock label="What is the total estimated cost, including venue rent and all additional requirements? (₹)">
                <Input
                  placeholder="e.g. ₹ 18,50,000"
                  value={totalEstimatedCostInr}
                  onChange={(e) => setTotalEstimatedCostInr(e.target.value)}
                  className="font-mono"
                />
              </FieldBlock>
            </CardContent>
          </Card>

          {/* SECTION 4: SUBMISSION DETAILS */}
          <Card className="bg-white shadow-sm">
            <CardHeader className="border-b border-slate-100 pb-3">
              <CardTitle className="text-base font-bold uppercase tracking-wide text-primary">
                Submission Details
              </CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4 pt-5 sm:grid-cols-3">
              <div className="space-y-1.5">
                <label className="block text-sm font-semibold text-slate-800">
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
                <label className="block text-sm font-semibold text-slate-800">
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
                <label className="block text-sm font-semibold text-slate-800">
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
              Your responses will be sent directly to our Venue &amp; Contract Negotiation team.
            </p>
            <Button type="submit" size="lg" disabled={submitting} className="sm:min-w-[220px]">
              <Send className="h-4 w-4" />
              {submitting ? "Submitting..." : "Submit Questionnaire"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

function FieldBlock({
  label,
  required,
  children,
}: {
  label: string;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <label className="block text-sm font-semibold text-slate-800">
        {label} {required && <span className="text-red-500">*</span>}
      </label>
      <div className="space-y-1.5">{children}</div>
    </div>
  );
}

function CommentInput({
  value,
  onChange,
  placeholder = "Comments / observations (optional)...",
}: {
  value: string;
  onChange: (val: string) => void;
  placeholder?: string;
}) {
  return (
    <Input
      placeholder={placeholder}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="h-8 bg-slate-50/70 text-xs"
    />
  );
}

function ChoiceRow({
  options,
  value,
  onChange,
}: {
  options: readonly string[];
  value: string;
  onChange: (val: string) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((opt) => {
        const active = value === opt;
        return (
          <button
            key={opt}
            type="button"
            onClick={() => onChange(active ? "" : opt)}
            className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium transition-colors ${
              active
                ? "border-primary bg-primary text-primary-foreground"
                : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
            }`}
          >
            <span>{active ? "☑" : "☐"}</span>
            {opt}
          </button>
        );
      })}
    </div>
  );
}
