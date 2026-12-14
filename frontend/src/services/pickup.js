// Horarios de retiro a partir del horario de atención de la tienda.
// Se trabaja en la hora local del dispositivo (los clientes están en Argentina).
const DEFAULT_RANGES = [{ from: '07:30', to: '13:30' }, { from: '16:00', to: '21:30' }];
// Horario por día de la semana: days[0] = domingo ... days[6] = sábado. Un día sin turnos está cerrado.
export const DEFAULT_HOURS = { days: Array.from({ length: 7 }, () => DEFAULT_RANGES.map(range => ({ ...range }))) };
export const DAY_NAMES = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
export const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0];

const PREP_MINUTES = 30; // tiempo mínimo para preparar el pedido
const SLOT_MINUTES = 15;

const toMinutes = time => {
  const [hours, minutes] = String(time).split(':').map(Number);
  return hours * 60 + minutes;
};

// Acepta también el formato viejo ({ ranges, closed_days }) por si quedó guardado en algún lado.
export function toDays(hours) {
  if (Array.isArray(hours?.days) && hours.days.length === 7) return hours.days;
  if (Array.isArray(hours?.ranges)) return Array.from({ length: 7 }, (_, day) => (hours.closed_days ?? []).includes(day) ? [] : hours.ranges);
  return DEFAULT_HOURS.days;
}

// Turnos de un día (0 = domingo) en minutos, ordenados.
export function rangesFor(hours, weekday) {
  return (toDays(hours)[weekday] ?? [])
    .map(range => ({ from: toMinutes(range.from), to: toMinutes(range.to) }))
    .filter(range => Number.isFinite(range.from) && Number.isFinite(range.to) && range.from < range.to)
    .sort((a, b) => a.from - b.from);
}

const atMinutes = (day, minutes) => {
  const date = new Date(day);
  date.setHours(0, minutes, 0, 0);
  return date;
};
const minutesOf = date => date.getHours() * 60 + date.getMinutes();
const ceilTo = (minutes, step) => Math.ceil(minutes / step) * step;

export function isOpenAt(date, hours) {
  const minutes = minutesOf(date);
  return rangesFor(hours, date.getDay()).some(range => minutes >= range.from && minutes < range.to);
}

// "En 30 min" / "En 1 hora": solo si a esa hora la tienda está abierta.
export function quickOptions(now, hours) {
  return [{ id: 'in30', label: 'En 30 min', minutes: 30 }, { id: 'in60', label: 'En 1 hora', minutes: 60 }]
    .map(option => {
      const at = new Date(now);
      at.setSeconds(0, 0);
      at.setMinutes(ceilTo(at.getMinutes() + option.minutes, 5));
      return { ...option, at };
    })
    .filter(option => isOpenAt(option.at, hours));
}

// Próximos días con horarios disponibles (hasta `days` días con atención).
export function slotDays(now, hours, days = 2) {
  const result = [];
  const earliest = minutesOf(now) + PREP_MINUTES;

  for (let offset = 0; offset < 8 && result.length < days; offset++) {
    const day = new Date(now);
    day.setDate(day.getDate() + offset);
    const slots = [];
    for (const range of rangesFor(hours, day.getDay())) {
      const start = offset === 0 ? Math.max(range.from, ceilTo(earliest, SLOT_MINUTES)) : range.from;
      for (let minutes = start; minutes <= range.to - SLOT_MINUTES; minutes += SLOT_MINUTES) {
        slots.push(atMinutes(day, minutes));
      }
    }
    if (slots.length) result.push({ offset, label: dayLabel(offset, day), slots });
  }
  return result;
}

export function dayLabel(offset, date) {
  if (offset === 0) return 'Hoy';
  if (offset === 1) return 'Mañana';
  return DAY_NAMES[date.getDay()];
}

export const formatTime = date => date.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit', hour12: false });

// "hoy 18:30", "mañana 9:00", "viernes 9:00", relativo a `now`.
export function formatPickup(value, now = new Date()) {
  if (!value) return '';
  const date = new Date(value);
  const today = new Date(now); today.setHours(0, 0, 0, 0);
  const that = new Date(date); that.setHours(0, 0, 0, 0);
  const offset = Math.round((that - today) / 86400000);
  const day = offset === 0 ? 'hoy' : offset === 1 ? 'mañana' : offset === -1 ? 'ayer'
    : date.toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'numeric' });
  return `${day} ${formatTime(date)}`;
}

// Resumen para Configuración: "Lun a Sáb 8:00–21:00 · Dom 8:00–13:00 y 18:00–20:00".
const shortTime = minutes => `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, '0')}`;
const dayText = (hours, day) => rangesFor(hours, day).map(range => `${shortTime(range.from)}–${shortTime(range.to)}`).join(' y ') || 'cerrado';
export function describeHours(hours) {
  const groups = [];
  for (const day of WEEK_ORDER) {
    const text = dayText(hours, day);
    const last = groups.at(-1);
    if (last && last.text === text) last.to = day;
    else groups.push({ from: day, to: day, text });
  }
  const name = day => DAY_NAMES[day].slice(0, 3);
  return groups.map(group => `${name(group.from)}${group.from === group.to ? '' : ` a ${name(group.to)}`} ${group.text}`).join(' · ');
}
