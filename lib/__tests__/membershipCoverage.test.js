import { describe, it, expect } from "vitest";
import {
  expiryDateIsOpen,
  membershipCoversService,
  membershipIsCurrent,
} from "../membershipCoverage";
import {
  membershipCustomerIdsForGroupEvent,
  packageCustomerIdsForGroupEvent,
  studentsEligibleToAdd,
} from "../groupClassEligibility";
import { membershipCoverageFor } from "../event-payment";

const NOW = new Date("2026-12-31T08:00:00.000Z");
const FUTURE = "2027-01-15T00:00:00.000Z";
const PAST = "2026-12-26T20:30:00.192Z";

const membership = (over = {}) => ({
  status: "active",
  autoRenew: true,
  expiryDate: FUTURE,
  customerID: "stu-1",
  services: [{ serviceCode: "GRP", accessType: "unlimited" }],
  ...over,
});

describe("membershipIsCurrent", () => {
  it("keeps an active membership whose expiry is still ahead", () => {
    expect(membershipIsCurrent(membership(), NOW)).toBe(true);
  });

  it("treats an expiry equal to now as still current", () => {
    expect(membershipIsCurrent(membership({ expiryDate: NOW.toISOString() }), NOW)).toBe(true);
  });

  it("treats a missing expiry as open", () => {
    expect(membershipIsCurrent(membership({ expiryDate: null }), NOW)).toBe(true);
    expect(membershipIsCurrent(membership({ expiryDate: undefined }), NOW)).toBe(true);
  });

  it("does not let auto-renew cover a membership past its expiry", () => {
    expect(membershipIsCurrent(membership({ expiryDate: PAST, autoRenew: true }), NOW)).toBe(false);
  });

  it("rejects a non-renewing membership past its expiry", () => {
    expect(membershipIsCurrent(membership({ expiryDate: PAST, autoRenew: false }), NOW)).toBe(false);
  });

  it("rejects an expiry one millisecond in the past", () => {
    const expiry = new Date(NOW.getTime() - 1).toISOString();
    expect(membershipIsCurrent(membership({ expiryDate: expiry }), NOW)).toBe(false);
  });

  it.each(["expired", "cancelled", "frozen", "exhausted"])(
    "rejects status %s even when the expiry is still ahead",
    (status) => {
      expect(membershipIsCurrent(membership({ status }), NOW)).toBe(false);
    },
  );

  it("rejects an unreadable expiry", () => {
    expect(expiryDateIsOpen("not-a-date", NOW)).toBe(false);
  });
});

describe("membershipCoversService", () => {
  it("covers the service on a current unlimited membership", () => {
    expect(membershipCoversService(membership(), "GRP", NOW)).toBe(true);
  });

  it("does not cover a different service", () => {
    expect(membershipCoversService(membership(), "PP", NOW)).toBe(false);
  });

  it("does not cover a group class once an unlimited membership has expired", () => {
    expect(membershipCoversService(membership({ expiryDate: PAST }), "GRP", NOW)).toBe(false);
  });

  it("covers a sessions membership only while sessions remain", () => {
    const open = membership({
      services: [{ serviceCode: "GRP", accessType: "sessions", sessionsRemaining: 1 }],
    });
    const usedUp = membership({
      services: [{ serviceCode: "GRP", accessType: "sessions", sessionsRemaining: 0 }],
    });
    expect(membershipCoversService(open, "GRP", NOW)).toBe(true);
    expect(membershipCoversService(usedUp, "GRP", NOW)).toBe(false);
  });

  it("does not cover a sessions membership that is past expiry", () => {
    const expired = membership({
      expiryDate: PAST,
      services: [{ serviceCode: "GRP", accessType: "sessions", sessionsRemaining: 3 }],
    });
    expect(membershipCoversService(expired, "GRP", NOW)).toBe(false);
  });
});

describe("group class add list", () => {
  const groupServiceCodes = new Set(["GRP"]);

  it("leaves out a student whose only cover is an expired unlimited membership", () => {
    const ids = membershipCustomerIdsForGroupEvent(
      [membership({ expiryDate: PAST, customerID: "expired-student" })],
      "GRP",
      NOW,
    );
    expect(ids.has("expired-student")).toBe(false);
  });

  it("includes a student whose unlimited membership is still current", () => {
    const ids = membershipCustomerIdsForGroupEvent(
      [membership({ customerID: { _id: "current-student" } })],
      "GRP",
      NOW,
    );
    expect(ids.has("current-student")).toBe(true);
  });

  it("still includes a student who has a valid package after the membership expired", () => {
    const membershipIds = membershipCustomerIdsForGroupEvent(
      [membership({ expiryDate: PAST, customerID: "both" })],
      "GRP",
      NOW,
    );
    const packageIds = packageCustomerIdsForGroupEvent(
      [
        {
          status: "active",
          customerID: "both",
          package: {
            status: "active",
            expiryDate: FUTURE,
            services: [{ serviceCode: "GRP", sessionsRemaining: 2 }],
          },
        },
      ],
      { serviceCode: "GRP", groupServiceCodes, now: NOW },
    );
    const eligible = studentsEligibleToAdd({
      customers: [{ _id: "both", name: "Both" }],
      enrolledIds: new Set(),
      packageIds,
      membershipIds,
    });
    expect(membershipIds.has("both")).toBe(false);
    expect(packageIds.has("both")).toBe(true);
    expect(eligible.map((c) => c._id)).toEqual(["both"]);
  });

  it("excludes a package whose expiry has passed even if status is still active", () => {
    const packageIds = packageCustomerIdsForGroupEvent(
      [
        {
          status: "active",
          customerID: "pkg-expired",
          package: {
            status: "active",
            expiryDate: PAST,
            services: [{ serviceCode: "GRP", sessionsRemaining: 4 }],
          },
        },
      ],
      { serviceCode: "GRP", groupServiceCodes, now: NOW },
    );
    expect(packageIds.has("pkg-expired")).toBe(false);
  });

  it("excludes a package with no sessions left for this class", () => {
    const packageIds = packageCustomerIdsForGroupEvent(
      [
        {
          status: "active",
          customerID: "pkg-empty",
          package: {
            status: "active",
            services: [{ serviceCode: "GRP", sessionsRemaining: 0 }],
          },
        },
      ],
      { serviceCode: "GRP", groupServiceCodes, now: NOW },
    );
    expect(packageIds.has("pkg-empty")).toBe(false);
  });

  it("does not offer a student who is already on the roster", () => {
    const eligible = studentsEligibleToAdd({
      customers: [{ _id: "enrolled", name: "Enrolled" }],
      enrolledIds: new Set(["enrolled"]),
      packageIds: new Set(),
      membershipIds: new Set(["enrolled"]),
    });
    expect(eligible).toEqual([]);
  });

  it("does not offer a student with neither a current membership nor a package", () => {
    const eligible = studentsEligibleToAdd({
      customers: [{ _id: "none", name: "None" }],
      enrolledIds: new Set(),
      packageIds: new Set(),
      membershipIds: new Set(),
    });
    expect(eligible).toEqual([]);
  });
});

describe("membershipCoverageFor", () => {
  it("does not mark lessons covered by a membership past its expiry", () => {
    const cover = membershipCoverageFor("stu-1", [
      membership({ expiryDate: PAST }),
    ]);
    expect(cover.has("stu-1::GRP")).toBe(false);
  });

  it("still covers lessons when the membership has no expiry date", () => {
    const cover = membershipCoverageFor("stu-1", [
      { status: "active", services: [{ serviceCode: "GRP" }] },
    ]);
    expect(cover.has("stu-1::GRP")).toBe(true);
  });
});
