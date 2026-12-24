import { describe, expect, it } from "vitest";
import {
  adjustPendingAmountsForDrift,
  amountLeftToSchedule,
  appendFuturePaymentRow,
  fillBlankFutureRemainder,
  loadFuturePaymentRows,
  removeFuturePaymentRow,
  scheduledTotal,
  splitEvenly,
  updateFuturePaymentAmount,
} from "../flexibleFuturePayments";

describe("appendFuturePaymentRow", () => {
  it("keeps a typed $600 and puts the leftover on the new row", () => {
    const rows = [{ _key: "a", dueDate: "2026-12-21", amount: "600" }];
    const next = appendFuturePaymentRow(rows, 1400, {
      _key: "b",
      dueDate: "",
      amount: "",
    });
    expect(next).toHaveLength(2);
    expect(next[0].amount).toBe("600");
    expect(next[1].amount).toBe("800.00");
  });

  it("does not equal-split when adding a third payment", () => {
    const rows = [
      { _key: "a", amount: "600" },
      { _key: "b", amount: "800" },
    ];
    const next = appendFuturePaymentRow(rows, 1400, { _key: "c", amount: "" });
    expect(next.map((r) => r.amount)).toEqual(["600", "800", ""]);
  });

  it("leaves the new row blank when existing rows already cover the remaining balance", () => {
    const next = appendFuturePaymentRow(
      [{ _key: "a", amount: "700" }, { _key: "b", amount: "700" }],
      1400,
      { _key: "c", amount: "999" },
    );
    expect(next.map((r) => r.amount)).toEqual(["700", "700", ""]);
  });

  it("does not invent a negative leftover when rows are over-scheduled", () => {
    const next = appendFuturePaymentRow(
      [{ _key: "a", amount: "900" }],
      800,
      { _key: "b", amount: "" },
    );
    expect(next[0].amount).toBe("900");
    expect(next[1].amount).toBe("");
  });

  it("treats blank / non-numeric amounts as zero when computing leftover", () => {
    const next = appendFuturePaymentRow(
      [{ _key: "a", amount: "" }, { _key: "b", amount: "abc" }],
      500,
      { _key: "c", amount: "" },
    );
    expect(next[2].amount).toBe("500.00");
  });

  it("handles an empty schedule: first added row gets the full remaining", () => {
    const next = appendFuturePaymentRow([], 1400, { _key: "a", amount: "" });
    expect(next.map((row) => row.amount)).toEqual(["1400.00"]);
  });

  it("handles zero / missing remaining without throwing", () => {
    expect(appendFuturePaymentRow([{ _key: "a", amount: "10" }], 0, { _key: "b" })[1].amount).toBe("");
    expect(appendFuturePaymentRow([{ _key: "a", amount: "10" }], undefined, { _key: "b" })[1].amount).toBe("");
    expect(appendFuturePaymentRow(null, 100, { _key: "a" }).map((row) => row.amount)).toEqual(["100.00"]);
  });

  it("preserves due dates and keys on existing rows", () => {
    const rows = [{ _key: "a", dueDate: "2026-12-21", amount: "250.50", note: "keep" }];
    const next = appendFuturePaymentRow(rows, 500, { _key: "b", dueDate: "2026-12-28" });
    expect(next[0]).toEqual(rows[0]);
    expect(next[1]).toMatchObject({ _key: "b", dueDate: "2026-12-28", amount: "249.50" });
  });

  it("keeps an initial-payment leftover: $1600 total, $200 initial, typed $600, new row $800", () => {
    const remaining = 1600 - 200;
    const next = appendFuturePaymentRow(
      [{ _key: "a", amount: "600" }],
      remaining,
      { _key: "b", amount: "" },
    );
    expect(next.map((r) => r.amount)).toEqual(["600", "800.00"]);
  });
});

describe("updateFuturePaymentAmount", () => {
  it("keeps the first payment at $200 when the second payment is changed to $600 (#127)", () => {
    const rows = [
      { _key: "a", amount: "200" },
      { _key: "b", amount: "1200" },
    ];
    const next = updateFuturePaymentAmount(rows, "b", "600");
    expect(next.map((r) => r.amount)).toEqual(["200", "600"]);
    expect(amountLeftToSchedule(1400, 0, next)).toBe(600);
  });

  it("does not rewrite the first payment while the second amount is typed digit by digit", () => {
    let rows = [
      { _key: "a", amount: "200" },
      { _key: "b", amount: "1200" },
    ];
    for (const typed of ["6", "60", "600"]) {
      rows = updateFuturePaymentAmount(rows, "b", typed);
      expect(rows[0].amount).toBe("200");
      expect(rows[1].amount).toBe(typed);
    }
  });

  it("keeps the second payment when the first payment is edited", () => {
    const next = updateFuturePaymentAmount(
      [{ _key: "a", amount: "700" }, { _key: "b", amount: "700" }],
      "a",
      "200",
    );
    expect(next.map((r) => r.amount)).toEqual(["200", "700"]);
  });

  it("leaves the other rows alone when a middle payment changes", () => {
    const next = updateFuturePaymentAmount(
      [
        { _key: "a", amount: "200" },
        { _key: "b", amount: "600" },
        { _key: "c", amount: "600" },
      ],
      "b",
      "100",
    );
    expect(next.map((r) => r.amount)).toEqual(["200", "100", "600"]);
  });

  it("keeps other amounts when a row is cleared", () => {
    const next = updateFuturePaymentAmount(
      [{ _key: "a", amount: "200" }, { _key: "b", amount: "600" }],
      "b",
      "",
    );
    expect(next.map((r) => r.amount)).toEqual(["200", ""]);
  });

  it("does not pull the overflow back from another row when one amount is too large", () => {
    const next = updateFuturePaymentAmount(
      [{ _key: "a", amount: "200" }, { _key: "b", amount: "600" }],
      "b",
      "1300",
    );
    expect(next.map((r) => r.amount)).toEqual(["200", "1300"]);
    expect(amountLeftToSchedule(1400, 0, next)).toBe(-100);
  });

  it("preserves cents and the raw typed value", () => {
    const next = updateFuturePaymentAmount(
      [{ _key: "a", amount: "200.50" }, { _key: "b", amount: "10" }],
      "b",
      "199.50",
    );
    expect(next.map((r) => r.amount)).toEqual(["200.50", "199.50"]);
    expect(scheduledTotal(next)).toBe(400);
  });

  it("leaves the schedule unchanged when the edited row is missing", () => {
    const rows = [{ _key: "a", amount: "200" }, { _key: "b", amount: "600" }];
    expect(updateFuturePaymentAmount(rows, "missing", "1")).toEqual(rows);
    expect(updateFuturePaymentAmount(null, "a", "1")).toEqual([]);
  });
});

describe("removeFuturePaymentRow", () => {
  it("removes one row and keeps the remaining typed amounts", () => {
    const next = removeFuturePaymentRow(
      [
        { _key: "a", amount: "200" },
        { _key: "b", amount: "600" },
        { _key: "c", amount: "600" },
      ],
      "b",
    );
    expect(next.map((r) => r.amount)).toEqual(["200", "600"]);
  });
});

describe("fillBlankFutureRemainder", () => {
  it("puts the wallet leftover on a blank future payment", () => {
    const next = fillBlankFutureRemainder([{ _key: "a", amount: "" }], 300);
    expect(next[0].amount).toBe("300.00");
  });

  it("updates the automatic remainder while the initial payment is typed", () => {
    const first = fillBlankFutureRemainder([{ _key: "a", amount: "" }], 1393);
    const second = fillBlankFutureRemainder(first, 700);
    expect(second[0].amount).toBe("700.00");
  });

  it("does not rewrite a typed future payment", () => {
    const rows = [{ _key: "a", amount: "600" }];
    expect(fillBlankFutureRemainder(rows, 1200)[0].amount).toBe("600");
  });

  it("keeps a typed $600 and moves only the automatic leftover", () => {
    const rows = appendFuturePaymentRow(
      [{ _key: "a", amount: "600" }],
      1400,
      { _key: "b", amount: "" },
    );
    const next = fillBlankFutureRemainder(rows, 1200);
    expect(next.map((row) => row.amount)).toEqual(["600", "600.00"]);
  });

  it("leaves two blank rows blank instead of equal-splitting them", () => {
    const rows = [{ _key: "a", amount: "" }, { _key: "b", amount: "" }];
    expect(fillBlankFutureRemainder(rows, 1400).map((row) => row.amount)).toEqual(["", ""]);
  });
});

describe("adjustPendingAmountsForDrift", () => {
  it("takes a $200 shortfall from the last payment and keeps $200 and $600", () => {
    expect(adjustPendingAmountsForDrift([200, 600, 600], 1200)).toEqual([200, 600, 400]);
  });

  it("adds extra outstanding balance to the last payment", () => {
    expect(adjustPendingAmountsForDrift([200, 600], 900)).toEqual([200, 700]);
  });

  it("does not heal a paid-off balance by setting a payment to $0", () => {
    expect(adjustPendingAmountsForDrift([200, 600], 0)).toBeNull();
  });
});

describe("loadFuturePaymentRows", () => {
  it("opens a saved $200 / $600 schedule without equal-splitting it", () => {
    const saved = [
      { _key: "0", amount: "200.00", dueDate: "2026-12-21" },
      { _key: "1", amount: "600.00", dueDate: "2027-01-21" },
    ];
    expect(loadFuturePaymentRows(saved)).toEqual(saved);
    expect(loadFuturePaymentRows(saved)).not.toBe(saved);
  });
});

describe("amountLeftToSchedule", () => {
  it("reports the unscheduled balance after an initial payment and typed future rows", () => {
    expect(amountLeftToSchedule(1400, 200, [{ amount: "200" }, { amount: "600" }])).toBe(400);
  });

  it("treats a balanced schedule as zero left", () => {
    expect(amountLeftToSchedule(1400, 200, [{ amount: "600" }, { amount: "600" }])).toBe(0);
  });
});

describe("splitEvenly", () => {
  it("still equal-splits when that is requested", () => {
    expect(splitEvenly([{ _key: "a" }, { _key: "b" }], 1400).map((r) => r.amount)).toEqual([
      "700.00",
      "700.00",
    ]);
  });

  it("puts the cent remainder on the last row", () => {
    expect(splitEvenly([{ _key: "a" }, { _key: "b" }, { _key: "c" }], 100).map((r) => r.amount)).toEqual([
      "33.33",
      "33.33",
      "33.34",
    ]);
  });

  it("returns an empty list for no rows and zeros amounts when remaining is 0", () => {
    expect(splitEvenly([], 100)).toEqual([]);
    expect(splitEvenly([{ _key: "a" }, { _key: "b" }], 0).map((r) => r.amount)).toEqual(["0.00", "0.00"]);
  });
});
