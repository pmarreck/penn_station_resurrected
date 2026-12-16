// The concourse steel: lattice columns branching into cantilever arch
// trusses, groin trusses over the three groined bays, the rafter and purlin
// grid under the glass, and the small latticed arches of the lower roofs.
// F&O'B pp. 197-201; Plates LXIX-LXX; photographs F2, F3 (E07).
import { m, CONCOURSE as C, LEVEL, TRACKS, WEST_OPENING, WEST_APPROACH, platformCentersZ } from './plan.js';
import * as G from './concourse-geometry.js';
import { BarSet, latticeColumn, archTruss, groinTruss, glazingGrid, latticeBetween } from './ironwork.js';

const v = (x, y, z) => ({ x, y, z });

export function buildConcourseSteel(kit, quality) {
  const fine = quality !== 'low';
  const steel = new BarSet(kit.mat('iron'), 'concourse steel', { shadow: false });
  const grid = new BarSet(kit.mat('ironLight'), 'roof grid', { shadow: false });
  const y = LEVEL.concourse;
  const cap = y + m(C.headLine);
  const spring = G.SPRING;
  const colHalf = m(C.columnSize) / 2;
  const trussWidth = m(1.5);

  // ---- Columns ---------------------------------------------------------
  const free = [];
  for (const x of [G.XE, G.XW]) for (const z of G.MAIN_Z) free.push([x, z]);
  const wall = G.MAIN_Z.map((z) => [G.XWALL, z]);
  for (const [x, z] of [...free, ...wall]) {
    // Plinth (estimated from F2: a plain base about 6 ft high, E07).
    kit.box('ironLight', x - colHalf - 0.25, y, z - colHalf - 0.25, x + colHalf + 0.25, y + m(6), z + colHalf + 0.25, { name: 'column base' });
    kit.box('iron', x - colHalf - 0.35, y + m(6), z - colHalf - 0.35, x + colHalf + 0.35, y + m(6) + 0.25, z + colHalf + 0.35, { collide: false });
    latticeColumn(steel, x, z, y + m(6) + 0.25, cap, m(C.columnSize), { spacing: fine ? 0.46 : 0.9 });
    // Cap plate at the head line where the branches begin.
    kit.box('iron', x - colHalf - 0.2, cap - 0.2, z - colHalf - 0.2, x + colHalf + 0.2, cap + 0.1, z + colHalf + 0.2, { collide: false });
    // The column continues above the springing as the post that receives
    // the arch trusses' top chords (Plate LXX).
    latticeColumn(steel, x, z, cap, spring + m(24), m(C.columnSize) * 0.8, { spacing: fine ? 0.5 : 1 });
  }

  const truss = (center, u, half) => archTruss(steel, {
    center, u, halfSpan: half, springY: spring, rise: G.RISE_INTRADOS, capY: cap,
    columnHalf: colHalf, crownDepth: m(C.ribDepthCrown), flare: m(3), width: trussWidth,
    panels: fine ? 72 : 36,
  });

  // ---- East-west barrel arch trusses (N-S planes) -----------------------
  for (const x of [G.XWALL, G.XE, G.XW]) {
    for (const b of G.BARRELS) truss(v(x, 0, b.zc), v(0, 0, 1), b.half);
  }
  // ---- Cross-barrel arch trusses (E-W planes) ----------------------------
  for (const z of G.MAIN_Z) truss(v(G.XC, 0, z), v(1, 0, 0), G.CROSS_HALF);

  // ---- Groin trusses ------------------------------------------------------
  for (const b of G.BARRELS) {
    for (const [ax, az, bx, bz] of [[G.XE, b.z0, G.XW, b.z1], [G.XE, b.z1, G.XW, b.z0]]) {
      groinTruss(steel, {
        a: v(ax, 0, az), b: v(bx, 0, bz), heightAt: G.roofHeight, capY: spring,
        apexDepth: m(C.groinDepth), springDepth: m(6.5), width: m(1.2), panels: fine ? 60 : 30,
      });
    }
  }

  // ---- Rafters and purlins under the glass (F2 detail) ------------------
  const ownsBarrel = (x, z) => G.roofOwner(x, z) === 'barrel';
  const ownsCross = (x, z) => G.roofOwner(x, z) === 'cross';
  const sampling = fine ? 0.6 : 1.2;
  // Curved rafters across each east-west barrel, every ~7 ft along it.
  glazingGrid(grid, {
    x0: G.XWALL + m(5), x1: G.XW - m(2), z0: G.MAIN_Z[0], z1: G.MAIN_Z[3], heightAt: G.roofHeight,
    along: 'z', every: m(7), step: sampling, owns: ownsBarrel, w: 0.105, d: 0.22, drop: 0.18,
  });
  // Straight purlins along each barrel at equal angles of its arch.
  for (const b of G.BARRELS) {
    for (let k = 1; k < 22; k++) {
      const t = (k / 22) * Math.PI;
      const z = b.zc + Math.cos(t) * b.half * G.WIDEN;
      if (Math.abs(z - b.zc) > b.half) continue;
      glazingGrid(grid, {
        x0: G.XWALL, x1: G.XW, z0: z, z1: z, heightAt: G.roofHeight, along: 'x', every: 1,
        step: sampling, owns: ownsBarrel, w: 0.075, d: 0.21, drop: 0.16,
      });
    }
  }
  // The same for the cross barrel.
  glazingGrid(grid, {
    x0: G.XE, x1: G.XW, z0: G.MAIN_Z[0] + m(5), z1: G.MAIN_Z[3] - m(5), heightAt: G.roofHeight,
    along: 'x', every: m(7), step: sampling, owns: ownsCross, w: 0.105, d: 0.22, drop: 0.18,
  });
  for (let k = 1; k < 22; k++) {
    const t = (k / 22) * Math.PI;
    const x = G.XC + Math.cos(t) * G.CROSS_HALF * G.WIDEN;
    if (Math.abs(x - G.XC) > G.CROSS_HALF) continue;
    glazingGrid(grid, {
      x0: x, x1: x, z0: G.MAIN_Z[0], z1: G.MAIN_Z[3], heightAt: G.roofHeight, along: 'z', every: 1,
      step: sampling, owns: ownsCross, w: 0.075, d: 0.21, drop: 0.16,
    });
  }

  // ---- Lower-roof arcades: small latticed arches between columns --------
  // On the north and south column lines and the west column line, the
  // lower roofs rest on arches 17 ft high springing from the head line,
  // with intermediate columns (Plates LXIX-LXX).
  const arcadeLines = [
    { a: v(G.XWALL, 0, G.MAIN_Z[0]), b: v(G.XW, 0, G.MAIN_Z[0]), posts: [G.XWALL, G.XE, m(C.endWallX[0]), m(C.endWallX[1]), G.XW] },
    { a: v(G.XWALL, 0, G.MAIN_Z[3]), b: v(G.XW, 0, G.MAIN_Z[3]), posts: [G.XWALL, G.XE, m(C.endWallX[0]), m(C.endWallX[1]), G.XW] },
    { a: v(G.XW, 0, G.MAIN_Z[0]), b: v(G.XW, 0, G.MAIN_Z[3]), posts: [G.MAIN_Z[0], ...C.westWallZ.map(m).slice(0, 3), G.MAIN_Z[1], G.MAIN_Z[2], ...C.westWallZ.map(m).slice(3), G.MAIN_Z[3]].sort((p, q) => p - q) },
  ];
  for (const line of arcadeLines) {
    const alongX = Math.abs(line.b.x - line.a.x) > 1e-6;
    const fixed = alongX ? line.a.z : line.a.x;
    const at = (s) => (alongX ? v(s, 0, fixed) : v(fixed, 0, s));
    for (const p of line.posts) {
      const isMain = (alongX && [G.XWALL, G.XE, G.XW].some((q) => Math.abs(q - p) < 0.01)) || (!alongX && G.MAIN_Z.some((q) => Math.abs(q - p) < 0.01));
      if (!isMain) {
        const c = at(p);
        latticeColumn(steel, c.x, c.z, y + m(6), y + m(C.fTier), m(1.6), { spacing: fine ? 0.4 : 0.8 });
        kit.box('ironLight', c.x - 0.4, y, c.z - 0.4, c.x + 0.4, y + m(6), c.z + 0.4, { name: 'column base' });
      }
    }
    for (let i = 0; i + 1 < line.posts.length; i++) {
      const p0 = line.posts[i], p1 = line.posts[i + 1];
      const span = p1 - p0;
      if (span < 1) continue;
      const inner = [], outer = [];
      const n = fine ? 24 : 12;
      for (let k = 0; k <= n; k++) {
        const t = k / n;
        const s = p0 + span * t;
        const rise = Math.min(m(C.lowerArchRise), span / 2) * Math.sin(t * Math.PI);
        const c = at(s);
        inner.push(v(c.x, cap + rise, c.z));
        outer.push(v(c.x, Math.max(cap + rise + 0.5, y + m(C.lowerRoofTop) - 0.4), c.z));
      }
      const side = alongX ? v(0, 0, 1) : v(1, 0, 0);
      latticeBetween(steel, inner, outer, side, m(1), { double: true, panel: 1 });
      // F tier: the latticed strut at the foot of the glazed walls.
      const a0 = at(p0), a1 = at(p1);
      const yF = y + m(C.fTier);
      const top = [], bot = [];
      for (let k = 0; k <= 8; k++) {
        const c = at(p0 + span * (k / 8));
        bot.push(v(c.x, yF - m(2.5), c.z));
        top.push(v(c.x, yF, c.z));
      }
      latticeBetween(steel, bot, top, side, m(1.2), { double: true, panel: 1 });
      void a0; void a1;
    }
  }

  // The freestanding posts in 2016815392 run up from the platforms to
  // the low roof. Keep the stair lanes clear on both sides of the axis.
  for (const zc of platformCentersZ()) {
    if (Math.abs(zc) <= WEST_APPROACH.halfWidth || Math.abs(zc) >= WEST_OPENING.halfWidth) continue;
    const z = m(zc-Math.sign(zc)*8.5);
    const beam = y + m(C.lowerRoofTop) - 1.8;
    kit.box('iron',G.XW,beam,z-0.21,m(C.westWall),beam+1.8,z+0.21,{collide:false});
    for (const x of C.lowerRoofX.map(m)) {
      kit.box('ironLight',x-0.40,LEVEL.platform,z-0.40,x+0.40,LEVEL.platform+1.2,z+0.40,{collide:false});
      latticeColumn(steel,x,z,LEVEL.platform+1.2,beam,m(2),{spacing:fine?1.55:2.4,angle:0.10});
      kit.walk.addBox(x-0.40,z-0.40,x+0.40,z+0.40,LEVEL.platform,beam,'west roof support');
    }
  }
  kit.object(steel.build());
  kit.object(grid.build());
  kit.stats.steelBars = steel.count + grid.count;
}
