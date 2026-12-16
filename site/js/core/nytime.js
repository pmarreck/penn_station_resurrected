// New York time for a modern visitor, and the standard time the station's
// clocks would have shown.
//
// The visitor's instant is real: the sun and sky follow it. In 1910-1913 the
// railroads and the city kept Eastern Standard Time all year; daylight saving
// time did not arrive in the United States until 1918. The station clocks
// therefore show standard time, which in summer reads an hour behind the
// visitor's own New York clock.

const NY_ZONE = 'America/New_York';
const EST_OFFSET_MS = -5 * 3600 * 1000;

let formatter = null;
function nyFormatter() {
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-US', {
      timeZone: NY_ZONE,
      hourCycle: 'h23',
      year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', second: '2-digit',
      timeZoneName: 'short',
    });
  }
  return formatter;
}

// Wall-clock fields of the visitor's New York time for an instant.
export function newYorkParts(date) {
  const parts = {};
  for (const p of nyFormatter().formatToParts(date)) parts[p.type] = p.value;
  return {
    year: Number(parts.year),
    month: Number(parts.month),
    day: Number(parts.day),
    hour: Number(parts.hour) % 24,
    minute: Number(parts.minute),
    second: Number(parts.second),
    zone: parts.timeZoneName || '',
  };
}

// Station clock time: Eastern Standard Time, with fractional seconds so the
// hands can sweep smoothly.
export function stationClock(date) {
  const ms = date.getTime() + EST_OFFSET_MS;
  const dayMs = ((ms % 86400000) + 86400000) % 86400000;
  const seconds = dayMs / 1000;
  const hour = Math.floor(seconds / 3600);
  const minute = Math.floor((seconds % 3600) / 60);
  const second = seconds % 60;
  return { hour, minute, second, secondsOfDay: seconds };
}

// Clock hand angles in radians, clockwise from twelve.
export function handAngles(clock) {
  const s = clock.secondsOfDay;
  const twoPi = Math.PI * 2;
  return {
    hour: ((s / 3600) % 12) / 12 * twoPi,
    minute: ((s / 60) % 60) / 60 * twoPi,
    second: (s % 60) / 60 * twoPi,
  };
}

// The visitor can move time away from now. The simulation instant is the
// real instant plus an offset, so time keeps flowing after an adjustment and
// "now" is always one reset away.
export class SimClock {
  constructor(nowFn = () => Date.now()) {
    this.nowFn = nowFn;
    this.offsetMs = 0;
  }
  instant() {
    return new Date((this.pausedAt ?? this.nowFn()) + this.offsetMs);
  }
  setPaused(paused) {
    if (paused) this.pausedAt ??= this.nowFn();
    else if (this.pausedAt !== undefined) {
      this.offsetMs += this.pausedAt - this.nowFn();
      this.pausedAt = undefined;
    }
  }
  isLive() {
    return this.offsetMs === 0 && this.pausedAt === undefined;
  }
  resetToNow() {
    this.pausedAt = undefined;
    this.offsetMs = 0;
  }
  shift(ms) {
    this.offsetMs += ms;
  }
  // Set the New York clock time of day (minutes after midnight, visitor's
  // zone) while keeping the date, by shifting the offset.
  setNewYorkMinutes(targetMinutes) {
    const now = this.instant();
    const p = newYorkParts(now);
    const current = p.hour * 60 + p.minute;
    const delta = (targetMinutes - current) * 60000 - p.second * 1000 - now.getMilliseconds();
    // Crossing a daylight-saving boundary can change the UTC offset.
    // Keep a nonexistent spring time in the next valid hour.
    const result = newYorkParts(new Date(now.getTime() + delta));
    const miss = (result.hour * 60 + result.minute - targetMinutes + 2160) % 1440 - 720;
    const corrected = newYorkParts(new Date(now.getTime() + delta - miss * 60000));
    this.offsetMs += delta - (corrected.hour * 60 + corrected.minute === targetMinutes ? miss * 60000 : 0);
  }
}
