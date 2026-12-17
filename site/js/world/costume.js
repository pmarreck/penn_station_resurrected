// Coordinates on the nine portrait cells and four tailoring studies.
// The same joint indices and rest pose serve every cut and resolution.
import { travelerGeometry } from './traveler-mesh.js';
const {abs,sin,cos,sqrt,exp,PI}=Math;
const clamp=(x,min,max)=>Math.min(max,Math.max(min,x));
const atlas=(x,y)=>[x,y+1254];
const cream=0xefe8d4,ink=0x252229;

export function outfit(a) {
  if(a.child) return a.playmate%2 ? 'girl':'boy';
  if(a.spot?.facing!==undefined) return 'clerk';
  if(a.i%9===4) return 'porter';
  if(a.woman) return Math.floor(a.i/3)%2?'lace':'velvet';
  return a.i%2?'tweed':'frock';
}

export const cuts=['girl','boy','clerk','porter','lace','velvet','tweed','frock'];

export function tailored(cut,detail) {
  const girl=cut==='girl', boy=cut==='boy', child=girl||boy;
  const skirt=girl||cut==='lace'||cut==='velvet';
  const service=cut==='porter'||cut==='clerk';
  const plate={girl:1,boy:3,clerk:2,porter:2,lace:1,velvet:0,tweed:3,frock:2}[cut];
  const center=[158,472,786,1103][plate];
  const cloth=(x,y)=>atlas(center+x,y);
  const wool=(j,t)=>[1318+plate*310+288*j,1306+clamp(t,0,1)*614];

  function head({skull,surface,vertex,rings}) {
    const k=child?0.30:0.26;
    const height=y=>1630+(445-y)*k;
    surface(skull,72,([y,r,nose,cheek,temple],u,v,a)=>{
      const rear=y<218?1180+470*clamp((y-18)/200,0,1):
        1664-0.00086*(y-330)**2-1.5*Math.max(y-674,0);
      const w=abs(u);
      const bridge=exp(-((w/0.185)**2));
      const orbit=38*exp(-(((w-0.48)/0.23)**2+((y-440)/34)**2));
      const p=v<0?temple-(rear-temple)*v:
        cheek+(temple-cheek)*(1-sqrt(1-w**2.6))+(nose-cheek)*bridge+orbit;
      const side=clamp((abs(a)-.73)/.55,0,1);
      const tx=400+Math.sign(u)*((1-side)*w*r*.515+side*(210+(abs(a)-PI/2)*117));
      const ty=clamp(184+(y-445)*.481,14,399);
      const fullness=clamp((401-y)/139,0,1)*clamp((y-18)/120,0,1);
      vertex(k*r*u*(1+.16*fullness),height(y),k*(1230-p),[tx,ty],2,1.3-.25*side);
    });
    surface([[1485,59],[1520,56],[1572,47]],16,([y,r],u,v)=>
      vertex(u*r,y,r*v-9,[400+Math.sign(u)*(211+34*u),360+(1520-y)*.36],1,0.68));
    for(const s of [-1,1]) {
      surface([[631,6],[604,16],[523,23],[451,16],[431,3]],14,([y,r],u,v)=>
        vertex(s*(k*257+5)+u*r*0.57,height(y),r*v-21,[400+s*(253-19*v),175+(y-431)*.48],2));
    }
    rings([[1674,72,91],[1688,96,119],[1693,94,116]],26,2,ink);
    if(skirt) {
      // Swept up hair, shallow crown, rolled brim and satin band.
      rings([[1544,12,18,0,-86],[1573,60,49,0,-96],[1633,79,60,0,-92],
        [1706,71,53,0,-73],[1726,9,10,0,-64]],24,2,plate?0x3d291d:0x602f1d);
      const straw=plate?0xc5a374:0x343438;
      rings([[1682,80,103],[1683,177,195],[1689,200,214],[1697,200,214],
        [1691,112,137],[1710,110,135],[1760,106,132],[1776,93,113],[1778,1,1]],48,2,straw);
      rings([[1699,114,139],[1738,112,137]],48,2,plate?0x56212c:0x1f2927);
      for(const s of [-1,1]) rings([[1691,14,20,115,s*31],[1713,29,46,122,s*34],
        [1747,15,29,115,s*38]],14,2,plate?0x78373d:0x425552);
      rings([[1706,3,5,135],[1719,16,16,135],[1732,4,4,135]],12,2,0xb89353);
    } else if(service||boy) {
      rings([[1676,75,48,0,89],[1687,89,74,0,83],[1693,80,56,0,82]],28,2,ink);
      rings([[1684,93,112],[1712,99,118],[1747,121,134],[1763,116,131],
        [1766,2,2]],32,2,boy?0x766046:cut==='porter'?0x982924:0x232433);
      if(service) {
        rings([[1702,100,119],[1708,103,121]],32,2,0xc8a15c);
        rings([[1718,10,5,0,125],[1732,24,9,0,129],[1745,12,4,0,132]],12,2,0xe2bf70);
      }
    } else {
      const pale=plate===3;
      rings([[1681,76,106],[1682,138,156],[1690,142,159],[1694,93,120],
        [1740,91,115],[pale?1773:1763,85,106],[pale?1775:1795,45,57],
        [pale?1776:1800,1,1]],40,2,pale?0xb7925f:ink);
      rings([[1696,95,122],[1723,94,120]],40,2,pale?0x492328:0x151215);
    }
  }

  function body({chest,surface,vertex}) {
    const wrap=skirt?[
      [920,170,128,462,99],[986,154,110,391,82],[1061,129,94,320,58],
      [1102,122,95,287,56],[1176,141,119,246,73],[1256,160,143,193,82],
      [1310,168,141,156,87],[1375,179,97,111,91],[1407,176,80,102,93],
      [1418,154,78,97,81],[1443,99,68,84,67],[1465,62,60,73,36],
      [1518,58,57,43,29],[1520,54,53,40,26]]:chest;
    for(const panel of [1,-1]) surface(wrap,22,([y,r,d,t,w],u,v,a,j)=>{
      const iy=skirt?t:43+t*0.69;
      const ix=skirt?w:Math.min(102,w*0.58);
      const front=cloth(ix*u,iy);
      const back=wool(j,(1518-y)/610);
      const z=v>0?d*sqrt(1-abs(u)**2.8)+7*exp(-(((abs(u)-0.4)/0.14)**2)):d*v;
      vertex(r*u,y,z,panel===1?front:back,[0,1,clamp((y-950)/280,0,1)],1.29-0.23*abs(u));
    },false,false,panel);
    if(skirt) {
      const hem=girl?454:102;
      const rows=[[hem,290,girl?514:394,1151,137],[hem+23,290,girl?497:389,1128,137],
        [hem+103,277,girl?442:374,1035,133],[627,221,girl?374:256,731,113],
        [803,201,193,563,102],[923,181,142,453,97],[959,141,100,423,90]];
      surface(rows,56,([y,r,d,t,w],u,v,a)=>{
        const fold=cos(14*a), ripple=1+0.037*fold;
        vertex(r*u*ripple,y+fold*3,d*v*ripple,cloth(w*u,t),0,1.13+0.25*fold);
      });
    } else {
      const end=plate===2?613:752;
      surface([[end,203,170,0.51],[end+24,201,170,0.49],[890,189,143,0.35],
        [953,169,122,0.27],[1022,156,110,0.22]],36,([y,r,d,gap],u,v,a,j)=>{
          const b=gap+(2*PI-2*gap)*j, x=sin(b);
          vertex(r*x,y,d*cos(b),wool(j,(1518-y)/905),
            [0,x<0?3:6,clamp((966-y)/300,0,1)*abs(x)],1.12);
        });
    }
  }

  function leg({surface,vertex,hip,s,leg}) {
    if(skirt) leg=[[94,41,46,1410],[190,42,48,1320],[289,48,53,1150],[girl?520:382,45,46,1050]];
    surface(leg,20,([y,r,d,t],u,v)=>{
      const sock=skirt||(boy&&y<456);
      const width=sock?0.73:boy?1.23:1;
      const tex=sock?[1280,1800]:cloth(s*51+u*26,plate===2?954+(t-546)*0.2:428+(t-546)*0.81);
      vertex(s*(95-11*clamp((y-690)/250,0,1))+u*r*width,y,d*v*width,tex,
        // Keep the boot and ankle on the shin. Blend the covered end
        // into the same pelvis frame as the skirt before the knee rises.
        girl?[hip+1,0,clamp((y-159)/335,0,1)]:
          y>660?[hip,0,clamp((y-790)/177,0,1)]:[hip,hip+1,clamp((565-y)/141,0,1)],
        1.1,sock?(girl||boy?cream:ink):0xffffff);
    });
  }
  function arm({surface,vertex,arm,s}) {
    const sleeve=[[880,37,255,489,130],[912,41,252,471,130],[1030,44,233,389,131],
      [1106,47,219,325,128],[1145,48,215,300,124],[1246,52,204,221,119],
      [1348,skirt?68:55,189,147,115],[1398,51,183,114,111],[1414,17,170,109,107]];
    surface(sleeve,20,([y,r,x],u,v,a,j)=>{
      const reach=skirt?x-8:x;
      const wrinkle=1+.043*cos(3*a+y*.065);
      vertex(s*reach+r*u*wrinkle,y,r*v*1.16*wrinkle,wool(j,(1414-y)/540),
        y>1290?[arm,1,0.52*clamp((y-1340)/75,0,1)]:[arm,arm+1,clamp((1180-y)/130,0,1)],
        1.2-0.34*Math.max(0,-s*u));
    });
  }
  const boot=(u,t)=>cloth((skirt?34:53)+u*17,1175+0.47*(t-1418));
  return travelerGeometry({detail,head,body,leg,arm,boot});
}
