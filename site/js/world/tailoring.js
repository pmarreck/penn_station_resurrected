// Unroll each head into one continuous strip, joining the two profile
// views to the portrait at the temples. The seam falls under the hat.
export function portraits(ctx,faces,profiles,wardrobe) {
  const cell=document.createElement('canvas');
  cell.width=cell.height=418;
  const g=cell.getContext('2d');
  const blend=g.createLinearGradient(0,0,418,0);
  for(const t of [0,.14,.26,.74,.86,1]) blend.addColorStop(t,'rgba(0,0,0,'+(t>.2&&t<.8?1:0)+')');
  // Pull the transition in under the jaw, where the frontal portrait
  // narrows sharply and the studio backdrop would otherwise show.
  const jaw=g.createLinearGradient(0,0,36,18);
  jaw.addColorStop(0,'white');
  jaw.addColorStop(1,'transparent');
  for(let i=0;i<9;i++) {
    const x=i%3*418,y=Math.floor(i/3)*418,c=i%3*800+400;
    for(const sign of [-1,1]) {
      ctx.save();
      ctx.translate(c,y);
      ctx.scale(sign,1);
      // Extend the cheek beneath the entire feathered edge. The front
      // fades to zero at 150 px from the center and the jaw sooner.
      ctx.save();
      ctx.translate(104,0);
      ctx.scale(-1,1);
      ctx.drawImage(profiles,x+106,y,78,418,0,0,92,418);
      ctx.restore();
      ctx.drawImage(profiles,x+106,y,244,418,103,0,222,418);
      // Carry hair across the back, avoiding the studio background.
      ctx.drawImage(profiles,x+352,y+18,55,144,325,0,75,290);
      ctx.drawImage(profiles,x+331,y+209,40,163,325,290,75,128);
      ctx.restore();
    }
    g.globalCompositeOperation='copy';
    g.drawImage(faces,x,y,418,418,0,0,418,418);
    g.globalCompositeOperation='destination-in';
    g.fillStyle=blend;
    g.fillRect(0,0,418,418);
    for(const s of [-1,1]) {
      g.save();
      g.translate(209,0);
      g.beginPath();
      g.rect(0,270,s*209,148);
      g.clip();
      g.scale(s,1);
      g.translate(102,270);
      g.fillStyle=jaw;
      g.fillRect(-102,0,209,148);
      g.restore();
    }
    ctx.drawImage(cell,c-209,y);
  }
  ctx.drawImage(wardrobe,0,1254,1254,1254);
  // Neutral felt and ribbed ribbon beside the newspaper, dyed per cut.
  const swatch=ctx.createImageData(500,520);
  let seed=572;
  for(let i=0;i<500*520;i++) {
    seed=(Math.imul(1664525,seed)+1013904223)>>>0;
    const rib=i<500*330?0:(i%4<2?-21:9);
    const value=Math.min(255,199+(seed>>>26)+rib);
    swatch.data.fill(value,4*i,4*i+3);
    swatch.data[4*i+3]=255;
  }
  ctx.putImageData(swatch,2180,1950);
  // Unroll a strip of lace so the stand has the same stitch spacing
  // all the way around, including at the shoulder seams.
  for(let j=0;j<8;j++) {
    ctx.save();
    ctx.translate(2180+62*(j+j%2),2480);
    ctx.scale(j%2?-1:1,1);
    ctx.drawImage(wardrobe,445,41,54,30,0,0,62,62);
    ctx.restore();
  }
  // Matched fabric swatches for the backs and sleeves, with a center seam.
  for(const [i,[x,y,w,h]] of [[187,228,28,79],[423,115,58,145],[699,539,74,247],[1026,630,49,156]].entries()) {
    const left=1312+310*i;
    for(let j=0;j<6;j++) for(let row=0;row<5;row++) {
      ctx.save();
      ctx.translate(left+50*(j+j%2),1300+126*(row+row%2));
      ctx.scale(j%2?-1:1,row%2?-1:1);
      ctx.drawImage(wardrobe,x,y,w,h,0,0,50,126);
      ctx.restore();
    }
    ctx.fillStyle='#10080059';
    ctx.fillRect(left+149,1300,2,630);
    ctx.fillStyle='#fffff026';
    ctx.fillRect(left+151,1300,1,630);
  }
}

export function press(ctx,times,late) {
  ctx.save();
  ctx.translate(1312,1940);
  if(!late) ctx.drawImage(times,0,0,850,610);
  else {
    ctx.fillStyle='#ede7d9'; ctx.fillRect(0,0,850,610);
    ctx.fillStyle='#282424'; ctx.textAlign='center';
    function title(text,y,size,width=838) {
      ctx.font='bold '+size+'px Georgia,serif';
      ctx.fillText(text,425,y,width);
    }
    title('THE EVENING STAR',57,66);
    title('NEW YORK     •     TUESDAY, FEBRUARY 20, 1962     •     FINAL EDITION',83,16);
    for(const y of [64,90,179]) ctx.fillRect(6,y,838,3);
    title('GLENN ORBITS EARTH THREE TIMES',155,74);
    title('Friendship 7 splashes down safely in the Atlantic',222,37);
    for(let i=0;i<8;i++) for(let j=0;j<45;j++) {
      if(i>1&&i<6&&j<36) continue;
      for(let k=0;k<14;k++) ctx.fillRect(11+104*i+k*7,241+j*8,3+((k*19+j*7+i)%4),4);
    }
    ctx.fillRect(216,236,418,278);
    ctx.fillStyle='#efe7d8';
    ctx.beginPath();ctx.arc(425,393,96,0,Math.PI*2);ctx.fill();
    ctx.strokeStyle='#efe7d8'; ctx.lineWidth=3;
    ctx.beginPath();ctx.ellipse(425,393,199,38,-.52,0,Math.PI*2);ctx.stroke();
    ctx.fillRect(571,291,30,18);
    ctx.fillStyle='#282424';
    for(let j=-8;j<=8;j++) {
      const r=Math.sqrt(96**2-(j*11)**2);
      ctx.fillRect(425-r,393+j*11,r*2,2);
    }
    title('FIRST AMERICAN IN ORBIT',267,20);
  }
  ctx.restore();
}
