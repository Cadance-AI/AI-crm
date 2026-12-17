import { describe, expect, it } from "vitest";
import { appendFuturePaymentRow, splitEvenly } from "../flexibleFuturePayments";

describe("appendFuturePaymentRow", () => {
  it("keeps a typed $600 and puts the leftover on the new row (Issue 1)", () => {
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
    expect(next).toEqual([{ _key: "a", amount: "1400.00" }]);
  });

  it("handles zero / missing remaining without throwing", () => {
    expect(appendFuturePaymentRow([{ _key: "a", amount: "10" }], 0, { _key: "b" })[1].amount).toBe("");
    expect(appendFuturePaymentRow([{ _key: "a", amount: "10" }], undefined, { _key: "b" })[1].amount).toBe("");
    expect(appendFuturePaymentRow(null, 100, { _key: "a" })).toEqual([{ _key: "a", amount: "100.00" }]);
  });

  it("preserves due dates and keys on existing rows", () => {
    const rows = [{ _key: "a", dueDate: "2026-12-21", amount: "250.50", note: "keep" }];
    const next = appendFuturePaymentRow(rows, 500, { _key: "b", dueDate: "2026-12-28" });
    expect(next[0]).toEqual(rows[0]);
    expect(next[1]).toMatchObject({ _key: "b", dueDate: "2026-12-28", amount: "249.50" });
  });
});

describe("splitEvenly", () => {
  it("still equal-splits when that is requested (e.g. editing one amount's neighbors)", () => {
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
