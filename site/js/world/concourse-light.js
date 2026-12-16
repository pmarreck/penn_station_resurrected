// Wire glass and the soft pool of daylight below it (E43). These meshes
// are batched in world coordinates. Use the same solar direction as the sky
// and a short local clock for the water, independent of the visitor's view.
import { CONCOURSE as C, m } from './plan.js';

function finish(material, key, uniforms, body) {
  material.customProgramCacheKey = () => key;
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = 'varying vec3 vStation;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\n vStation = position;');
    const declarations = Object.keys(uniforms).map(name =>
      'uniform ' + (uniforms[name].value?.isVector3 ? 'vec3' : 'float') + ' ' + name + ';');
    shader.fragmentShader = ['varying vec3 vStation;', ...declarations, shader.fragmentShader].join('\n')
      .replace('#include <opaque_fragment>', body + '\n#include <opaque_fragment>');
  };
}

export function concourseLight(mats, sun) {
  const daylight = { value: 1 };
  const sky = { daylight, lightDirection: { value: sun }, directSky: { value: 1 } };
  const weather = { rain: { value: 0 }, snow: { value: 0 }, runoff: { value: 0 } };
  mats.roofGlass.userData.light = { ...sky, ...weather };

  finish(mats.roofGlass, 'wired-panes', { ...sky, ...weather }, /* glsl */`
    vec3 ray = normalize(vStation - cameraPosition);
    vec2 cell = floor(vMapUv);
    vec2 uv = fract(vMapUv);
    float tint = fract(52.982 * fract(dot(cell, vec2(0.06711, 0.00584))));
    float height = smoothstep(11.0, 24.0, vStation.y);
    float forwardScatter = pow(max(0., dot(ray, lightDirection)), 6.);
    float sunward = directSky * daylight * forwardScatter;
    // Dirt at the perimeter and small variations in transmission between
    // adjoining sheets. The wire and sash texture supplies the fine scale.
    vec2 edge = min(uv, 1.0 - uv);
    float clean = smoothstep(0., 0.16, min(edge.x, edge.y * 3.));
    float transmittance = (0.51 + 0.53 * tint) * (0.68 + 0.32 * clean);
    outgoingLight *= transmittance * (0.62 + 0.55 * height + 0.3 * sunward);
    outgoingLight *= mix(vec3(0.66,0.82,1.1),vec3(1.,0.99,0.94),sunward);
    // The sash stays opaque. Look through the clearer centers of the
    // wire glass toward the actual sky, with a little flare in the glass.
    float pane = texture2D(emissiveMap, vEmissiveMapUv).r;
    float clear = smoothstep(0.3, 1., directSky) * daylight * pane;
    vec3 delta = ray - lightDirection;
    float angle2 = dot(delta, delta);
    float disc = 1. - smoothstep(0.004, 0.008, sqrt(angle2));
    float flare = exp(-angle2 * 940.) + 0.24 * exp(-angle2 * 58.);
    outgoingLight *= 1. - 0.86 * clear;
    outgoingLight += clear * (vec3(18.,16.,11.) * disc + vec3(1.6,0.94,0.36) * flare);
    diffuseColor.a = mix(diffuseColor.a, 0.49 - 0.21 * clean + 0.14 * tint, clear);
    diffuseColor.a += (1. - diffuseColor.a) * clear * min(1., disc + flare * 0.52);
    if (rain > 0.) {
      float line = uv.x * 15. + sin(uv.y * 7. + tint * 23.) * 0.24;
      float track = fract(floor(line) * 0.3819 + tint);
      float drop = fract(uv.y * 2. + runoff * (0.4 + track) + track);
      float bead = (1. - smoothstep(0., 0.22, abs(fract(line) - 0.5))) * (1. - smoothstep(0., 0.38, drop));
      outgoingLight *= 0.77 + 0.58 * bead;
    }
    if (snow > 0.) {
      float bank = 1. - smoothstep(0.02, 0.35, uv.y + tint * 0.15);
      float slope = abs(inverseTransformDirection(normal, viewMatrix).y);
      float cover = pane * smoothstep(0.04, 0.42, slope);
      vec3 diffuseSnow = vec3(0.81,0.9,1.) * (0.02 + daylight * (0.93 - 0.36 * bank + 0.2 * tint));
      outgoingLight = mix(outgoingLight, diffuseSnow, cover * 0.88);
      diffuseColor.a = mix(diffuseColor.a, 1., cover);
    }
  `);
  // A faint moving reflection on the plate glass. Sight through it is
  // still determined by the geometry of the room on the other side.
  finish(mats.interiorGlass, 'plate-glass', { daylight }, /* glsl */`
    vec3 ray = normalize(vStation - cameraPosition);
    float grazing = 1. - abs(ray.x);
    float reflected = smoothstep(0.03,0.48,ray.y) * (0.22 + grazing * 0.8);
    // Project the reflected sight line onto the opposite glazed wall.
    // Approximate its bars and the arch in each of the three bays.
    if (ray.x < -0.02 && ray.y > 0.) {
      vec3 west = vStation + vec3(-ray.x,ray.yz) * ((${m(C.xw)} - vStation.x) / -ray.x);
      float bay = abs(west.z);
      float u = bay < ${m(C.mainZ[2])} ? bay / ${m(C.mainZ[2])} : (bay - 27.61) / 13.08;
      float top = 8.3 + 15.3 * sqrt(max(0.,1. - u*u));
      float light = smoothstep(10.8,12.8,west.y) * (1. - smoothstep(top - 1.,top + 1.,west.y));
      vec2 grid = abs(fract(west.zy / vec2(1.42,2.44)) - 0.5);
      reflected += light * (1. - smoothstep(39.,41.,bay)) *
        (1. - 0.68 * smoothstep(0.4,0.49,max(grid.x,grid.y)));
    }
    outgoingLight += vec3(0.76,0.88,1.) * reflected * daylight;
  `);
  // Broad diffuse falloff toward the walls and where the steel meets the
  // floor. Locate the four transverse ribs and two post rows from the plan.
  finish(mats.vaultFloor, 'vault-light-floor', sky, /* glsl */`
    vec2 p = vStation.xz;
    float dx = min(abs(p.x - ${m(C.xe)}), abs(p.x - ${m(C.xw)}));
    float dz = min(abs(abs(p.y) - ${m(C.mainZ[2])}), abs(abs(p.y) - ${m(C.mainZ[3])}));
    float foot = length(vec2(dx,dz));
    float edge = min(min(p.x - ${m(C.eastWallFace)}, ${m(C.xw)} - p.x), ${m(C.mainZ[3])} - abs(p.y));
    float openness = smoothstep(-5.,12.,edge);
    float skyShare = 0.49 + 0.87 * openness;
    float softness = 1. - 0.15 * exp(-0.15 * dz * dz) - 0.1 * exp(-0.12 * dx * dx);
    vec2 displacement = p + lightDirection.xz * 12. - vec2(${m((C.xe + C.xw) / 2)}, 0.);
    float sun = exp(-dot(displacement, displacement) * 0.002) * directSky;
    outgoingLight *= (0.47 + 0.53 * smoothstep(0.6, 3.6, foot))
      * mix(0.9, skyShare * softness + 0.48 * sun, daylight);
  `);
}
