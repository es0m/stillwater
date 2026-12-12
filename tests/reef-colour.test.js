import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createEnvironmentDetails } from '../src/environment-details.js';
import { createAssetMaterials } from '../src/asset-materials.js';
import { buildTerrain } from '../src/terrain.js';
import { REEF_GARDENS, makeRelics } from '../src/world-data.js';

const isReef=mesh=>/^(coral\d|fan\d|reefAntlers|reefLace|reefPlates|wallAntlers|wallLace|wallPlates)$/.test(mesh.name);
const hueBands=rows=>new Set(rows.map(s=>Math.floor(s.hue*12))).size;

function colonies(scene){
  const rows=[],matrix=new THREE.Matrix4(),colour=new THREE.Color(),hsl={};
  for(const mesh of scene.children.filter(isReef)){
    for(let i=0;i<mesh.count;i++){
      mesh.getMatrixAt(i,matrix);mesh.getColorAt(i,colour);colour.getHSL(hsl);
      rows.push({name:mesh.name,position:new THREE.Vector3().setFromMatrixPosition(matrix),colour:colour.toArray(),hue:hsl.h});
    }
  }
  return rows;
}

function disposeScene(scene){
  const geometries=new Set(),materials=new Set();
  scene.traverse(mesh=>{
    if(mesh.geometry)geometries.add(mesh.geometry);
    if(mesh.material)materials.add(mesh.material);
  });
  for(const geometry of geometries)geometry.dispose();
  for(const material of materials)material.dispose();
  scene.clear();
}

test('real floor and wall reef generation keeps rich, clustered, light-reactive colony colours',async t=>{
  const previous={document:globalThis.document,matchMedia:globalThis.matchMedia,load:THREE.TextureLoader.prototype.loadAsync};
  const noOp=()=>{},context=new Proxy({
    createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),
  },{get:(target,key)=>target[key]||noOp});
  globalThis.document={createElement:()=>({getContext:()=>context})};
  globalThis.matchMedia=()=>({matches:false});
  THREE.TextureLoader.prototype.loadAsync=()=>Promise.reject(new Error('External textures not required'));
  let materials,terrain,scene;
  try{
    materials=createAssetMaterials({value:0});
    await materials.ready;
    terrain=buildTerrain();
    scene=new THREE.Scene();
    createEnvironmentDetails(scene,terrain,materials,makeRelics());
    const rows=colonies(scene);
    await t.test('both attachment paths and every recursive form carry multiple colour families',()=>{
      const floor=rows.filter(s=>!s.name.startsWith('wall')),wall=rows.filter(s=>s.name.startsWith('wall'));
      assert.ok(floor.length>1000&&wall.length>400);
      for(const group of [floor,wall]){
        assert.ok(hueBands(group)>=6,'warm, pink, purple, turquoise, blue and cream colonies reach rendered instances');
      }
      for(const garden of REEF_GARDENS){
        const local=floor.filter(s=>Math.hypot(s.position.x-garden.center[0],s.position.z-garden.center[1])<garden.radius);
        assert.ok(local.length>100&&hueBands(local)>=5,garden.name);
      }
      for(const name of ['reefAntlers','reefLace','reefPlates','wallAntlers','wallLace','wallPlates']){
        assert.ok(hueBands(rows.filter(s=>s.name===name))>=5,`${name} is not locked to a single shape-specific tint`);
      }
    });
    await t.test('nearby colonies share habitat colours rather than independent neon confetti',()=>{
      let near=0,nearMatch=0,far=0,farMatch=0;
      for(let i=0;i<rows.length;i++)for(let j=i+1;j<rows.length;j++){
        const a=rows[i],b=rows[j];
        if(a.name.startsWith('wall')!==b.name.startsWith('wall'))continue;
        const distance=a.position.distanceTo(b.position),delta=Math.abs(a.hue-b.hue),related=Math.min(delta,1-delta)<.065;
        if(distance<3){near++;if(related)nearMatch++;}
        else if(distance>15&&distance<25){far++;if(related)farMatch++;}
      }
      assert.ok(near>500&&far>5000);
      assert.ok(nearMatch/near>.65,'neighbours mostly share a colony-patch hue');
      assert.ok(nearMatch/near-farMatch/far>.3,'coherence is spatial, not one uniform colour across the lake');
    });
    await t.test('one shared reef material preserves polyp relief and cave gloom without emission',()=>{
      const reefMeshes=scene.children.filter(isReef),unique=new Set(reefMeshes.map(mesh=>mesh.material));
      assert.equal(unique.size,1,'colours add no per-palette material or draw-call variants');
      const material=[...unique][0];
      assert.notEqual(material,materials.coral,'cave stems retain their original material');
      assert.equal(material.emissive.getHex(),0,'colony colours must still depend on local light');
      assert.equal(materials.coral.color.getHex(),0xffffff);
      const shader={uniforms:{},vertexShader:THREE.ShaderLib.standard.vertexShader,fragmentShader:THREE.ShaderLib.standard.fragmentShader};
      material.onBeforeCompile(shader);
      const source={uniforms:{},vertexShader:THREE.ShaderLib.standard.vertexShader,fragmentShader:THREE.ShaderLib.standard.fragmentShader};
      materials.coral.onBeforeCompile(source);
      assert.equal(shader.uniforms.uFinishColor,source.uniforms.uFinishColor,'the shared corallite texture survives material cloning');
      const data=shader.uniforms.uFinishColor.value.image.data;
      let albedo=0;
      for(let i=0;i<data.length;i+=4){
        const srgb=data[i]/255;
        albedo+=srgb<=.04045?srgb/12.92:((srgb+.055)/1.055)**2.4;
      }
      albedo/=data.length/4;
      for(const name of ['reefAntlers','reefLace','reefPlates']){
        const mesh=reefMeshes.find(m=>m.name===name),vertex=mesh.geometry.attributes.color;
        let relief=0;
        for(let i=0;i<vertex.count;i++)relief+=vertex.getX(i);
        relief/=vertex.count;
        const local=rows.filter(s=>s.name===name);
        const reflectance=local.reduce((sum,s)=>sum+Math.max(...s.colour),0)/local.length*relief*albedo*material.color.r;
        assert.ok(reflectance>.24,`${name} retains colour after texture, vertex and material multiplication: ${reflectance}`);
        assert.ok(Math.max(...vertex.array)-Math.min(...vertex.array)>.15,'shaded roots and bright growth relief remain distinct');
      }
    });
    disposeScene(scene);
    scene=new THREE.Scene();
    createEnvironmentDetails(scene,terrain,materials,makeRelics());
    assert.deepEqual(colonies(scene),rows,'rebuilding the actual world reproduces colony positions and colours');
  }finally{
    if(scene)disposeScene(scene);
    terrain?.geometry.dispose();
    if(materials)for(const value of Object.values(materials))value?.dispose?.();
    globalThis.document=previous.document;
    globalThis.matchMedia=previous.matchMedia;
    THREE.TextureLoader.prototype.loadAsync=previous.load;
  }
});
