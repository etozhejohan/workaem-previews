// CMS dates are local wall-clock values in Kemerovo. Keep them independent of
// the visitor's device time zone, including when exporting an appointment.
const offset = 7 * 60 * 60 * 1000
const day = 24 * 60 * 60 * 1000
export const clubDate = now => new Date(now + offset).toISOString().slice(0, 10)
export const nextMidnight = now => Math.floor((now + offset) / day + 1) * day - offset
export function startTime(when) {
  if (!/^[1-9]\d{3}-\d\d-\d\dT(?:[01]\d|2[0-3]):[0-5]\d$/.test(when)) return NaN
  const start = Date.parse(when + ':00+07:00')
  return Number.isFinite(start) && clubDate(start) === when.slice(0, 10) ? start : NaN
}
const rubles = new Intl.NumberFormat('ru-RU')
const kopecks = new Intl.NumberFormat('ru-RU', {minimumFractionDigits: 2,maximumFractionDigits: 2})
export function seatPrice(value) {
  const text = String(value ?? '').trim()
  if (/^бесплатно$/iu.test(text)) return 0
  // Only multiply unambiguous amounts. Ranges, "от …" and flat group
  // quotes stay exactly as written by the editor.
  const match = text.match(/^(\d{1,8}|\d{1,3}(?:[ \u00a0\u202f]\d{3}){1,2})(?:[.,](\d{1,2}))?\s*(?:₽|р\.?|руб\.?|рублей|рубля|рубль)?$/iu)
  if (!match) return null
  return Number(match[1].replace(/\s/g,'')) * 100 + Number((match[2] || '').padEnd(2, '0'))
}
export function formatCost(cents, value, count = 1) {
  if (cents === null) return value?.trim() || 'Уточнить цену'
  const sum = cents * count
  return sum ? (sum % 100 ? kopecks : rubles).format(sum / 100) + ' ₽' : 'Бесплатно'
}
const utc = ms => new Date(ms).toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z'
const escapeText = text => String(text).replace(/[\\,;]/g, '\\$&').replace(/\r\n?|\n/g, '\\n')
// Fold to 75 octets, including the leading space on continuation lines.
function fold(line) {
  let out = '', bytes = 0
  for (const ch of line) {
    const cp = ch.codePointAt(0)
    const size = cp < 128 ? 1 : cp < 2048 ? 2 : cp < 65536 ? 3 : 4
    if (bytes + size > 75) { out += '\r\n '; bytes = 1 }
    out += ch
    bytes += size
  }
  return out
}
export function calendarFile(event, location, now = Date.now()) {
  const start = startTime(event.when)
  if (!(start > now)) return null
  const label = utc(start)
  const description = [event.description, 'Время начала по Кемерову — ' + event.when.slice(11) + '. Запись и наличие мест уточните у Жанны.'].filter(Boolean).join('\n\n')
  return [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Zhanna Bogdanova//Calendar//RU',
    'BEGIN:VEVENT', 'UID:' + label + '-' + encodeURIComponent(event.name) + '@zhanna-consultant',
    'DTSTAMP:' + utc(now), 'DTSTART:' + label,
    'SUMMARY:' + escapeText(event.name),
    ...(location ? ['LOCATION:' + escapeText(location)] : []),
    'DESCRIPTION:' + escapeText(description), 'STATUS:TENTATIVE', 'TRANSP:TRANSPARENT',
    'END:VEVENT', 'END:VCALENDAR'
  ].map(fold).join('\r\n') + '\r\n'
}
