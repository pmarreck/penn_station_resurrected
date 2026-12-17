// Small modeled objects share a material and one draw call. Bake a little
// overhead fill into each vertex so unlit corners still show their colors.
import * as THREE from 'three';

const up = new THREE.Vector3(0, 1, 0);
const cube = new THREE.BoxGeometry(1, 1, 1);
const ball = new THREE.SphereGeometry(1, 8, 6);
const column = new THREE.CylinderGeometry(1, 1, 1, 8);
const point = (a) => new THREE.Vector3(...a);

export class Painted {
  constructor() {
    this.pos = [];
    this.nor = [];
    this.rgb = [];
    this.origin = new THREE.Matrix4();
  }

  put(color, geometry, center, scale, rotation = new THREE.Quaternion()) {
    const matrix = new THREE.Matrix4().compose(point(center), rotation, point(scale));
    matrix.premultiply(this.origin);
    const normal = new THREE.Matrix3().getNormalMatrix(matrix);
    const { position: p, normal: n } = geometry.attributes;
    const v = new THREE.Vector3(), c = new THREE.Color(color);
    for (let i = 0; i < (geometry.index?.count ?? p.count); i++) {
      const j = geometry.index ? geometry.index.getX(i) : i;
      v.fromBufferAttribute(p, j).applyMatrix4(matrix);
      this.pos.push(v.x, v.y, v.z);
      v.fromBufferAttribute(n, j).applyNormalMatrix(normal);
      this.nor.push(v.x, v.y, v.z);
      const shade = 0.86 + 0.26 * v.y + 0.09 * v.x;
      this.rgb.push(c.r * shade, c.g * shade, c.b * shade);
    }
  }

  box(color, center, size) { this.put(color, cube, center, size); }
  oval(color, center, radii) { this.put(color, ball, center, radii); }
  round(color, center, radius, height) { this.put(color, column, center, [radius, height, radius]); }

  limb(color, from, to, radius) {
    const d = point(to).sub(point(from));
    const mid = point(from).lerp(point(to), 0.5);
    this.put(color, column, mid.toArray(), [radius, d.length(), radius],
      new THREE.Quaternion().setFromUnitVectors(up, d.normalize()));
  }

  mesh(name, fill = 0.18) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.rgb, 3));
    const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.73 });
    if(this.costumeMap) {
      const uv=new Float32Array(this.pos.length/3*2);
      for(let i=0;i<uv.length;i+=2) {
        uv[i]=this.tex[i]??0.9;
        uv[i+1]=this.tex[i+1]??0.3;
      }
      g.setAttribute('uv',new THREE.BufferAttribute(uv,2));
      material.map=this.costumeMap;
    }
    material.customProgramCacheKey = () => 'painted-' + fill;
    material.onBeforeCompile = shader => {
      shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>',
        '#include <color_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * ' + fill.toFixed(3) + ';');
    };
    const mesh = new THREE.Mesh(g, material);
    mesh.name = name;
    mesh.receiveShadow = true;
    return mesh;
  }
}
