// Stone groups above the porticos. Profiles preserve the massing in
// 2016814960, with conjectural carving detail (E38). Coordinates on the
// carving study are measured from its upper left, in pixels.
import * as THREE from 'three';
import { shell } from './profiles.js';

export function relief(kit,g,project) {
  const p=g.attributes.position,uv=[];
  for(let i=0;i<p.count;i++) {
    const [x,y]=project(p.getX(i),p.getY(i),p.getZ(i),i);
    uv.push(x/1254,1-y/1254);
  }
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  kit.add('relief',g,{uv:'keep'});
}

export function rosette(kit,F,d,y,u,width) {
  const g=new THREE.BoxGeometry(0.062,width,width);
  F.orient(g);
  const c=F.pm(d,y,u);
  g.translate(c.x,c.y,c.z);
  relief(kit,g,(x,h,z)=>[942+598*((x-c.x)*F.outward.z-(z-c.z)*F.outward.x)/width,
    299-574*(h-y)/width]);
}

// Each row gives image height, center, half width, depth, and projection.
// Project only along the front profile so feather barbs stay on the
// wings and the drapery follows the pleats all the way around the back.
function carver(kit,F,d,y,u,h,bottom,scale) {
  return (rows,n=12,pleat=0)=>{
    const g=shell(rows.map(([t,c,w,r,f])=>[(bottom-t)*h/scale,w*h/scale,r*h/scale,f*h/scale]),n);
    const p=g.attributes.position,atlas=[];
    for(let i=0;i<p.count;i++) {
      const [t,c,w]=rows[Math.floor(i/n)];
      const phase=2*Math.PI*(i%n)/n;
      const outward=p.getZ(i)+pleat*h*Math.cos(9*phase)*Math.cos(phase);
      const point=F.pm(d-outward,p.getY(i)+y,u+(c+w*Math.sin(phase))*h/scale);
      p.setXYZ(i,point.x,point.y,point.z);
      atlas.push([(bottom===1245?944:314)+c+0.96*w*Math.sin(phase),t]);
    }
    g.computeVertexNormals();
    relief(kit,g,(_,h,z,i)=>atlas[i]);
  };
}

export function eagle(kit,F,d,y,u,size) {
  kit.stats.eagles=(kit.stats.eagles??0)+1;
  const s=size,base=y+0.18*s;
  F.boxm(kit,'granite',d-0.32*s,y,u-0.42*s,d+0.32*s,base,u+0.42*s,{collide:false});
  const carve=carver(kit,F,d,base,u,s,1205,595);
  carve([[1157,0,24,31,0],[1008,0,72,92,2],[912,0,97,124,19],
    [821,0,97,137,28],[774,0,84,109,40],[708,0,54,70,60],
    [661,0,49,58,78],[629,0,39,48,82],[613,0,5,6,84]],16);
  carve([[676,0,1,2,167],[655,0,10,26,154],[639,0,12,24,140],[632,0,3,6,125]],8);
  for(const k of [-1,1]) {
    carve([[1200,k*263,24,20,-50],[1076,k*228,62,37,-34],
      [933,k*198,96,53,-16],[785,k*177,110,66,-11],[731,k*200,70,64,0],
      [679,k*188,48,57,8],[643,k*170,14,15,0]],14);
    carve([[1211,k*82,55,61,83],[1179,k*78,55,69,75],
      [1136,k*68,21,23,29],[990,k*63,37,53,17],[906,k*56,15,21,28]],10);
    for(let i=0;i<4;i++) {
      const w=130+42*i;
      carve([[1103+29*i,k*(w+34),4,5,-24],[955,k*w,23,17,24],
        [829,k*(w-12),20,14,51],[780,k*(w-15),4,5,45]],6);
    }
  }
}

export function figure(kit,F,d,y,u,h,side) {
  const carve=carver(kit,F,d,y,u,h,1245,638);
  carve([[1245,0,137,83,12],[1208,0,126,79,8],[1070,0,102,70,11],
    [890,0,84,66,9],[796,0,67,49,8],[735,0,72,58,15],
    [709,0,63,36,10],[690,0,21,22,5],[670,0,28,31,16],
    [643,0,36,37,18],[618,0,26,28,11],[609,0,4,7,8]],32,0.009);
  carve([[1182,side*109,5,12,-39],[1015,side*144,44,32,-55],
    [847,side*142,65,44,-59],[717,side*126,63,39,-52],
    [653,side*123,34,24,-61],[624,side*99,9,12,-73]],16);
  carve([[953,side*109,10,15,28],[876,side*98,17,19,20],[739,side*72,21,22,11],
    [714,side*61,6,5,7]],10);
  // In the station group the inner arm reaches up toward the dial.
  const hand=(f,t)=>F.pm(d-0.052*h,y+t*h,u-side*f*h);
  kit.bar('granite',hand(0.09,0.8),hand(0.19,0.845),0.063*h,0.057*h);
  kit.bar('granite',hand(0.19,0.845),hand(0.315,0.961),0.048*h,0.044*h);
}
