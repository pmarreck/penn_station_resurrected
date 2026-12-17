import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { siteModule } from '../support/site.mjs';

const { obstruction } = await siteModule('js/world/indirect.js');
const { wallWithOpenings } = await siteModule('js/world/shapes.js');
const { WalkWorld } = await siteModule('js/core/walk.js');
const { Kit } = await siteModule('js/world/kit.js');

test('the indirect light field distinguishes a masonry arch from the glazing inside it', () => {
  const kit=new Kit(new WalkWorld(4),{
    granite:new THREE.MeshStandardMaterial(),
    windowGlass:new THREE.MeshBasicMaterial(),
  });
  wallWithOpenings(kit,'granite',{
    axis:'x',at:0,u0:-12,u1:12,y0:0,y1:16,thickness:1,
    openings:[{u0:-5,u1:5,y0:0,y1:12,arch:true}],
  });
  kit.box('windowGlass',0,0,-5,.04,7,5,{collide:false});
  const group=kit.build();
  for (const scale of [1,2]) {
    const tex=obstruction(group,scale);
    const {data,width,height,depth}=tex.image;
    const occupied=(y,z)=>{
      const row=Math.floor((y+20)*height/60)+height*Math.floor((z+96)*depth/192);
      return data.subarray(row*width,(row+1)*width).some(Boolean);
    };
    assert.ok(occupied(4,9));
    assert.ok(occupied(14,0));
    assert.ok(!occupied(4,0));
    assert.ok(!occupied(9,0));
    assert.ok(!occupied(4,-17));
    assert.ok(tex.generateMipmaps);
    tex.dispose();
  }
});
