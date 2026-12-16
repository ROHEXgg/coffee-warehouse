export const formatNumber = (value: number) => new Intl.NumberFormat('ru-RU').format(value)
export const formatMoney = (kopecks: number) => new Intl.NumberFormat('ru-RU', {
  style: 'currency', currency: 'RUB', minimumFractionDigits: 0, maximumFractionDigits: 2,
}).format(kopecks / 100)

export function plural(value: number, forms: [string, string, string]): string {
  const mod100 = Math.abs(value) % 100
  const mod10 = mod100 % 10
  if (mod100 > 10 && mod100 < 20) return forms[2]
  if (mod10 > 1 && mod10 < 5) return forms[1]
  if (mod10 === 1) return forms[0]
  return forms[2]
}
