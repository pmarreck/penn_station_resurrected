// From the high landing at each end of the concourse into the street.
// F2 establishes the lower doors, Fig. 2 the continuing stairs (E49).
import { m, BUILDING, STREET_STAIRS as S, CONCOURSE } from './plan.js';
import { notice } from './notices.js';

export function streetStairs(kit, side, y) {
  const z = d => m(side * d);
  const a = m(S.axis - S.half), b = m(S.axis + S.half);
  const inner = CONCOURSE.endZ, outer = BUILDING.halfWidth;
  kit.slab('travertine', a, z(inner), b, z(S.start), y, 0.35, { name: 'concourse stair vestibule' });
  kit.stairs('travertine', 'z', z(S.start), z(S.end), y, 0, a, b, 19, { name: 'upper street stair', sideKey: 'granite' });
  kit.slab('travertine', a, z(S.end), b, z(outer), 0, 0.35, { name: 'street entrance' });
  for (const [x,d] of [[a,-1],[b,1]]) {
    kit.box('travertine', x, y, z(inner + 4), x + d * 0.45, m(15), z(outer), { name: 'stair hall' });
    for (const t of [0,0.25,0.5,0.75,1]) {
      const h = y*(1-t)+1.15, at = z(S.start+t*(S.end-S.start));
      kit.box('bronze', x,h-0.09,at-0.04, x-d*0.34,h-0.03,at+0.04,{ collide:false });
    }
    kit.bar('brass', { x: x-d*0.32, y: y+1.15, z:z(S.start) }, { x:x-d*0.32, y:1.15, z:z(S.end) }, 0.08, 0.08);
  }
  kit.box('granite', a, y+m(23.5), z(inner+4), b, m(14), z(inner+4.3), { collide: false });
  kit.box('coffers', a, m(14), z(inner+4), b, m(15), z(outer), { collide: false });
  for (const d of [169,184,199,211]) {
    kit.box('bronze', a, m(13), z(d), b, m(14), z(d+0.6), { collide: false });
    kit.box('lampGlobe', a+1, m(12.8), z(d), b-1, m(13), z(d+0.6), { collide: false });
  }
  const facing = side > 0 ? 0 : Math.PI;
  notice(kit, 'CONCOURSE', S.axis, m(15.5), side * (outer+2.02), 14, 2, facing);
  kit.box('travertine', a, y+m(10), z(inner+2), b, y+m(12), z(inner+2.5), { collide: false });
  notice(kit, side > 0 ? '33rd STREET' : '31st STREET', S.axis, y+m(11), side*(inner+1.3), 13, 1.8, Math.PI-facing);
}
