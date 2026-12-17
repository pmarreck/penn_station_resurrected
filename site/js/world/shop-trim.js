import * as THREE from 'three';
import { Painted } from './painted.js';
import { poseFigure } from './posed.js';
import { LEVEL } from './plan.js';

// The two sides of each bay share a sheet of goods labels, embossed
// leather, advertisements and a bookcase. All lettering is interpretive.
const art={
  books:['NEW EDITIONS','The Century','SCRIBNER’S','The Atlantic','HARPER’S','Railway Guide','TRAVEL'],
  cases:['FINE LEATHER','Steamship Trunks','VALISES','For the Voyage','COWHIDE','Suit Cases','PATENT LOCKS'],
  jars:['BON BONS','Peppermint','VIOLETS','Butterscotch','CARAMELS','Chocolate','PASTILLES'],
  hats:['FINE FELTS','London','DERBIES','Silk & Straw','PARIS','New Styles','BEAVERS'],
  bottles:['MINERAL WATERS','Sarsaparilla','TONIC','Ginger Ale','BIRCH BEER','Lemon','SODA']
};
const brass=0xd7a95e, mahogany=0x47241b;
function labels() {
  const sheet=document.createElement('canvas');
  sheet.width=2048;sheet.height=2048;
  const g=sheet.getContext('2d');
  g.fillStyle='white';g.fillRect(0,0,2048,2048);
  g.textAlign='center';
  Object.values(art).forEach((row,i)=>row.forEach((title,j)=>{
    g.save();g.translate(j*288,i*168);
    g.fillStyle=['#213934','#762f23','#27344a','#e7d8ae','#633a27','#f4e2bb','#432236'][j];
    g.fillRect(0,0,288,168);
    g.fillStyle=g.strokeStyle=j===3||j===5?'#3d251b':'#f6d996';
    g.lineWidth=3;g.strokeRect(5,5,278,158);g.strokeRect(11,11,266,146);
    g.font='21px Georgia, serif';g.fillText('✦    N. Y.    ✦',144,46);
    g.font='bold 47px Georgia, serif';g.fillText(title,144,98,251);
    g.font='italic 22px Georgia, serif';g.fillText('Pennsylvania Station',144,134);
    g.restore();
  }));
  // A shelf of cloth-bound volumes and labeled cartons beyond the counter.
  g.fillStyle='#341c10';g.fillRect(0,843,2048,1198);
  for(let k=0;k<5;k++) for(let i=0;i<48;i++) {
    const a=(i*17+k*7)%19, x=42*i,y=1040+192*k,h=114+a*3;
    g.fillStyle=['#35201a','#5c261c','#293831','#875437','#3a2e30'][a%5];
    g.fillRect(x,y-h,42,h);
    g.fillStyle='#c49953';
    for(const n of [8,14,h-18,h-26]) g.fillRect(x+2,y-n,35,2);
    g.font='18px serif';g.fillText(['I','II','III','IV','V'][a%5],x+21,y-h+56);
    g.fillStyle='#180b08';g.fillRect(x+38,y-h,4,h);
  }
  g.fillStyle='#fff';g.fillRect(1820,1410,48,48);
  const map=new THREE.CanvasTexture(sheet);
  map.colorSpace=THREE.SRGBColorSpace;
  map.anisotropy=8;
  return map;
}

export function shopTrim(kit) {
  const p=new Painted(), staff=new Painted(),ranges=[];
  p.costumeMap=labels();p.tex=[];
  function card(x,y,z,w,h,i,j) {
    let k=p.pos.length/3*2;
    const plane=new THREE.PlaneGeometry(w,h);
    const uv=plane.attributes.uv;
    p.put(0xffffff,plane,[x,y,z],[1,1,1]);
    for(const n of plane.index.array) {
      const a=uv.getX(n),b=1-uv.getY(n);
      p.tex[k++]=(i===-1?2010*a:j*288+2+284*a)/2048;
      p.tex[k++]=1-(i===-1?859+187*b:i*168+2+164*b)/2048;
    }
  }
  function furnish(origin,type,i) {
    const row=Object.keys(art).indexOf(type);
    p.origin.copy(origin);
    staff.origin.copy(origin);
    const lady=i%3===1;
    const start=staff.pos.length/3;
    poseFigure(staff,kit.costumes,{hip:[.55,.934,-4.25],heading:-.29,standing:true,
      cut:lady?'lace':i%2?'clerk':'tweed',face:lady?3+Math.floor(i/3)%3:[0,1,2,6][i%4],detail:.26,reach:.34,look:.09});
    ranges.push({start,end:staff.pos.length/3,x:origin.elements[12]});
    for(const s of [-1,1]) {
      const x=s*2.11;
      for(const a of [.1,.56,.66,2.78,2.9,3.79]) {
        p.box(mahogany,[x,a,.13],[2.04,.053,.067]);
        p.box(brass,[x,a+.025,.17],[2.04,.009,.012]);
      }
      for(const a of [1.15,2.11,3.06]) {
        p.box(mahogany,[s*a,.347,.145],[.053,.49,.071]);
        p.box(brass,[s*a,3.34,.12],[.023,.865,.031]);
      }
      for(const a of [-.41,.41]) p.box(brass,[s*.46+a,.34,.082],[.014,.5,.012]);
      p.box(brass,[s*.46,.58,.082],[.83,.012,.012]);
      p.box(brass,[s*.46,.09,.082],[.83,.012,.012]);
      for(const a of [1.25,2]) p.box(brass,[s*.46,a,.071],[.83,.017,.016]);
      for(let j=0;j<4;j++) card(s*1.49,.89+j*.61,-6.473,2.94,.514,-1,0);
      card(x,2.52,-.13,.76,.396,row,0);
      for(const a of [-.29,.29]) p.box(brass,[x+a,2.79,-.13],[.009,.16,.012]);
      if(type==='books') {
        for(let j=0;j<3;j++) for(let n=0;n<14;n++) {
          const h=.2+(n*37+j*13)%11*.014;
          card(x-.845+n*.13,.94+.38*j+h*.6,-.335,.109,.075,row,1+(n+j)%6);
        }
      } else if(type==='cases') {
        for(const [u,y,w] of [[x,1.1,1.65],[x-.24,1.5,1],[x-.32,1.9,.78]]) {
          for(const a of [-1,1]) for(const b of [-1,1])
            p.box(brass,[u+a*(w/2-.05),y+b*.155,-.21],[.092,.069,.024]);
          for(const h of [-.134,.13]) p.box(mahogany,[u,y+h,-.215],[w,.009,.018]);
          card(u-w*.208,y-.051,-.209,w*.17,.089,row,1+i%6);
        }
      } else if(type==='hats') {
        for(let j=-1;j<=1;j++) card(x+j*.61,1.028,-.132,.27,.145,row,2+j);
      } else for(let j=0;j<2;j++) for(let n=0;n<6;n++)
        card(x-.75+n*.3,1.11+j*.58,type==='jars'?-.36:-.41,.157,.108,row,1+(n+j)%6);
    }
    // Ribbed register housing, glazed amount window and key bank.
    p.box(0x4b3923,[-.82,1.39,-3.52],[.52,.32,.39]);
    p.box(brass,[-.82,1.59,-3.59],[.42,.19,.17]);
    p.box(0x231915,[-.82,1.61,-3.49],[.27,.09,.04]);
    for(let j=0;j<7;j++) p.box(brass,[-1.01+j*.061,1.43,-3.307],[.031,.031,.07]);
  }
  function finish() {
    const trim=kit.object(p.mesh('display cases',.53)),clerks=kit.object(staff.mesh('shopkeepers',.71));
    kit.staff=(player,seconds,enabled)=>{
      trim.visible=player.x<112 && player.x>0 && Math.abs(player.z)<14 && player.y>=LEVEL.arcade-.7;
      if(!trim.visible) { clerks.visible=false;return; }
      const visible=ranges.filter(r=>Math.abs(player.x-r.x)<16);
      clerks.visible=trim.visible && enabled && seconds>=7*3600 && seconds<21*3600 && !!visible.length;
      if(clerks.visible) {
        const a=visible[0].start;
        clerks.geometry.setDrawRange(a,visible.at(-1).end-a);
      }
    };
  }
  return {furnish,finish};
}
