// Illustrative station time, E47. Independent of frame rate, wall time,
// time zone and the previous frame, including either side of midnight.
const minute = 60;
const repeat = 15 * minute;
const dwell = 7 * minute;
const transit = 50;
export const SERVICES = [
  { platform: 5, destination: 'ST. LOUIS', direction: 1, minute: 5 },
  { platform: 6, destination: 'ATLANTIC CITY', direction: 1, minute: 0 },
  { platform: 7, destination: 'JAMAICA', direction: -1, minute: 10 },
];

export function serviceAt(service, seconds) {
  const elapsed = ((seconds - service.minute * minute) % repeat + repeat) % repeat;
  const until = repeat - elapsed;
  let state = 'away', shift = 0, speed = 0;
  // Constant acceleration from rest. Move 160 m to clear the modeled
  // tunnel portal, with a continuous position and velocity at the stop.
  if (elapsed < transit) {
    state = 'departing';
    shift = 160 * (elapsed/transit)**2;
    speed = 320 * elapsed / transit**2;
  } else if (until <= dwell) {
    state = 'boarding';
  } else if (until <= dwell + transit) {
    state = 'arriving';
    shift = -160 * ((until-dwell)/transit)**2;
    speed = 320 * (until-dwell) / transit**2;
  }
  const prefix=until<=32 && until>22?'Last call for ':until<=20 && until>12?'All aboard for ':null;
  return { ...service, state, shift, speed, until, departure: (seconds+until)%86400,
    call: prefix ? prefix + service.destination.toLowerCase().replace(/\b[a-z]/g, letter => letter.toUpperCase()) + '!' : null };
}

export function nextBoardTime(gate, seconds, firstMinute) {
  const train = SERVICES.find(s => s.platform === gate+1);
  if (train) return serviceAt(train, seconds).departure / 60;
  // Closed platforms retain their illustrative hourly service, with a
  // fixed phase from the original dispatcher estimates.
  const now = seconds/60;
  return firstMinute + 60*(Math.floor((now-firstMinute)/60)+1);
}

// Time until the next demonstration on platform 6. Begin with the nose
// just inside the portal, or five seconds before the last call.
export function watchIn(seconds, arrival) {
  const service = SERVICES.find(s => s.platform===6);
  const lead = arrival ? dwell+transit-1 : 25;
  return (serviceAt(service,seconds).until-lead+repeat)%repeat;
}
