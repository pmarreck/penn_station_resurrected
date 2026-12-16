// A small set of sculpting tools for the Cassatt bronze. Control points are
// in the plane of the 750 x 1548 museum portrait, with depth toward the
// viewer. No image is loaded. A single indexed mesh keeps the fine details
// in the same draw as the figure.
import * as THREE from 'three';

function point([x,y,z]) {
  return new THREE.Vector3(x - 382, 1462 - y, z);
}

export class Bronze {
  constructor(low) {
    this.low = low;
    this.positions = [];
    this.shades = [];
    this.indices = [];
  }

  vertex(p, shade) {
    this.positions.push(p.x, p.y, p.z);
    this.shades.push(shade, shade, shade);
  }

  // Join consecutive horizontal contours, preserving hard creases between
  // separate pieces. The first and last columns meet on a closed contour.
  stitch(start, width, rows, closed) {
    for (let j = 0; j < rows - 1; j++) {
      for (let i = 0; i < (closed ? width : width - 1); i++) {
        const a = start + j * width + i;
        const b = start + j * width + (i + 1) % width;
        this.indices.push(a,a+width,b, b,a+width,b+width);
      }
    }
  }

  // Elliptical sections [height from top, center, radius, depth radius,
  // depth center]. Flutes model the folds in the coat and trouser legs.
  form(rows, shade = 1, sides = 16, flute = 0) {
    const start = this.positions.length / 3;
    const n = this.low ? Math.max(8, Math.floor(sides * 0.6)) : sides;
    for (const [y,x,w,d,z] of rows) {
      for (let i = 0; i < n; i++) {
        const a = 2 * Math.PI * i / n;
        const fold = flute * Math.sin(7 * a + y / 90);
        this.vertex(point([x + (w + fold) * Math.sin(a),y,z + (d + fold) * Math.cos(a)]),shade);
      }
    }
    this.stitch(start,n,rows.length,true);
    for (let i = 2; i < n; i++) {
      const end = start + n * (rows.length - 1);
      this.indices.push(start,start+i-1,start+i, end,end+i,end+i-1);
    }
  }

  panel(rows, shade = 1) {
    const start = this.positions.length / 3;
    for (const row of rows) for (const p of row) this.vertex(point(p),shade);
    this.stitch(start,rows[0].length,rows.length,false);
  }

  oval(center, radii, shade = 1, tilt = 0) {
    const g = new THREE.SphereGeometry(1,this.low ? 8 : 14,this.low ? 6 : 10);
    g.scale(...radii).rotateZ(tilt);
    this.append(g.translate(...point(center).toArray()),shade);
  }

  ridge(points, radius, shade = 1) {
    const curve = new THREE.CatmullRomCurve3(points.map(point));
    this.append(new THREE.TubeGeometry(curve, (points.length - 1) * (this.low ? 2 : 4), radius, this.low ? 5 : 8),shade);
  }

  append(g, shade) {
    const start = this.positions.length / 3;
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) this.vertex(new THREE.Vector3().fromBufferAttribute(p,i),shade);
    for (const index of g.index.array) this.indices.push(start + index);
  }

  finish(height) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(this.positions,3));
    g.setAttribute('color',new THREE.Float32BufferAttribute(this.shades,3));
    g.setIndex(this.indices);
    g.computeVertexNormals();
    g.computeBoundingBox();
    const scale = height / g.boundingBox.max.y;
    g.scale(scale,scale,scale);
    const material = new THREE.MeshStandardMaterial({
      color: 0x735838, roughness: 0.43, metalness: 0.52,
      vertexColors: true, side: THREE.DoubleSide,
    });
    // Approximate broad reflections from the high windows without a second
    // scene capture. Orient the highlights in station space as you pass.
    material.onBeforeCompile = shader => {
      shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
        vec3 r = inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
        float high = max(dot(r,normalize(vec3(0.6,0.9,0.45))),0.0);
        float side = max(dot(r,normalize(vec3(-0.85,0.35,0.4))),0.0);
        outgoingLight += vColor.rgb * vec3(1.0,0.83,0.55)
          * (0.09*pow(high,5.) + 0.48*pow(high,48.) + 0.09*pow(side,12.));
        #include <opaque_fragment>`);
    };
    const mesh = new THREE.Mesh(g,material);
    mesh.name = 'Alexander Johnston Cassatt';
    return mesh;
  }
}
