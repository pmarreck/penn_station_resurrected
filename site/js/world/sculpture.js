// Sculpture on the station's fronts, as massing readable from the street
// 50 to 65 ft below: Adolph Weinman's eagles on the attics and the groups
// around the clocks (photograph 2016814960; E38). The forms are simplified
// interpretations, not portraits of the carvings. Each is built in a front's
// local frame (frame.js), facing outward toward the street, in the front's
// granite. Local offsets here are in meters: d inward, u along the front.
import * as THREE from 'three';
import { lathe } from './shapes.js';

const KEY = 'granite';

// A vertical lathe centered at local (d, u).
function latheAt(kit, F, d, u, profile, segments) {
  const c = F.pm(d, 0, u);
  lathe(kit, KEY, c.x, c.z, profile, segments);
}

// An eagle with half-raised wings standing on a small pedestal. (d, y, u)
// is the pedestal's foot in meters; `size` is the bird's height in meters.
export function eagle(kit, F, d, y, u, size) {
  kit.stats.eagles=(kit.stats.eagles??0)+1;
  const s = size;
  const p = 0.18 * s;   // pedestal height
  F.boxm(kit, KEY, d - 0.32 * s, y, u - 0.42 * s, d + 0.32 * s, y + p, u + 0.42 * s, { collide: false });
  const y0 = y + p;
  // Body: an upright, rounded form, broad at the breast.
  latheAt(kit, F, d, u, [
    [0.001, 0], [0.2 * s, 0.03 * s], [0.27 * s, 0.25 * s], [0.25 * s, 0.5 * s],
    [0.17 * s, 0.68 * s], [0.1 * s, 0.76 * s], [0.001, 0.78 * s],
  ].map(([r, yy]) => [r, y0 + yy]), 10);
  // Head and hooked beak, turned to face the street.
  const head = new THREE.SphereGeometry(0.11 * s, 10, 8);
  const hc = F.pm(d - 0.12 * s, y0 + 0.79 * s, u);
  head.translate(hc.x, hc.y, hc.z);
  kit.add(KEY, head);
  kit.bar(KEY, F.pm(d - 0.1 * s, y0 + 0.84 * s, u), F.pm(d - 0.29 * s, y0 + 0.77 * s, u), 0.06 * s, 0.07 * s);
  kit.bar(KEY,F.pm(d-0.28*s,y0+0.79*s,u),F.pm(d-0.30*s,y0+0.715*s,u),0.047*s,0.042*s);
  // Broad, half-folded wings with separate drooping primaries, based
  // on the surviving bird photographed at Seventh Avenue (E57).
  for (const k of [-1,1]) {
    const point=(depth,h,width)=>F.pm(d+depth*s,y0+h*s,u+k*width*s);
    const shoulder=point(0.015,0.55,0.16);
    const wrist=point(0.045,0.82,0.46);
    kit.bar(KEY,shoulder,wrist,0.19*s,0.24*s);
    for (let i=0;i<6;i++) {
      const f=i/5;
      const base=point(0.03,0.55+0.415*Math.sin(f*2.25),0.22+0.34*f);
      const tip=point(0.12,0.025+0.33*f*f,0.25+0.38*f);
      const shaft=new THREE.Vector3(tip.x-base.x,tip.y-base.y,tip.z-base.z);
      const feather=new THREE.SphereGeometry(1,6,4);
      feather.scale(0.088*s,shaft.length()*0.57,0.087*s);
      feather.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),shaft.normalize()));
      feather.translate((base.x+tip.x)/2,(base.y+tip.y)/2,(base.z+tip.z)/2);
      kit.add(KEY,feather);
    }
    const talon=point(-0.19,0.055,0.11);
    kit.bar(KEY,talon,point(0,0.18,0.11),0.13*s,0.10*s);
  }
  // Tail fanned down behind the feet.
  kit.bar(KEY, F.pm(d + 0.12 * s, y0 + 0.2 * s, u), F.pm(d + 0.3 * s, y0 + 0.02 * s, u), 0.3 * s, 0.05 * s);
}

// A standing draped figure, `h` meters tall, at local (d, y, u), with a
// great wing rising behind on the side away from the clock (`side` -1 or 1,
// in u) and the near arm raised toward the dial.
export function figure(kit, F, d, y, u, h, side) {
  latheAt(kit, F, d, u, [
    [0.001, 0], [0.2 * h, 0.01 * h], [0.17 * h, 0.25 * h], [0.13 * h, 0.55 * h],
    [0.11 * h, 0.72 * h], [0.13 * h, 0.8 * h], [0.09 * h, 0.86 * h], [0.04 * h, 0.88 * h],
    [0.055 * h, 0.92 * h], [0.06 * h, 0.96 * h], [0.001, 1.0 * h],
  ].map(([r, yy]) => [r, y + yy]), 12);
  // The arm toward the clock, reaching up to the dial's rim.
  kit.bar(KEY, F.pm(d, y + 0.8 * h, u - side * 0.1 * h), F.pm(d - 0.05 * h, y + 0.95 * h, u - side * 0.32 * h), 0.05 * h, 0.05 * h);
  for(let i=-2;i<=2;i++) {
    const w=0.058*i;
    kit.bar(KEY,F.pm(d-0.11*h,y+0.69*h,u+w*h*0.62),F.pm(d-0.185*h,y+0.04*h,u+w*h),0.031*h,0.05*h);
    kit.bar(KEY,F.pm(d+0.08*h,y+0.51*h,u+side*0.1*h),F.pm(d+0.10*h,y+(1.11-w)*h,u+side*(0.26+w)*h),0.056*h,0.066*h);
  }
  // The wing, broad and swept up past the head.
  kit.bar(KEY, F.pm(d + 0.08 * h, y + 0.45 * h, u + side * 0.12 * h), F.pm(d + 0.1 * h, y + 1.12 * h, u + side * 0.3 * h), 0.05 * h, 0.22 * h);
}
