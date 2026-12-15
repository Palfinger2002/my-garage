// Display formatting. Hardcoded on purpose: hryvnia, uk-UA, kilometres. No settings.

const money = new Intl.NumberFormat('uk-UA', { style: 'currency', currency: 'UAH' });

const mileage = new Intl.NumberFormat('uk-UA', {
  style: 'unit',
  unit: 'kilometer',
  maximumFractionDigits: 0,
});

export function formatMoney(amount: number): string {
  return money.format(amount);
}

export function formatMileage(km: number): string {
  return mileage.format(km);
}

// "YYYY-MM-DD" from the LOCAL date parts. toISOString() would use UTC and
// give the wrong day for a few hours around midnight.
export function toIsoDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}
