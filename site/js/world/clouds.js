// Scattering and front-to-back integration adapted from Lovis Odin's
// Cloud Lab, engine/trace.glsl (MIT, see vendor/cloud-lab/LICENSE).
// https://github.com/lovisdotio/cloud-lab
// The visitor stays below the clouds. Use a shallow layer of billows
// instead of constructing a fly-through volume and lighting cache.
import * as THREE from 'three';

const size = 64;

// Periodic scalar noise. A single filtered texture fetch can then look
// up several octaves at once, including at the volume's repeating edges.
function field() {
  const data = new Float32Array(size ** 3);
  let seed = 1910;
  const random = () => {
    seed = (Math.imul(seed,1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (const [n,weight] of [[4,0.52],[8,0.27],[16,0.14],[32,0.07]]) {
    const samples = Float32Array.from({length:n ** 3}, random);
    const axis = Array.from({length:size}, (_, i) => {
      const u = i*n/size, a = Math.floor(u), t = u-a;
      return [a,(a+1)%n,t*t*(3-2*t)];
    });
    const mix = (a,b,t) => a + (b-a)*t;
    let index = 0;
    for (const [z,w,t] of axis) for (const [y,v,s] of axis) {
      const row = (j,k) => n*(j+n*k);
      const a = row(y,z), b = row(v,z), c = row(y,w), d = row(v,w);
      for (const [x,u,r] of axis) {
        const left = mix(samples[a+x],samples[b+x],s), right = mix(samples[a+u],samples[b+u],s);
        const back = mix(samples[c+x],samples[d+x],s), front = mix(samples[c+u],samples[d+u],s);
        data[index++] += weight * mix(mix(left,right,r),mix(back,front,r),t);
      }
    }
  }
  // Round lobes interrupt the smooth noise with overlapping tufts.
  // Wrap the density at each edge so drift is continuous across tiles.
  const lobes = new Float32Array(data.length);
  for (let i=0; i<560; i++) {
    const cx = Math.floor(size*random()), cy = Math.floor(size*random()), cz = Math.floor(size*random());
    const radius = 4+random()*4;
    for (let z=-8; z<=8; z++) for (let y=-8; y<=8; y++) for (let x=-8; x<=8; x++) {
      const r2 = (x*x+y*y+z*z)/(radius*radius);
      if (r2 >= 1) continue;
      const j = (cx+x+size)%size + size*((cy+y+size)%size + size*((cz+z+size)%size));
      lobes[j] = Math.max(lobes[j], 1-r2);
    }
  }
  const pixels = Uint8Array.from(data, (x,i) => Math.round(255*(x*.76 + lobes[i]*.24)));
  const texture = new THREE.Data3DTexture(pixels,size,size,size);
  texture.format = THREE.RedFormat;
  texture.wrapS = texture.wrapT = texture.wrapR = THREE.RepeatWrapping;
  texture.magFilter = texture.minFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

const volume = /* glsl */`
  uniform highp sampler3D billows;
  float forwardPhase(float mu, float g) {
    float d = 1. + g*g - 2.*g*mu;
    return (1.-g*g)/(d*sqrt(d));
  }
  float cloudAt(vec3 p) {
    float h = (p.y - 1.) / .38;
    float shape = smoothstep(0.,.24,h) * (1. - smoothstep(.38,1.,h));
    // Two wind speeds shear the wisps away from the larger formations.
    vec3 wind = vec3(time,0.,-time);
    float form = textureLod(billows, p*.40 + wind, 0.).r;
    float edge = textureLod(billows, p*3.17 + 5.*wind, 0.).r;
    float erosion = (.53-edge) * .24 + abs(edge-.55)*.14;
    float density = form - erosion - .637 + .55*cloudCoverage + .21*(shape-1.);
    return shape * smoothstep(0.,.103,density);
  }
  vec3 bank(vec3 ray, vec3 background, vec3 air, float mu) {
    float phase = .22 + .335*forwardPhase(mu,.64) + .043*forwardPhase(mu,.89)
                      + .13*forwardPhase(mu,-.28);
    float day = smoothstep(-.11,.16,vSunDirection.y);
    float sun = smoothstep(-.05,.15,vSunDirection.y);
    vec3 beam = mix(vec3(1.,.42,.18),vec3(1.,.96,.88),smoothstep(0.,.38,vSunDirection.y));
    beam *= sun * (5.2 - 4.*cloudDensity);
    float ds = .38 / (float(STEPS) * max(ray.y,.085));
    float transmission = 1.;
    vec3 light = vec3(0.);
    for (int i=0; i<STEPS; i++) {
      float h = (float(i)+.5) / float(STEPS);
      vec3 p = ray * ((1.+.38*h) / max(ray.y,.085));
      float k = cloudAt(p);
      if (k > .001) {
        // Sample toward the real sun. Wider scattering orders penetrate
        // deeper into the mass than the direct, highly directional beam.
        float tau = k*.48 + 2.7*cloudAt(p+.071*vSunDirection) + 4.2*cloudAt(p+.18*vSunDirection);
        float scatter = min(phase,6.)*exp(-tau) + (.406+.103*mu)*exp(-.32*tau)
                      + (.221+.02*mu)*exp(-.094*tau) + .068*exp(-.034*tau);
        vec3 diffuse = vec3(.54,.68,.92) * (day*(.38+1.65*h)+.012);
        float mass = transmission * (1.-exp(-k*ds*19.));
        light += mass * (diffuse + beam*scatter);
        transmission -= mass;
        if (transmission < .01) break;
      }
    }
    return mix(background,light+transmission*background,air*smoothstep(.085,.28,ray.y));
  }
`;

export function cloudBanks(sky, reflection, quality) {
  const texture = field();
  for (const dome of [sky,reflection]) {
    const mat = dome.material;
    const src = mat.fragmentShader;
    const start = src.indexOf('// Clouds');
    const end = src.indexOf('gl_FragColor =',start);
    if (start < 0 || end < 0 || !src.includes('void main()')) throw Error('Unexpected Three.js Sky shader');
    mat.uniforms.billows = {value:texture};
    mat.defines.STEPS = dome === reflection || quality === 'low' ? 6 : quality === 'high' ? 18 : 12;
    mat.fragmentShader = src.slice(0,start).replace('void main()', volume+'\nvoid main()')
      + 'if (direction.y > .085) texColor = bank(direction,texColor,Fex,cosTheta);\n'
      + src.slice(end);
    // Let depth testing reject sky fragments behind the masonry first.
    dome.renderOrder = 100;
  }
}
