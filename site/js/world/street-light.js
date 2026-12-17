// Local wear and contact along the two avenue gutters and the cross
// streets. The paving and shop trades are interpretations (E19, E58).
import { BUILDING as B, m } from './plan.js';
import { CURB, FAR_CURB, CROSS_STREETS } from './city.js';

export function streetLight(mats,weather,finish) {
  const noise=/* glsl */`
    float patchHash(vec2 q) {
      vec3 p=fract(vec3(q.xyx)*vec3(.1031,.1030,.0973));
      p+=dot(p,p.yzx+33.33);
      return fract((p.x+p.y)*p.z);
    }
    float patina(vec2 st) {
      vec2 q=floor(st),f=fract(st); f=f*f*(3.-2.*f);
      return mix(mix(patchHash(q),patchHash(q+vec2(1.,0.)),f.x),
        mix(patchHash(q+vec2(0.,1.)),patchHash(q+1.),f.x),f.y);
    }
  `;
  const pavement=/* glsl */`
    vec2 pt=vStation.xz;
    float dx=min(abs(pt.x - ${m((CURB+FAR_CURB)/2)}),abs(pt.x-${m(B.x1-(CURB+FAR_CURB)/2)}));
    float crossDistance=abs(abs(pt.y)-${m(CROSS_STREETS[2].z0+30)});
    if(pt.x<${m(FAR_CURB)})crossDistance=min(crossDistance,abs(pt.y));
    float curbDistance=dx<${m(30)} ? ${m(30)}-dx : abs(crossDistance-${m(15)});
    float spots=patina(pt*.42)*.5+patina(pt*2.8)*.28+patina(pt*14.)*.22;
    float wet=rain*smoothstep(.31,.61,spots);
    vec3 view=normalize(vStation-cameraPosition);
    float grazing=pow(1.-abs(view.y),4.);
    float openSky=smoothstep(.05,.62,-view.y+spots*.2);
  `;
  const gloss=/* glsl */`
    outgoingLight+=vec3(.64,.81,1.)*daylight*openSky*grazing*(.024+wet*1.2);
    outgoingLight*=mix(1., .81+.38*spots-.25*wet,1.-snow);
  `;
  finish(mats.asphalt,'sheet-asphalt',weather,pavement+/* glsl */`
    float cut=abs(dx-4.75-.08*patina(pt*.12));
    float channel=1.-smoothstep(.04,.65,abs(cut-.77));
    float gutter=1.-smoothstep(.05,.82,curbDistance+spots*.19);
    float dark=1.-.21*channel-.53*gutter;
    vec2 drain=vec2(curbDistance-.39,mod(pt.y+3.,13.42)-6.71);
    if(abs(drain.x)<.21 && abs(drain.y)<.36 && dx<9.15 && crossDistance>5.) {
      dark=.17+.38*smoothstep(.19,.29,abs(fract(drain.y*14.)-.5));
    }
    float cover=length(vec2(dx-3.15,mod(pt.y+11.,23.7)-11.85));
    if(cover<.44 && dx<9.15) {
      vec2 ribs=abs(fract(vec2(pt.x+pt.y,pt.x-pt.y)*13.)-.5);
      dark=cover>.37 ? .36+.23*cos(cover*223.) : .37+.25*step(.26,max(ribs.x,ribs.y));
    }
    outgoingLight*=mix(dark,1.,snow);
  `+gloss,noise);
  finish(mats.sidewalk,'bluestone',weather,pavement+/* glsl */`
    float seam=min(abs(dx-${m(30)}),abs(dx-${m(50)}));
    if(dx>9.12 && dx<15.5 && crossDistance>5.) {
      outgoingLight*=.55+.45*smoothstep(0.,.68,seam);
    }
    vec2 slab=floor(pt/1.5);
    outgoingLight*=.88+.24*patchHash(slab);
  `+gloss,noise);
  for(const mat of [mats.granite,mats.graniteColumn,mats.graniteShade]) {
    finish(mat,'milford-stone',weather,/* glsl */`
      vec3 n=inverseTransformDirection(nonPerturbedNormal,viewMatrix);
      vec2 uv=vec2(vStation.x+vStation.z,vStation.y);
      float streak=patina(uv*vec2(3.7,.24));
      float grain=patina(uv*vec2(.8,1.1))*.46+patina(uv*vec2(5.,4.))*.18+streak*.36;
      float damp=1.-smoothstep(.38,2.+streak,vStation.y);
      float soot=(1.-smoothstep(.6,1.,abs(n.y)))*(.052+.14*damp);
      float block=patchHash(floor(uv/vec2(1.52,.76)));
      outgoingLight*=mix(vec3(.83,.78,.72),vec3(1.24,1.18,1.12),grain+.21*block)
        *(1.-soot*(1.52-streak));
    `,noise);
  }
}
