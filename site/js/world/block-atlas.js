// Illustrative shop trades and upper sash details. Build one atlas for the
// whole neighborhood, with separate tiles for glazing that catches light.
import * as THREE from 'three';

const trades = [
  ['APOTHECARY','PRESCRIPTIONS', '#1f3931'], ['COFFEE  &  TEA','FRESH ROASTED', '#612e22'],
  ['HATTERS','FELT & STRAW', '#282627'], ['BOOKSELLER','BOOKS AND MAPS', '#453228'],
  ['BARBER SHOP','SHAVING', '#26333d'], ['TAILOR','ALTERATIONS', '#332820'],
  ['STATIONERY','PAPER GOODS', '#293832'], ['BAKERY','BREAD & CAKES', '#663727'],
];

export function blockAtlas(quality) {
  const n=quality==='low'?256:512;
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=n*4;
  const c=canvas.getContext('2d');
  c.scale(n/512,n/512);
  let seed = 31;
  const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const rect=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h);};
  function shade(x,y,w,h,colors,vertical=true) {
    const g=c.createLinearGradient(x,y,x+(vertical?0:w),y+(vertical?h:0));
    colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));
    rect(x,y,w,h,g);
  }
  const label=(str,x,y,width,size,color)=>{
    c.fillStyle=color;c.textAlign='center';c.font='bold '+size+'px Georgia,serif';
    c.fillText(str,x,y,width);
  };
  const gold='#ead3a0', trim='#8c7048';
  for(let i=0;i<16;i++) {
    c.save();
    c.translate((i%4)*512,Math.floor(i/4)*512);
    c.beginPath();c.rect(0,0,512,512);c.clip();
    if(i<8) {
      const [name,small,wood]=trades[i];
      rect(0,0,512,512,wood);
      for(const y of [12,94,132,429,491]) shade(0,y,512,8,[trim,'#201712','#110f0c']);
      label(name,256,77,451,60,'#100d0a');
      label(name,256,73,451,60,gold);
      // Leaded transoms over two displays and a narrow, glazed door.
      for(let k=0;k<18;k++){
        rect(13+27*k,107,23,21,k%3?'#ac9578':'#75563c');
        rect(15+27*k,109,19,14,'#292826');
      }
      for(const x of [14,319]) {
        shade(x,145,179,280,['#111011','#342824','#62432d','#191411']);
        for(let j=0;j<3;j++){
          const shelf=408-j*80;
          for(let u=x+5;u<x+162;){
            const w=5+rnd()*20,h=15+rnd()*46;
            const color=['#a28663','#604334','#916043','#4a4635','#482519','#967b50'][Math.floor(rnd()*6)];
            rect(u,shelf-h,w,h,color);
            rect(u,shelf-h+4,w,3,'#c7ac75');
            rect(u+1,shelf-h,2,h,'#fff5dc42');
            if(i===0){rect(u+w*0.3,shelf-h-8,w*0.4,8,color);rect(u+2,shelf-h/2,w-4,h/3,gold);}
            u+=w+3;
          }
          shade(x,shelf,179,9,[trim,'#251911','#080605']);
        }
        shade(x,145,179,280,['#7386946b','#a6bcc82b','#161a1b26','#11151a8a']);
        label(small,x+89,220,156,17,gold);
        for(const u of [0,89,177]) rect(x+u,145,3,282,'#140f0c');
        for(const u of [0,89])shade(x+u,448,86,34,['#121110',wood,wood,trim]);
      }
      rect(201,142,110,351,'#130f0e');
      rect(207,154,98,334,wood);
      shade(215,167,82,192,['#182127','#645246','#1c1a19']);
      label('OPEN',256,259,60,16,gold);
      rect(218,376,76,96,'#191512');rect(221,379,70,88,wood);
      rect(292,334,5,41,gold);
    } else if(i<12) {
      const paint=i%2?'#372b23':'#736a5b';
      rect(0,0,512,512,'#110f0e');
      rect(12,10,488,493,paint);
      for(const x of [33,263])for(const y of [27,270]){
        shade(x,y,216,207,['#151a1d','#3b4446','#202527']);
        shade(x,y,216,207,['#0809088c','#2a292600','#cfc4ad22','#0b101565'],false);
        for(let j=0;j<3;j++) rect(x+j*72,y,6,209,paint);
      }
      const blind=[3,114,205,374][i-8];
      if(blind>3){
        shade(29,22,454,blind,['#453c30','#b8a787','#caba9d']);
        rect(29,blind+21,454,6,'#56442d');
        rect(254,blind+25,3,53,'#ab9677');
      }
      for(const x of [26,246,477])rect(x,19,5,465,'#ceb88e77');
      for(const y of [20,239,266,480])rect(18,y,470,5,'#eed6b566');
      shade(0,0,512,96,['#0d0906c9','#0d090600']);
    } else if(i===12 || i===13) {
      const courses=i===12?24:6, w=1536/courses,h=512/courses;
      rect(0,0,512,512,i===12?'#b39d8c':'#665f58');
      for(let j=0;j<courses;j++) for(let x=-w*(j%2)/2;x<512;x+=w) {
        const k=Math.round(166+58*rnd());
        rect(x+1,j*h+1,w-2,h-2,'rgb('+k+','+(k-10)+','+(k-17)+')');
        rect(x+1,j*h+1,w-2,2,'#311f1459');
        rect(x+1,(j+1)*h-3,w-2,2,'#fff6eb47');
      }
      for(let j=0;j<55000;j++)rect(rnd()*512,rnd()*512,1+rnd()*3,1+rnd()*2,rnd()<0.5?'#38271932':'#fff7e824');
    } else if(i===14) {
      rect(0,0,512,512,'#e8ddbc');
      for(let j=0;j<16;j++)rect(j*32,0,15,512,'#624238');
      shade(0,0,512,512,['#251911bc','#f7de9900','#130d0726']);
    } else rect(0,0,512,512,'#ffffff');
    c.restore();
  }
  const map=new THREE.CanvasTexture(canvas);
  map.colorSpace=THREE.SRGBColorSpace;
  map.anisotropy=4;
  return map;
}
