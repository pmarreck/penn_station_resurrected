// Waiting-room services (Gibbs Fig. 2, p. 268, E48). The fittings and
// which side serves which purpose are interpretations of the plan symbols.
import { LEVEL, m } from './plan.js';
import { notice } from './notices.js';

export const serviceArches = [-90, 90].map(z => ({
  u0: m(z - 28), u1: m(z + 28), y0: LEVEL.waitingRoom, y1: LEVEL.waitingRoom + m(43), arch: true,
}));

export function buildOffices(kit, east, west) {
  const y = h => LEVEL.waitingRoom + m(h);
  for (const face of [1, -1]) for (const sign of [-1, 1]) {
    // Looking out into the hall. Positive depth is behind the counter.
    const x = depth => (face > 0 ? east : west) - face * depth;
    const z = u => sign * 90 + u;
    function box(key, d0, d1, h0, h1, a, b, collide = false) {
      kit.box(key, m(x(d0)), y(h0), m(z(a)), m(x(d1)), y(h1), m(z(b)), { collide, shadow: key !== 'interiorGlass' });
    }
    if(face<0 && sign>0) {
      // Small information counter at the south end of the west bank.
      box('travertine',-3.5,0,0,3.25,-25,-10,true);
      box('darkWood',-3.92,0.2,3.25,3.52,-25.35,-9.65);
      box('brass',-3.98,-3.85,3.34,3.48,-25.38,-9.62);
      for(const u of [-24,-11]) box('bronze',-1.6,-1.45,3.52,8.9,u,u+0.18);
      box('bronze',-1.66,-1.4,7.2,9,-24.4,-10.4);
      notice(kit,'INFORMATION',x(-1.72),y(8.1),z(-17.4),13.6,1.58,-Math.PI/2,'ivory');
    }
    const tickets = sign < 0;
    const phones = !tickets && face < 0;
    if (face > 0) {
      kit.slab('stoneFloor', m(x(22)), m(z(-29)), m(x(0)), m(z(29)), y(0), 0.3, { name: 'general waiting room, service bay' });
      box('travertine', 21, 22, 0, 44, -29, 29, true);
      box('coffers', 6, 22, 43, 44, -29, 29);
      for (const edge of [-28, 28]) box('travertine', 6, 21, 0, 43, edge - 0.45, edge + 0.45, true);
    }
    // The two sub-waiting rooms still open through the middle of the
    // west counters. A glazed screen joins each pair above the aisle.
    const name = tickets ? 'TICKETS' : phones ? 'TELEPHONES' : 'PARCEL ROOM';
    box('travertine', 1, 9, 10, 12.6, -28, 28);
    box('brass', 0.7, 9.3, 12.6, 12.85, -28, 28);
    box('travertine', 0.5, 9.5, 12.85, 13.4, -28, 28);
    notice(kit, name, x(0.94), y(11.3), z(0), 20, 2.25, face * Math.PI / 2);
    for (const u of [-26, -18, -9, 0, 9, 18, 26]) {
      const top = 15 + Math.sqrt(28 ** 2 - u ** 2);
      box('bronze', 3, 3.5, 13.4, top, u - 0.13, u + 0.13);
    }
    box('interiorGlass', 3.3, 3.4, 13.4, 43, -28, 28);
    box('bronze', 3, 3.5, 22, 22.3, -28, 28);
    for (const [a,b] of (face > 0 ? [[-28,28]] : [[-28,-6],[6,28]])) {
      for (const edge of [a,b]) box('travertine', 1, 9, 0, 10, edge - 0.5, edge + 0.5, true);
      const count = face > 0 ? 9 : phones ? 4 : 5;
      const pitch = (b - a) / count;
      if (phones) {
        box('darkWood', 7.6, 8, 0, 10, a, b, true);
        box('darkWood', 2, 8, 8, 10, a, b);
      } else {
        box('travertine', 2, 5, 0, 3.3, a, b, true);
        box('darkWood', 0.7, 5, 3.3, 3.55, a, b);
        box('brass', 0.65, 1, 3.45, 3.56, a, b);
        box('interiorGlass', 2.8, 2.9, 4.6, 10, a, b);
        box('bronze', 2.4, 3.1, 7.7, 8, a, b);
      }
      for (let i = 0; i < count; i++) {
        const l = a + i * pitch, u = l + pitch / 2;
        if (phones) {
          box('darkWood', 1, 8, 0, 9, l, l + 0.32, true);
          box('darkWood', 4, 7.6, 3.3, 3.58, l, l + pitch);
          box('bronze', 6.9, 7.6, 3.58, 6.4, u - 0.65, u + 0.65);
          box('brass', 6.3, 7, 5, 5.5, u - 0.25, u + 0.25);
          box('lampGlobe', 4, 5, 7.8, 8, u - 0.55, u + 0.55);
        } else {
          box('bronze', 2, 3.3, 3.55, 10, l, l + 0.3);
          for (const du of [-1,1]) box('brass', 2.4, 3, 3.55, 7.7, u + du - 0.06, u + du + 0.06);
          box('lampGlobe', 3.5, 4.5, 8.8, 9.2, u - 0.7, u + 0.7);
          if (tickets) {
            box('plaster', 1, 2, 3.55, 3.62, u - 0.4, u + 0.4);
            box('darkWood', 8, 8.5, 0, 10, l, l + pitch);
            for (let h = 4; h < 8; h++) box('brass', 7.35, 8, h, h + 0.09, l, l + pitch);
          } else {
            box('darkWood', 15, 19, 0, 10, l, l + 0.3);
            for (let k = 0; k < 4; k++) {
              const h = 0.4 + k * 2.3;
              box('darkWood', 15, 19, h, h + 0.2, l, l + pitch);
              const top = h + 1 + (i + k) % 4 * 0.38;
              box((i+k)%2 ? 'bronze' : 'plaster', 15, 18, h + 0.2, top, u - 2, u + 2);
              box('brass', 14.9, 18, h + 0.2, top + 0.04, u, u + 0.12);
            }
          }
        }
      }
    }
  }
}
