// One skinned draw. The tailor's measurements are in mm. Coordinates on
// the two reference plates are pixels measured from the upper left.
import * as THREE from 'three';
const {smoothstep:fade}=THREE.MathUtils;
const {sin,cos,PI,abs,sqrt,exp}=Math;
const white=[1280,1800];
const suit=(x,y)=>[x,1024+y];

export function travelerGeometry(costume) {
  const pos=[],uv=[],profile=[],joints=[],weights=[],rgb=[],indices=[];
  const color=new THREE.Color();
  function vertex(x,y,z,tex,bone,light=1,tint=0xffffff,side=tex,mix=0) {
    pos.push(x/1000,y/1000,z/1000);
    const [a,b=a,w=0]=typeof bone==='number'?[bone]:bone;
    joints.push(a,b,0,0);
    weights.push(1-w,w,0,0);
    uv.push(tex[0]/(costume?3072:1536),1-tex[1]/2560);
    profile.push(side[0]/1536,1-side[1]/2560,mix);
    color.setHex(tint).multiplyScalar(light);
    rgb.push(color.r,color.g,color.b);
  }
  // Profiles run bottom to top. Traverse the front from -X to +X,
  // then the back. Duplicate the seam for independent cloth coordinates.
  function surface(rows,n,draw,reverse=false,keepRows=false,panel=0) {
    if(costume) {
      n=Math.max(5,Math.round(n*costume.detail/2)*2);
      if(!keepRows && costume.detail<0.4 && rows.length>=5)
        rows=rows.filter((_,i)=>i%2===0 || i===rows.length-1);
    }
    const first=pos.length/3;
    rows.forEach((row,i)=>{
      for(let j=0;j<=n;j++) {
        const k=first+i*(n+1)+j;
        const a=PI*(panel?j/n-panel*.5:2*j/n-1);
        draw(row,sin(a),cos(a),a,j/n);
        if(i&&j) {
          const l=k-n-1;
          if(reverse) indices.push(l-1,k,l,l-1,k-1,k);
          else indices.push(l-1,l,k,l-1,k,k-1);
        }
      }
    });
  }
  function rings(rows,n,bone,tint,light=1) {
    surface(rows,n,([y,rx,rz,x=0,z=0,shade=1],u,v)=>
      vertex(x+rx*u,y,z+rz*v,white,bone,shade*light,tint),false,true);
  }
  // Horizontal sections from the chin through the crown. Four depths
  // locate the facial midline, cheeks, ear plane and back of skull.
  const skull=[
    [912,67,862,882,935,1040],[894,133,830,842,999,1110],
    [860,188,815,826,1050,1180],[828,213,820,835,1105,1250],
    [798,229,834,847,1140,1340],[770,240,825,842,1155,1460],
    [748,244,814,838,1165,1530],[731,246,819,838,1170,1580],
    [710,248,797,827,1175,1610],[682,250,782,821,1180,1640],
    [652,252,798,837,1180,1655],[632,254,813,838,1180,1660],
    [620,255,776,838,1180,1665],[607,257,752,839,1180,1670],
    [590,259,741,841,1180,1670],[570,261,749,847,1180,1670],
    [543,262,768,851,1180,1670],[510,262,789,858,1180,1670],
    [484,262,809,865,1180,1670],[464,263,822,863,1180,1660],
    [447,264,831,855,1180,1655],[432,265,836,855,1180,1640],
    [414,266,835,849,1180,1625],[391,268,830,832,1180,1610],
    [368,269,833,835,1180,1595],[337,270,846,844,1180,1580],
    [280,271,866,866,1180,1560],[230,271,884,884,1180,1520],
    [175,265,914,914,1180,1495],[120,243,948,948,1180,1450],
    [70,201,995,995,1180,1410],[34,132,1080,1080,1180,1330],
    [18,1,1180,1180,1180,1180]
  ];
  const unit=0.255, eye=1630;
  if(costume) costume.head({skull,vertex,rings,surface,white});
  else {
    const faceY=y=>eye+unit*(445-y);
    const depth=p=>unit*(1230-p);
    surface(skull,80,([y,r,nose,wing,temple,rear],u,v)=>{
      const w=abs(u);
      const noseWidth=y<630&&y>425?0.16:0.34;
      const socket=41*exp(-(((w-0.48)/0.23)**2+((y-440)/31)**2));
      const p=v<0?temple-(rear-temple)*v:
        wing+(temple-wing)*(1-sqrt(1-w**2.65))+(nose-wing)*exp(-((w/noseWidth)**2))+socket;
      const side=v<0?1:fade(w,0.69,0.986);
      // Behind the ears, reuse only hair from above the helix. Folding
      // the full profile over the occiput would repeat the ear itself.
      const hairline=1175+fade(y,450,670)*212;
      // Leave room for mip filtering before the gray plate edge at x=1528.
      const sx=p<=hairline?p:hairline+(p-hairline)*0.39;
      const sy=y-Math.max(0,y-362)*fade(p,hairline-25,hairline+64)*0.91;
      vertex(unit*r*u,faceY(y),depth(p),[353+r*u,y],2,
        (0.87+0.62*fade(y,210,400))*(1-0.38*fade(y,810,920)),0xffffff,
        [sx,sy],side);
    });
    for(const s of [-1,1]) {
      // Join each pinna to the skull along its inner edge.
      surface([[638,12],[604,49],[556,60],[480,60],[429,18]],14,([y,r],u,v)=>
        vertex(s*unit*(238+47*v),faceY(y),depth(1290+u*r),[1200+u*19,y],2,0.72),s<0);
      // Cupped pinna, raised helix and lobe.
      surface([[650,1292,1,254],[634,1298,35,264],[600,1310,58,274],
        [553,1320,70,285],[504,1332,65,293],[460,1343,54,294],
        [426,1348,38,286],[415,1345,1,259]],18,([y,p,r,x],u,v)=>{
        const a=p+u*r;
        vertex(s*unit*(x+22*v),faceY(y),depth(a),[a,y],2,0.91);
      },s<0);
    }
    surface([[1470,65],[1510,58],[1540,53],[1580,49]],24,([y,r],u,v)=>
      vertex(u*r,y,v*r-3,[354+u*170,962], [1,2,fade(y,1490,1550)],0.59));
    // Felt derby, kettle curl, grosgrain band and side bow.
    surface([[1685,78,104],[1684,105,132],[1686,120,143],[1691,124,147],
      [1695,124,147],[1697,122,145],[1693,119,142],[1689,105,132],
      [1691,83,107],[1732,82,106],[1754,78,101],[1773,68,87],
      [1787,54,67],[1796,33,43],[1799,1,1]],48,([y,r,d],u,v)=>
      vertex(u*r,y+u*u*fade(r,86,122)*14,d*v,white,2,1,0x36312d));
    rings([[1691,84,108],[1694,85,109],[1719,84,108],[1722,82,106]],48,2,0x151313);
    for(const s of [-1,1]) rings([[1694,2,21,84,s*21],[1706,5,23,84,s*21],
      [1719,2,21,84,s*21]],10,2,0x24201f);
  }

  // Shoulder, rib cage and fitted waist. Keep the cloth grain vertical
  // at the side seams. The neck opening lies inside the standing collar.
  const chest=[
    [914,170,116,535,155],[967,165,112,510,152],[1035,156,108,462,150],
    [1120,151,105,396,148],[1205,155,109,316,150],[1270,174,120,256,154],
    [1320,188,120,201,163],[1362,199,109,153,171],[1408,207,86,106,185],
    [1420,192,77,95,182],[1440,146,70,78,137],[1463,97,66,55,93],
    [1485,75,64,34,67],[1513,61,59,9,53],[1516,52,54,6,48]
  ];
  if(costume) costume.body({chest,vertex,rings,surface,white});
  else {
    surface(chest,48,([y,r,d,t,width],u,v)=>{
      const x=u*width;
      const lapel=fade(y,1170,1300)*exp(-(((abs(x)-54-(y-1310)*0.34)/16)**2));
      const knot=exp(-((x/20)**2+((t-76)/36)**2));
      const z=v>0?d*sqrt(1-abs(u)**2.7)+9*lapel+13*knot:d*v;
      const cloth=y>=1485?suit(462,24):suit(407+u*42,1070+(y-914)*0.42);
      vertex(r*u,y,z,v>=0?suit(510+x,t):cloth,[0,1,fade(y,950,1240)],
        1.30-0.25*abs(u)-0.18*fade(y,1430,1515));
    });
    // Jacket skirts wrap from one open edge around the back to the other.
    // Let each hem follow part of its thigh's excursion.
    surface([[708,205,148,0.69,804],[720,205,148,0.69,800],
      [818,195,143,0.57,700],[922,184,138,0.46,595],
      [986,171,124,0.422,523],[1070,157,108,0.396,451]],
      44,([y,r,d,gap,t],u,v,a,j)=>{
        const b=gap+(2*PI-2*gap)*j;
        const x=sin(b),z=cos(b);
        const cloth=z>0?suit(510+r*x,t):suit(402+x*36,1270-0.5*(y-708));
        vertex(r*x,y,d*z,cloth,[0,x<0?3:6,(1-fade(y,708,973))*abs(x)*0.7],0.96);
      });
  }
  for(const s of [-1,1]) {
    const hip=s<0?3:6,arm=s<0?9:12;
    const leg=[ [96,44,49,1410],[109,49,54,1400],[142,49,58,1371],
      [163,55,56,1344],[181,50,58,1320],[240,51,59,1270],
      [337,53,63,1160],[419,54,63,1090],[455,60,66,1060],
      [480,57,66,1030],[505,60,67,1004],[550,60,69,960],
      [646,64,83,865],[752,73,92,768],[824,79,102,704],
      [890,88,113,632],[955,84,107,552],[973,66,88,546] ];
    if(costume) costume.leg({leg,vertex,surface,hip,s});
    else surface(leg,22,([y,r,d,t],u,v)=>{
      const x=95-11*fade(y,690,940);
      const crease=(1-abs(u))**12*4;
      vertex(s*x+u*r,y,(d+crease)*v,suit(510+s*(100-12*fade(y,750,947))+u*Math.min(45,r-7),t),
        y>660?[hip,0,fade(y,790,967)]:[hip,hip+1,1-fade(y,424,565)],
        1.02-0.26*fade(y,680,890)-0.12*(1-abs(v)));
    });
    // Leather upper, welt and sole.
    const shoe=hip+2,c=s*95;
    rings([[0,49,139,c,75],[9,52,141,c,75],[16,52,141,c,75],
      [19,50,139,c,75]],26,shoe,0x211713);
    surface([[15,51,139,75,1507],[30,52,138,74,1499],[42,52,132,70,1484],
      [53,49,120,62,1467],[65,46,92,39,1450],[82,43,74,22,1437],
      [104,42,59,7,1422],[132,39,48,1,1418]],26,([y,r,d,z,t],u,v)=>
      vertex(c+r*u,y,z+d*v,costume ? costume.boot(u,t) : suit(510+s*109+u*34,t),shoe,0.85));
    // Jacket sleeves taper into a turned white shirt cuff.
    if(costume) costume.arm({vertex,surface,arm,s});
    else surface([[883,39,43,255,622,283],[894,40,44,254,615,283],[965,42,47,246,545,276],
      [1039,45,50,236,470,269],[1090,46,52,225,420,262],[1117,48,53,219,393,258],
      [1147,50,55,215,370,250],[1216,51,57,208,296,236],[1315,57,64,197,205,220],
      [1373,54,62,189,151,208],[1404,41,48,180,121,198],[1422,13,14,171,109,192]],
      20,([y,r,d,x,t,edge],u,v,a)=>{
        // Turn the grain around the outside of the arm, leaving the
        // seam tucked between the upper arm and the body.
        const wrap=a*s;
        const grain=wrap < -PI/2 ? wrap+2*PI : wrap;
        const cloth=suit(510+s*(edge-43+grain*7),t);
        vertex(s*x+r*u,y,d*v,cloth,
          y>1290?[arm,1,fade(y,1340,1440)*0.66]:[arm,arm+1,1-fade(y,1050,1180)],
          1.24-0.3*Math.max(0,-s*u));
      });
    rings([[866,31,35,s*255],[868,34,37,s*255],[889,36,39,s*255]],18,arm+1,0xe2d9ca);
    const glove=arm+2;
    rings([[791,29,31,s*256],[817,33,43,s*259],[843,29,37,s*256],
      [858,26,32,s*255],[863,29,34,s*255],[883,26,30,s*255]],16,glove,0x643423);
    if(costume?.detail<0.4) {
      rings([[734,13,28,s*245],[760,24,36,s*260],[808,27,38,s*261]],8,glove,0x633422);
      continue;
    }
    for(let i=0;i<4;i++) {
      const z=26-17*i,tip=732+5*(i-1)**2;
      rings([[tip,3,4,s*233,z+8],[tip+6,9,8,s*239,z+5],
        [tip+21,11,9,s*253,z+2],[795,12,10,s*266,z],
        [815,13,10,s*266,z]],9,glove,0x673627);
    }
    rings([[765,5,6,s*233,39],[773,10,11,s*232,41],
      [806,14,15,s*235,37],[836,17,15,s*247,22]],10,glove,0x77412f);
  }
  const g=new THREE.BufferGeometry();
  for(const [name,data,n] of [['position',pos,3],['uv',uv,2],['profile',profile,3],
    ['skinWeight',weights,4],['color',rgb,3]]) g.setAttribute(name,new THREE.Float32BufferAttribute(data,n));
  g.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(joints,4));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}
