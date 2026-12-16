const DATE_RE = /^\d{4}-\d{2}-\d{2}$/

export function toDateOnly(date = new Date()): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function parts(date: string): [number, number, number] {
  if (!DATE_RE.test(date)) throw new Error(`Некорректная дата: ${date}`)
  const [year, month, day] = date.split('-').map(Number)
  return [year, month, day]
}

export function addDays(date: string, days: number): string {
  const [year, month, day] = parts(date)
  const value = new Date(year, month - 1, day, 12)
  value.setDate(value.getDate() + days)
  return toDateOnly(value)
}

export function daysBetween(from: string, to: string): number {
  const [fromYear, fromMonth, fromDay] = parts(from)
  const [toYear, toMonth, toDay] = parts(to)
  const fromUtc = Date.UTC(fromYear, fromMonth - 1, fromDay)
  const toUtc = Date.UTC(toYear, toMonth - 1, toDay)
  return Math.round((toUtc - fromUtc) / 86_400_000)
}

export function daysLeft(expiresAt: string, today: string): number {
  return daysBetween(today, expiresAt)
}

export function formatDate(date: string): string {
  const [year, month, day] = parts(date)
  return new Intl.DateTimeFormat('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric' })
    .format(new Date(year, month - 1, day, 12))
}

export function formatDateTime(value: string): string {
  return new Intl.DateTimeFormat('ru-RU', {
    day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit',
  }).format(new Date(value))
}

export function expiryLabel(expiresAt: string, today: string): string {
  const days = daysLeft(expiresAt, today)
  if (days < 0) return `Просрочено ${Math.abs(days)} дн.`
  if (days === 0) return 'Истекает сегодня'
  if (days === 1) return 'Остался 1 день'
  if (days <= 3) return `Осталось ${days} дня`
  return `Осталось ${days} дн.`
}
