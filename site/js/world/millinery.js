// The chignon takes its color and combed strands from the passenger's
// own profile. All the millinery moves with the same head joint.
export function millinery(surface,vertex,plate,detail) {
  const {sin,cos}=Math;
  const near=detail>=.4;
  const hair=[[1552,2,2,-64],[1557,30,24,-70],[1566,51,34,-80],
    [1580,63,39,-90],[1598,71,42,-91],[1617,74,43,-91],
    [1639,75,43,-89],[1660,73,42,-86],[1685,66,38,-82],[1704,44,22,-75],[1712,1,1,-67]];
  surface(hair,near?58:48,([y,r,d,z],u,v,a)=>{
    const t=(y-1552)/160;
    const fold=sin(7*a+6*t+1.2*v);
    const radius=1+.036*fold;
    vertex(r*u*radius,y,z+d*v*radius,[646+56*u+13*v,148-117*t+14*u],2,
      (.84+.24*t)*(.98+.19*fold));
  });

  const felt=plate?0xc5a374:0x343438;
  const silk=plate?0x56212c:0x1f2927;
  const bow=plate?0x893e48:0x405354;
  const weave=(j,t)=>[2190+480*j,1960+t];
  // Roll the brim around the edge, then turn up into the crown.
  const hat=[[1682,80,103,0,.56],[1683,177,195,91,.8],[1688,199,213,112,.84],
    [1691,202,216,115,1.17],[1695,201,215,119,1.22],[1697,197,211,124,1],
    [1692,115,139,205,.73],[1710,110,135,224,.87],[1758,106,132,271,1],
    [1771,102,125,285,1.09],[1776,93,113,296,1],[1778,1,1,313,.88]];
  const band=[[1696,112,137,.6],[1698,115,140,1.24],[1702,114,139,.96],
    [1734,112,137,.92],[1737,113,138,1.28],[1739,108,132,.74]];
  surface(hat,near?96:48,([y,r,d,t,l],u,v,a,j)=>
    vertex(u*r,y,v*d,weave(j,t),2,l,felt));
  surface(band,near?84:48,([y,r,d,l],u,v,a,j)=>
    vertex(u*r,y,v*d,weave(j,345+3*(y-1696)),2,l,silk));

  // Each loop runs along the hat band, pinched in the middle and
  // curving back into the ribbon at the ends.
  const loop=[[0,6,7],[13,9,11],[36,12,21],[55,13,24],[62,11,23],[67,7,21],[69,1,18]];
  for(const s of [-1,1]) surface(loop,near?24:12,([t,r,d],u,v,a,j)=>{
    const pleat=cos(6*a)*(1-t/92);
    const x=120-.0025*t*t+r*u*(1+.21*pleat);
    vertex(x,1717+.07*t-s*v*d,s*t,weave(t/70,338+j*160),2,1.08+.34*pleat,bow);
  });
  surface([[1705,1],[1708,8],[1717,12],[1726,8],[1729,1]],near?30:14,([y,r],u,v)=>
    vertex(131+r*u,y,r*v,weave(.5+.12*u,210+3*(y-1705)),2,1+.5*v,0xcda864));
}
