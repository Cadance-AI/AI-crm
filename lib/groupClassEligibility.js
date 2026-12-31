import {
  customerIdOf,
  expiryDateIsOpen,
  membershipCoversService,
} from "./membershipCoverage";

/**
 * A package can put a student on a group class only while the enrollment and
 * the package are active, the package has not passed its expiry, and the
 * matching service still has a session left.
 */
export function packageCoversGroupEvent(
  enrollment,
  { serviceCode, groupServiceCodes, now = new Date() } = {},
) {
  if (!enrollment) return false;
  const isActive =
    enrollment.status === "active" && enrollment.package?.status === "active";
  if (!isActive) return false;
  if (!expiryDateIsOpen(enrollment.package?.expiryDate, now)) return false;

  const coversThisEvent = (service) =>
    serviceCode
      ? service.serviceCode === serviceCode
      : groupServiceCodes?.has(service.serviceCode);

  return (enrollment.package?.services ?? []).some(
    (service) =>
      coversThisEvent(service) && (service.sessionsRemaining ?? 0) > 0,
  );
}

export function packageCustomerIdsForGroupEvent(
  enrollments,
  { serviceCode, groupServiceCodes, now = new Date() } = {},
) {
  const ids = new Set();
  for (const enrollment of enrollments || []) {
    if (!packageCoversGroupEvent(enrollment, { serviceCode, groupServiceCodes, now })) {
      continue;
    }
    const cid = customerIdOf(enrollment.customerID);
    if (cid) ids.add(cid);
  }
  return ids;
}

export function membershipCustomerIdsForGroupEvent(
  memberships,
  serviceCode,
  now = new Date(),
) {
  const ids = new Set();
  for (const membership of memberships || []) {
    if (!membershipCoversService(membership, serviceCode, now)) continue;
    const cid = customerIdOf(membership.customerID);
    if (cid) ids.add(cid);
  }
  return ids;
}

/** Students who can be added: covered by a package or membership, and not already on the roster. */
export function studentsEligibleToAdd({
  customers = [],
  enrolledIds = new Set(),
  packageIds = new Set(),
  membershipIds = new Set(),
} = {}) {
  return customers.filter((customer) => {
    const cid = String(customer._id);
    return (
      (packageIds.has(cid) || membershipIds.has(cid)) && !enrolledIds.has(cid)
    );
  });
}
