// Wire glass and the soft pool of daylight below it (E43). These meshes
// are batched in world coordinates. Use the same solar direction as the sky
// and a short local clock for the water, independent of the visitor's view.
import { streetLight } from './street-light.js';
import { hallLight } from './hall-light.js';
import { CONCOURSE as C, EXIT_CONCOURSE as E, m, LEVEL } from './plan.js';

function finish(material, key, uniforms, body, helpers = '') {
  material.customProgramCacheKey = () => key;
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = 'varying vec3 vStation;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\n vStation = position;\n#ifdef USE_INSTANCING\n vStation = (instanceMatrix * vec4(position,1.)).xyz;\n#endif\n');
    const declarations = Object.keys(uniforms).map(name =>
      'uniform ' + (uniforms[name].value?.isVector3 ? 'vec3' : 'float') + ' ' + name + ';');
    shader.fragmentShader = ['varying vec3 vStation;', ...declarations, helpers, shader.fragmentShader].join('\n')
      .replace('#include <opaque_fragment>', body + '\n#include <opaque_fragment>');
  };
}

export function concourseLight(mats, sun) {
  const daylight = { value: 1 };
  const sky = { daylight, lightDirection: { value: sun }, directSky: { value: 1 } };
  const weather = { rain: { value: 0 }, snow: { value: 0 }, runoff: { value: 0 } };
  mats.roofGlass.userData.light = { ...sky, ...weather };
  // Broad reflections of the active fixtures. Work in view space so the
  // highlights track the lights and the observer through every threshold.
  const glints = /* glsl */`
    #if NUM_POINT_LIGHTS > 0
      vec3 mirrorRay = reflect(-normalize(vViewPosition),normal);
      for (int i=0; i<NUM_POINT_LIGHTS; i++) {
        if (pointLights[i].color.r>0.) {
          vec3 toLamp = pointLights[i].position+vViewPosition;
          float distance2 = dot(toLamp,toLamp);
          float alignment = max(0.,dot(mirrorRay,normalize(toLamp)));
          float gloss = pow(alignment,110.)+0.08*pow(alignment,12.);
          outgoingLight += pointLights[i].color*gloss*0.36/(36.+distance2);
        }
      }
    #endif
  `;
  hallLight(mats,sky,finish,glints);
  streetLight(mats,{...weather,daylight},finish);
  for(const facade of [mats.cityBrick,mats.cityStone]) {
    finish(facade,'office-windows',{daylight},`
      vec2 bay=floor(vMapUv*vec2(2.,1.));
      float occupied=step(0.49,fract(dot(bay,vec2(0.3271,0.6173))+floor(bay.x*0.25)*0.31));
      vec2 pane=abs(fract(vMapUv*vec2(2.,1.))-vec2(0.5,0.465));
      float glass=(1.-smoothstep(0.12,0.17,pane.x))*(1.-smoothstep(0.2,0.25,pane.y));
      glass*=1.-step(0.75,abs(normal.y));
      outgoingLight += vec3(1.,0.76,0.49)*glass*(1.-daylight)*(0.06+0.78*occupied);
    `);
  }
  finish(mats.windowGlass,'gallery-night',{daylight},`
    outgoingLight+=vec3(0.62,0.48,0.31)*(1.-daylight)*smoothstep(16.,30.,cameraPosition.y);
  `);
  // Pavement lights cast a broad wash, cut off beneath the solid bridge.
  const transmitted = /* glsl */`
    float hall = smoothstep(${m(C.eastWallFace-5)},${m(C.eastWallFace+30)},vStation.x)
      * (1.-smoothstep(${m(C.westWall-20)},${m(C.westWall+4)},vStation.x))
      * (1.-smoothstep(${m(124)},${m(161)},abs(vStation.z)));
    float bridge = smoothstep(${m(E.x0-7)},${m(E.x0+7)},vStation.x)
      * (1.-smoothstep(${m(E.x1-7)},${m(E.x1+7)},vStation.x));
    float bands = 0.90 - 0.10*cos(6.2831853*vStation.z/${m(8)});
    vec3 spill = vec3(0.42,0.46,0.51)*daylight*hall*bands*(0.7+0.3*directSky);
  `;
  finish(mats.platform,'platform-light',sky,transmitted+`
    outgoingLight = outgoingLight*0.70 + spill*(0.58-0.52*bridge);
  `+glints);
  finish(mats.concrete,'bridge-light',sky,transmitted+`
    float above = smoothstep(${LEVEL.exitConcourse-0.45},${LEVEL.exitConcourse},vStation.y);
    outgoingLight += spill * mix(0.44-0.4*bridge,0.79,above);
  `);
  finish(mats.iron,'iron-bounce',sky,transmitted+`
    float height = smoothstep(${LEVEL.exitConcourse-0.9},${LEVEL.exitConcourse},vStation.y)
      *(1.-smoothstep(${LEVEL.concourse-0.8},${LEVEL.concourse},vStation.y));
    float grazing=1.-abs(dot(normal,normalize(vViewPosition)));
    vec3 n=inverseTransformDirection(normal,viewMatrix);
    outgoingLight *= .62+.38*smoothstep(-.6,.8,n.y);
    outgoingLight += spill*0.10*height+daylight*vec3(.053,.071,.092)*pow(grazing,3.)*max(0.,n.y+.25);
  `);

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
    float lantern = (1.-daylight)*smoothstep(17.,32.,cameraPosition.y);
    outgoingLight += vec3(1.24,0.98,0.68)*pane*lantern*(0.75+0.35*tint);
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
      vec3 west = vStation + vec3(-ray.x,ray.yz) * ((${m(C.lowerRoofX[1])} - vStation.x) / -ray.x);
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
    float edge = min(min(p.x - ${m(C.eastWallFace)}, ${m(C.lowerRoofX[1])} - p.x), ${m(C.mainZ[3])} - abs(p.y));
    float openness = smoothstep(-5.,12.,edge);
    float skyShare = 0.49 + 0.87 * openness;
    float softness = 1. - 0.15 * exp(-0.15 * dz * dz) - 0.1 * exp(-0.12 * dx * dx);
    vec2 displacement = p + lightDirection.xz * 12. - vec2(${m((C.xe + C.xw) / 2)}, 0.);
    float sun = exp(-dot(displacement, displacement) * 0.002) * directSky;
    outgoingLight *= (0.42 + 0.58 * smoothstep(0.55, 3.6, foot))
      * mix(0.64,0.48*skyShare*softness+0.25*sun,daylight);
    // Project the barrel valleys, ribs and sash through diffusing wire glass.
    // Use the mean roof height, then feather at the boundaries of glazing.
    vec2 center = vec2(${m((C.xe+C.xw)/2)},0.);
    vec2 roof = p + lightDirection.xz * ((${LEVEL.concourse+m((C.springing+C.crown)/2)}-vStation.y)/max(0.12,lightDirection.y));
    float width = ${m((C.xw-C.xe)/2)};
    float span = abs(roof.x-center.x);
    float crossBay = ${m(C.mainZ[3])} - abs(roof.y);
    float end = ${m(C.lowerRoofX[1])}-roof.x;
    float glazed = min(min(crossBay,roof.x-${m(C.eastWallFace)}),end);
    float direct = daylight*smoothstep(0.2,0.95,directSky)*smoothstep(0.08,0.28,lightDirection.y);
    float valley = min(abs(abs(roof.y)-${m(C.mainZ[2])}),crossBay);
    float truss = min(abs(span-width),valley);
    vec2 bars = abs(fract((roof-center)/vec2(2.98,2.91)+0.5)-0.5);
    float wire = 0.62+0.38*smoothstep(0.,0.18,min(bars.x,bars.y));
    float pool = direct*smoothstep(-2.5,2.,glazed)*wire*(0.22+0.78*smoothstep(0.1,1.55,truss));
    outgoingLight += vec3(1.76,1.39,0.88)*diffuseColor.rgb*pool;
    // A low, cool reflection of the high end lights in the polished lenses.
    vec3 eyeRay = normalize(vStation-cameraPosition);
    vec3 reflected = reflect(eyeRay,normalize(mix(vec3(0.,1.,0.),inverseTransformDirection(normal,viewMatrix),0.12)));
    float d = (${m(C.mainZ[3])}-sign(eyeRay.z)*p.y)/max(abs(eyeRay.z),0.01);
    vec3 arch = vStation+d*reflected;
    float arc = length(vec2(arch.x-center.x,max(0.,arch.y-${LEVEL.concourse+m(C.springing)})));
    float window = (1.-smoothstep(width-3.,width+2.,arc))*smoothstep(1.,10.,arch.y);
    float glass = 1.-smoothstep(0.13,0.39,diffuseColor.r);
    outgoingLight += vec3(0.45,0.66,0.89)*window*(0.3+0.74*glass)*daylight;
    ${glints}
  `);
}
