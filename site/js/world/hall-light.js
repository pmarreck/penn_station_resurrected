// Daylight in the general waiting room (E58). Trace up to the first wall,
// then test against the same five-light lunettes built by windowBars.
// Calculations below are in meters relative to the center of the floor.
import { WAITING_ROOM as W, LEVEL, ARCADE as A, m } from './plan.js';

const hall = /* glsl */`
  const vec3 originHall = vec3(${m(W.centerX)},${LEVEL.waitingRoom},0.);
  const vec2 hallSize = vec2(${m(W.halfWidth)},${m(W.halfLength)});
  const float springHall = ${m(W.crown-W.halfWidth)};
  const float radiusHall = ${m(W.windowRadius)};
  const float sideBay = ${m((W.columnZ[2]+W.columnZ[3])/2)};
  vec2 windowPoint(vec3 p, vec3 ray) {
    vec2 t = (hallSize - sign(ray.xz)*p.xz) / max(abs(ray.xz),vec2(0.0001));
    vec3 hit = p + ray * min(t.x,t.y);
    float u = abs(hit.x);
    if (t.x<t.y) u = min(abs(hit.z),abs(abs(hit.z)-sideBay));
    return vec2(u, hit.y-springHall);
  }
  float opening(vec2 v, float blur) {
    return smoothstep(-blur,blur,min(v.y,radiusHall-length(v)));
  }
  float sash(vec2 v) {
    vec2 grid = abs(fract(v/radiusHall * vec2(10.,8.)+0.5)-0.5);
    float pier = abs(fract(v.x/radiusHall * 2.5)-0.5);
    return (0.28+0.72*smoothstep(0.01,0.1,pier)) *
      (0.78+0.22*smoothstep(0.,0.24,min(grid.x,grid.y)));
  }
`;

export function hallLight(mats,sky,finish,glints) {
  const reflected = /* glsl */`
    vec3 ray = normalize(vStation-cameraPosition);
    vec3 up = inverseTransformDirection(normal,viewMatrix);
    // Break up the reflection at worn joints, without turning stone into a mirror.
    vec3 reflected = reflect(ray,normalize(mix(vec3(0.,1.,0.),up,0.18)));
    float sheen = pow(1.-abs(ray.y),3.);
  `;
  const stone = /* glsl */`
    vec3 p = vStation - originHall;
    vec2 margin = hallSize - abs(p.xz);
    float direct = smoothstep(0.2,1.,directSky) * smoothstep(0.025,0.2,lightDirection.y);
    if (min(margin.x,margin.y)>-0.15 && p.y>=-0.1) {
      vec2 aperture = windowPoint(p,lightDirection);
      float beam = opening(aperture,0.32)*sash(aperture)*direct;
      float high = smoothstep(1.,springHall,p.y);
      float center = smoothstep(0.,13.,margin.x);
      float fromWindow = smoothstep(-10.,1.,radiusHall-length(vec2(min(abs(p.z),abs(abs(p.z)-sideBay)),p.y-springHall)));
      vec3 worldNormal = inverseTransformDirection(normal,viewMatrix);
      float falloff = 0.35+0.35*center+0.38*high+0.46*fromWindow;
      float key = max(0.,dot(worldNormal,lightDirection));
      outgoingLight *= mix(vec3(0.72),vec3(0.91,0.94,1.06)*falloff,daylight);
      outgoingLight += diffuseColor.rgb*vec3(1.65,1.24,0.77)*key*beam;
      // Soft shafts through the upper air. The window coordinates vary
      // linearly along the sight line on a given side of the room.
      if (direct>0. && lightDirection.y<0.99) {
        vec3 span = cameraPosition-vStation;
        float d = length(span);
        vec3 stride = span / 8.;
        float mist = 0.;
        for (int i=0; i<8; ++i) {
          vec3 q = p + stride*(float(i)+0.5);
          vec2 edge = hallSize-abs(q.xz);
          mist += opening(windowPoint(q,lightDirection),1.5+0.05*d)*smoothstep(-0.5,2.,min(edge.x,edge.y));
        }
        outgoingLight += vec3(1.,0.83,0.55)*mist*min(d,70.)*0.00084*direct;
      }
    }
  `;
  const floor = /* glsl */`
    ${reflected}
    if (min(margin.x,margin.y)>-0.15 && p.y>=-0.1 && up.y>0.75) {
      vec2 mirror = windowPoint(p,reflected);
      float light = opening(mirror,3.2) * (0.61+0.39*sash(mirror));
      // The arched entrances at either end are a second, lower source.
      float end = (hallSize.y-sign(ray.z)*p.z)/max(abs(ray.z),0.001);
      vec3 door = p + end*reflected;
      float portal = (1.-smoothstep(1.,5.,abs(door.x))) * smoothstep(4.,8.,door.y)*(1.-smoothstep(11.,16.,door.y));
      outgoingLight += daylight*vec3(0.64,0.79,1.)*(light*(0.19+sheen)+0.33*sheen*portal);
      float post = min(abs(abs(p.z)-${m(W.columnZ[2])}),abs(abs(p.z)-${m(W.columnZ[3])}));
      float base = length(vec2(margin.x-${m(W.columnInset-2.1)},post));
      outgoingLight *= 0.46+0.54*smoothstep(1.2,4.3,base);
    }
    if (vStation.x > ${m(A.x0)} && vStation.x < ${m(A.x1)} && abs(p.z)<${m(A.halfWidth)}) {
      float edge = ${m(A.halfWidth)} - abs(p.z);
      float section = ${m(A.bay)};
      float u = vStation.x-${m(A.x0)};
      float along = abs(fract(u/section)-0.5);
      float spill = (1.-smoothstep(0.2,0.58,along)) * exp(-edge*0.65);
      outgoingLight *= 0.4+0.25*smoothstep(0.,4.,edge);
      outgoingLight += vec3(0.44,0.22,0.075)*spill;
      float side = (${m(A.halfWidth)}-p.z*sign(ray.z))/max(0.001,abs(ray.z));
      float bay = abs(fract((u+reflected.x*side)/section)-0.5);
      float h = side*reflected.y;
      float shop = (1.-smoothstep(0.3,0.48,bay))*smoothstep(0.,1.2,h)*(1.-smoothstep(4.,9.,h));
      outgoingLight += vec3(0.36,0.2,0.095)*shop*sheen;
      float entry = smoothstep(35.,65.,vStation.x)*(1.-smoothstep(1.,4.,abs(p.z)));
      outgoingLight += vec3(0.29,0.36,0.44)*entry*sheen*daylight;
    }
  `;
  finish(mats.stoneFloor,'polished-stone',sky,stone+floor+glints,hall);
  for(const mat of [mats.travertine,mats.travertineDark,mats.travertineFluted,mats.travertineColumn,mats.coffers]) {
    finish(mat,'hall-bounce',sky,stone,hall);
  }
}
