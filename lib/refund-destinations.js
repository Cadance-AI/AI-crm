// Where a Payment History refund can send money. Mirrors the server's rules in
// payment.controller.js (resolveRefundDestination); the server enforces them, this
// only keeps staff from being offered a choice that would be refused — or, worse,
// one whose outcome they would misread.
//
// Rules:
//  - Only a payment actually charged through Stripe or Clover can go back to a card,
//    and only to its own charge.
//  - Cash / cheque / other never touch a card, whatever the original method.
//  - A payment made from the wallet can only go back to the wallet.
//  - A manual entry (cash, cheque, other…) recorded by mistake can be reversed with
//    no money moving at all — distinct from cash handed back over the counter.

const money = (n) => `$${Number(n || 0).toFixed(2)}`;

/** Which processor took this payment, or null for a manual entry. */
export function paymentProcessor(payment) {
  if (payment?.stripePaymentIntentId) return "Stripe";
  if (payment?.cloverChargeId) return "Clover";
  return null;
}

const METHOD_LABELS = {
  cash: "cash",
  cheque: "cheque",
  other: "other",
  card: "card",
  terminal: "card terminal",
  saved_card: "saved card",
  ach: "bank transfer",
  online: "online",
  wallet: "wallet",
};
export const methodLabel = (method) => METHOD_LABELS[method] || method || "unknown method";

/**
 * The destinations offered for refunding `payment`, in display order.
 * Each: { value, label, hint, request } where `request` is merged into the POST body.
 */
export function refundDestinationsFor(payment) {
  if (!payment) return [];
  const processor = paymentProcessor(payment);

  const wallet = {
    value: "wallet",
    label: "Wallet (store credit)",
    hint: "Added to the customer's wallet to spend later. Nothing goes back to a card.",
    request: { method: "wallet" },
  };

  if (payment.method === "wallet") {
    return [{ ...wallet, hint: "This was paid from the wallet, so it can only go back to the wallet." }];
  }

  if (processor) {
    return [
      {
        value: "card",
        label: `Back to the card (${processor})`,
        hint: `Refunds this ${methodLabel(payment.method)} payment through ${processor}. No other charge is touched.`,
        request: { method: "card" },
      },
      wallet,
      {
        value: "cash",
        label: "Cash handed back",
        hint: `You hand the customer cash. The card is NOT refunded — nothing is sent to ${processor}.`,
        request: { method: "cash" },
      },
    ];
  }

  return [
    {
      value: "cash",
      label: "Cash handed back",
      hint: "You hand the customer cash. Nothing is sent to any card.",
      request: { method: "cash" },
    },
    wallet,
    {
      value: "correction",
      label: "Entered by mistake — reverse it",
      hint: "This payment was never really taken. The entry is reversed and no money moves.",
      request: { entryCorrection: true },
    },
  ];
}

/** One sentence saying exactly what submitting will do, shown before staff confirm. */
export function refundOutcome(payment, destination, amount) {
  if (!payment || !destination) return null;
  const amt = money(amount);
  const what = `the ${money(payment.amount)} ${methodLabel(payment.method)} payment`;
  const processor = paymentProcessor(payment);
  switch (destination) {
    case "card":
      return `${amt} will be refunded through ${processor} to the card used for ${what}. No other payment is touched.`;
    case "wallet":
      return `${amt} will be added to the customer's wallet for ${what}. Nothing goes back to a card.`;
    case "cash":
      return `Record that you handed back ${amt} in cash for ${what}. Nothing is sent to ${processor || "any card"}.`;
    case "correction":
      return `${what[0].toUpperCase()}${what.slice(1)} will be reversed by ${amt} as entered by mistake. No money moves.`;
    default:
      return null;
  }
}

/** Submit-button label naming the outcome, so the last click can't be misread. */
export function refundActionLabel(destination, amount) {
  const amt = money(amount);
  return {
    card: `Refund ${amt} to card`,
    wallet: `Credit ${amt} to wallet`,
    cash: `Record ${amt} cash handed back`,
    correction: `Reverse ${amt} entry`,
  }[destination] || "Issue Refund";
}

/**
 * How a refund row reads in Payment History. Legacy rows have no refundKind; a legacy
 * "cash" refund that carries card legs really went to a card (the Dec 2026 bug), so it
 * is labelled as such rather than as cash.
 */
export function refundRowLabel(row) {
  if (!row || row.type !== "refund") return null;
  const wentToCard = (row.stripeRefunds?.length || 0) + (row.cloverRefunds?.length || 0) > 0;
  switch (row.refundKind) {
    case "card":
      return { label: "Refunded to card" };
    case "wallet":
      return { label: "Wallet credit" };
    case "cash_out":
      return { label: `${methodLabel(row.method)} handed back` };
    case "correction":
      return { label: "Entry reversed (no money moved)" };
    default:
      if (wentToCard && !["card", "terminal", "saved_card", "ach", "online"].includes(row.method)) {
        return { label: `Went to card (recorded as ${methodLabel(row.method)})`, warning: true };
      }
      return { label: methodLabel(row.method) };
  }
}
