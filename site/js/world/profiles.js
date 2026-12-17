// Join sections with shared normals, keeping hard edges between separate
// pieces. Rings run from the front (+z) toward the right (+x), bottom up.
import * as THREE from 'three';

export function surface(rows, closed = true) {
  const width = rows[0].length, indices = [];
  for (let i=0; i<rows.length-1; i++) {
    for (let j=0; j<width-(closed ? 0 : 1); j++) {
      const a=i*width+j, b=i*width+(j+1)%width;
      indices.push(a,b,a+width, b,b+width,a+width);
    }
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(rows.flat(2),3));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

// [height, half width, half depth, forward offset]. Exponents below 1
// produce broad, gently rounded panels with tighter corner radii.
export function shell(profile, sides=16, exponent=1) {
  const bend = x => Math.sign(x)*Math.abs(x)**exponent;
  return surface(profile.map(([y,w,d,z=0])=>Array.from({length:sides},(_,i)=>{
    const a=i*Math.PI*2/sides;
    return [w*bend(Math.sin(a)), y, z+d*bend(Math.cos(a))];
  })));
}
