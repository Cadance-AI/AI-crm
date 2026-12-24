/**
 * Helpers for Flexible billing's "future payments" builder.
 * A typed amount stays until staff change that same row.
 * Adding a row only fills the new row with whatever is still left to schedule.
 */

function money(value) {
  return Number((Number(value) || 0).toFixed(2));
}

export function scheduledTotal(rows) {
  return money((rows || []).reduce((sum, row) => sum + (Number(row.amount) || 0), 0));
}

export function amountLeftToSchedule(total, initialAmount, rows) {
  return money(money(total) - money(initialAmount) - scheduledTotal(rows));
}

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

function isBlankAmount(amount) {
  return amount === "" || amount === null || amount === undefined;
}

function isAdjustableRow(row) {
  return Boolean(row?._auto) || isBlankAmount(row?.amount);
}

/** Keep existing row amounts; the new row gets only what is still left to schedule. */
export function appendFuturePaymentRow(rows, remaining, newRow) {
  const list = rows || [];
  const leftover = Math.max(0, money(money(remaining) - scheduledTotal(list)));
  return [
    ...list,
    {
      ...newRow,
      amount: leftover > 0 ? leftover.toFixed(2) : "",
      _auto: leftover > 0,
    },
  ];
}

/** Change one row's amount and leave every other row exactly as staff typed it. */
export function updateFuturePaymentAmount(rows, key, amount) {
  return (rows || []).map((row) => (
    row._key === key ? { ...row, amount, _auto: false } : row
  ));
}

/**
 * When the initial payment changes, put the leftover on the one row that is still
 * blank or was filled automatically. A typed amount is left alone.
 * Typing the initial payment digit by digit keeps updating that automatic row.
 */
export function fillBlankFutureRemainder(rows, remaining) {
  const list = rows || [];
  const adjustable = list.filter(isAdjustableRow);
  if (adjustable.length !== 1) return list;

  const typedTotal = scheduledTotal(list.filter((row) => !isAdjustableRow(row)));
  const leftover = money(money(remaining) - typedTotal);
  const targetKey = adjustable[0]._key;

  if (leftover <= 0) {
    if (isBlankAmount(adjustable[0].amount) && !adjustable[0]._auto) return list;
    return list.map((row) => (
      row._key === targetKey ? { ...row, amount: "", _auto: false } : row
    ));
  }

  return list.map((row) => (
    row._key === targetKey
      ? { ...row, amount: leftover.toFixed(2), _auto: true }
      : row
  ));
}

/**
 * Bring pending flexible amounts back to the outstanding balance without
 * equal-splitting a custom schedule. Extra balance is added to the last payment.
 * A shortfall is taken from the last payments first, and each payment stays above $0.
 */
export function adjustPendingAmountsForDrift(amounts, outstanding) {
  const list = (amounts || []).map((amount) => money(amount));
  if (!list.length) return null;

  const target = Math.max(0, money(outstanding));
  let drift = money(list.reduce((sum, amount) => sum + amount, 0) - target);
  if (Math.abs(drift) <= 0.01) return list;

  if (drift < 0) {
    list[list.length - 1] = money(list[list.length - 1] - drift);
    return list;
  }

  for (let i = list.length - 1; i >= 0 && drift > 0.01; i -= 1) {
    const reducible = money(list[i] - 0.01);
    if (reducible <= 0) continue;
    const take = Math.min(reducible, drift);
    list[i] = money(list[i] - take);
    drift = money(drift - take);
  }

  return drift > 0.01 ? null : list;
}

/** Drop one row and keep the amounts on the rows that remain. */
export function removeFuturePaymentRow(rows, key) {
  return (rows || []).filter((row) => row._key !== key);
}

/** Load a saved schedule as stored. Opening the editor must not rewrite the amounts. */
export function loadFuturePaymentRows(rows) {
  return (rows || []).map((row) => ({ ...row }));
}
