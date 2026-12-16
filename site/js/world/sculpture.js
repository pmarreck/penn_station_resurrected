// Sculpture on the Seventh Avenue front, as massing readable from the street
// 50 to 65 ft below: Adolph Weinman's eagles on the attic and the group
// around the clock (photograph 2016814960; E38). The forms are simplified
// interpretations, not portraits of the carvings. All face east, toward the
// avenue (-x), and are built in the front's granite.
import * as THREE from 'three';
import { lathe } from './shapes.js';

const KEY = 'granite';

// An eagle with half-raised wings standing on a small pedestal. (x, y, z)
// is the pedestal's foot in meters; `size` is the bird's height in meters.
export function eagle(kit, x, y, z, size) {
  const s = size;
  const p = 0.18 * s;   // pedestal height
  kit.box(KEY, x - 0.32 * s, y, z - 0.42 * s, x + 0.32 * s, y + p, z + 0.42 * s, { collide: false });
  const y0 = y + p;
  // Body: an upright, rounded form, broad at the breast.
  lathe(kit, KEY, x, z, [
    [0.001, 0], [0.2 * s, 0.03 * s], [0.27 * s, 0.25 * s], [0.25 * s, 0.5 * s],
    [0.17 * s, 0.68 * s], [0.1 * s, 0.76 * s], [0.001, 0.78 * s],
  ].map(([r, yy]) => [r, y0 + yy]), 10);
  // Head and hooked beak, turned to face the avenue.
  const head = new THREE.SphereGeometry(0.11 * s, 10, 8);
  head.translate(x - 0.03 * s, y0 + 0.83 * s, z);
  kit.add(KEY, head);
  kit.bar(KEY, { x: x - 0.1 * s, y: y0 + 0.84 * s, z }, { x: x - 0.22 * s, y: y0 + 0.78 * s, z }, 0.06 * s, 0.07 * s);
  // Wings: from each shoulder up and out to the wrist, then down to the tip,
  // broad faces toward the street.
  for (const k of [-1, 1]) {
    const shoulder = { x: x + 0.05 * s, y: y0 + 0.62 * s, z: z + k * 0.18 * s };
    const wrist = { x: x + 0.08 * s, y: y0 + 1.0 * s, z: z + k * 0.62 * s };
    const tip = { x: x + 0.1 * s, y: y0 + 0.42 * s, z: z + k * 0.95 * s };
    kit.bar(KEY, shoulder, wrist, 0.07 * s, 0.34 * s);
    kit.bar(KEY, wrist, tip, 0.06 * s, 0.3 * s);
  }
  // Tail fanned down behind the feet.
  kit.bar(KEY, { x: x + 0.12 * s, y: y0 + 0.2 * s, z }, { x: x + 0.3 * s, y: y0 + 0.02 * s, z }, 0.3 * s, 0.05 * s);
}

// A standing draped figure, `h` meters tall, at (x, y, z), with a great wing
// rising behind on the side away from the clock (`side` -1 or 1) and the
// near arm raised toward the dial.
export function figure(kit, x, y, z, h, side) {
  lathe(kit, KEY, x, z, [
    [0.001, 0], [0.2 * h, 0.01 * h], [0.17 * h, 0.25 * h], [0.13 * h, 0.55 * h],
    [0.11 * h, 0.72 * h], [0.13 * h, 0.8 * h], [0.09 * h, 0.86 * h], [0.04 * h, 0.88 * h],
    [0.055 * h, 0.92 * h], [0.06 * h, 0.96 * h], [0.001, 1.0 * h],
  ].map(([r, yy]) => [r, y + yy]), 12);
  // The arm toward the clock, reaching up to the dial's rim.
  kit.bar(KEY, { x, y: y + 0.8 * h, z: z - side * 0.1 * h }, { x: x - 0.05 * h, y: y + 0.95 * h, z: z - side * 0.32 * h }, 0.05 * h, 0.05 * h);
  // The wing, broad and swept up past the head.
  kit.bar(KEY, { x: x + 0.08 * h, y: y + 0.45 * h, z: z + side * 0.12 * h }, { x: x + 0.1 * h, y: y + 1.12 * h, z: z + side * 0.3 * h }, 0.05 * h, 0.22 * h);
}
