/**
 * Helpers for Flexible billing's "future payments" builder.
 * Adding a row must not wipe amounts staff already typed.
 */

export function splitEvenly(rows, remaining) {
  const list = rows || [];
  const total = Number(remaining) || 0;
  const base = list.length ? Math.floor((total / list.length) * 100) / 100 : 0;
  return list.map((row, i) => ({
    ...row,
    amount: (
      i === list.length - 1
        ? Number((total - base * (list.length - 1)).toFixed(2))
        : base
    ).toFixed(2),
  }));
}

/** Keep existing row amounts; the new row gets only what is still left to schedule. */
export function appendFuturePaymentRow(rows, remaining, newRow) {
  const list = rows || [];
  const total = Number(remaining) || 0;
  const scheduled = list.reduce((sum, row) => sum + (Number(row.amount) || 0), 0);
  const leftover = Math.max(0, Number((total - scheduled).toFixed(2)));
  return [
    ...list,
    {
      ...newRow,
      amount: leftover > 0 ? leftover.toFixed(2) : "",
    },
  ];
}
