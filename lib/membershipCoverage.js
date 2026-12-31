/**
 * Whether a customer membership can still pay for a booking.
 *
 * Status "active" is not enough. Auto-renew memberships stay "active" after
 * the expiry date so renewal can find them. Until renewal writes a new date,
 * the membership must not cover a class. A missing expiry never ends. The
 * expiry instant itself is still covered, matching the charge queries.
 */

export function expiryDateIsOpen(expiryDate, now = new Date()) {
  if (expiryDate == null || expiryDate === "") return true;
  const expiry = expiryDate instanceof Date ? expiryDate : new Date(expiryDate);
  const time = expiry.getTime();
  if (Number.isNaN(time)) return false;
  return time >= now.getTime();
}

export function membershipIsCurrent(membership, now = new Date()) {
  if (!membership || membership.status !== "active") return false;
  return expiryDateIsOpen(membership.expiryDate, now);
}

/** Unlimited lines always have credit. A sessions line needs at least `qty`. */
export function membershipServiceHasCredit(service, qty = 1) {
  if (!service) return false;
  if (service.accessType === "sessions") {
    return (service.sessionsRemaining ?? 0) >= qty;
  }
  return true;
}

/**
 * Current membership whose services include `serviceCode` with credit left.
 * An empty serviceCode means any service line that still has credit.
 */
export function membershipCoversService(
  membership,
  serviceCode,
  now = new Date(),
  qty = 1,
) {
  if (!membershipIsCurrent(membership, now)) return false;
  const services = membership.services || [];
  if (!serviceCode) {
    return services.some((service) => membershipServiceHasCredit(service, qty));
  }
  const line = services.find((service) => service.serviceCode === serviceCode);
  return membershipServiceHasCredit(line, qty);
}

export function customerIdOf(value) {
  return String(value?._id ?? value ?? "");
}
