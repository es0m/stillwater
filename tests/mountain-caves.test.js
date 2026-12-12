import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {MOUNTAIN_CAVES,MOUNTAIN_CAVE_ITEMS,mountainCaveAt} from '../src/mountain-caves.js';
import {createMountainCaveDetails} from '../src/mountain-cave-details.js';
import {CAVES,density,densityColumn,solidDensity,walkingFloor,floorHeight,swimStep,regionAt,canEnter,lightAt} from '../src/world-data.js';

const owned=['fins','survey-suit','rebreather','deep-suit','lamp'];
const distance=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));

test('mountain systems retain submerged-only access, long routes, branching chambers and the original habitat roster',()=>{
  assert.deepEqual(CAVES.slice(0,5).map(c=>c.id),['cathedral','hollow','maze','caverns','vault']);
  assert.equal(CAVES.filter(c=>c.system).length,4);
  for(const [index,c] of MOUNTAIN_CAVES.entries()){
    const length=c.route.slice(1).reduce((sum,p,i)=>sum+distance(p,c.route[i]),0);
    assert.ok(length>270,'a lengthy approach, not an adjacent air pocket');
    assert.ok(c.rooms.filter(r=>!r.dry).length>=3);
    assert.ok(c.branches.length>=2,'multiple connected underwater side chambers');
    assert.ok(c.entrance[1]<-18&&c.entrance[1]>-65);
    assert.equal(canEnter(regionAt(...c.entrance),['fins']),false);
    assert.equal(canEnter(regionAt(...c.entrance),index?owned:owned.filter(id=>!['deep-suit','rebreather','lamp'].includes(id))),true);
    for(let i=1;i<c.route.length;i++){
      const a=c.route[i-1],b=c.route[i],count=Math.ceil(distance(a,b));
      for(let j=0;j<=count;j++){
        const p=a.map((v,k)=>v+(b[k]-v)*j/count);
        assert.ok(density(...p)<-3,`${c.id} obstructed at ${p}`);
        if(p[1]>0){
          let shell=false;
          for(let y=p[1]+1;y<65;y++)if(density(p[0],y,p[2])>1){shell=true;break;}
          assert.ok(shell,`no above-water roof leak at ${p}`);
        }
      }
    }
    for(const branch of c.branches){
      let p=[...c.route[branch.from]];
      for(let i=0;i<200&&distance(p,branch.to)>.2;i++){
        const d=distance(p,branch.to),delta=p.map((v,k)=>(branch.to[k]-v)/d*Math.min(.5,d));
        p=swimStep(p,delta,owned);
      }
      for(const room of c.rooms.filter(r=>r.dry)){
        const start=[room.center[0],room.floor+1.9,room.center[2]];
        for(let i=0;i<24;i++){
          const angle=i/24*Math.PI*2;
          let wall=false;
          for(let r=1;r<150;r++)if(density(start[0]+Math.cos(angle)*r,start[1],start[2]+Math.sin(angle)*r)>.8){wall=true;break;}
          assert.ok(wall,`no lateral dry entrance or shell leak: ${c.id}/${room.id}/${i}`);
        }
      }
      assert.ok(distance(p,branch.to)<.3,'side chamber has a genuine connected branch');
    }
    assert.ok(lightAt(...c.center,1)<.07,'dry galleries remain sealed and require the dive lamp');
  }
});

test('column broad-phase and cached direct density agree exactly through roofs, weathered walls and floors',()=>{
  for(const c of MOUNTAIN_CAVES){
    const points=[...c.route,...c.rooms.map(r=>r.center)];
    for(const p of points)for(const offset of [[0,0],[6.25,0],[0,13.4],[-14.3,7.7]]){
      const x=p[0]+offset[0],z=p[2]+offset[1],column=densityColumn(x,z);
      for(const y of [p[1]-7,p[1]-5,p[1]-.73,p[1]+6.1,p[1]+13,p[1]+19]){
        const expected=density(x,y,z,column.floor,column.gradientBound);
        assert.equal(density(x,y,z,column.floor,column.gradientBound,column),expected,`column mismatch ${x},${y},${z}`);
        assert.equal(density(x,y,z),expected,'runtime collision cache retains exact keys and weathering');
      }
    }
    const [x,,z]=c.center;
    for(const epsilon of [0,.0001,.001,-.001]){
      const column=densityColumn(x+epsilon,z);
      assert.equal(solidDensity(x+epsilon,c.center[1]-5,z),density(x+epsilon,c.center[1]-5,z,column.floor,column.gradientBound,column));
    }
  }
});

// The same 50 ms gravity, water threshold, eye height and collision substeps used by play.
function travel(position,targets){
  let p=[...position],velocityY=0,steps=0,walked=0;
  for(const target of targets){
    let reached=false;
    for(let frame=0;frame<900;frame++){
      const underwater=p[1]<.3,horizontal=Math.hypot(target[0]-p[0],target[2]-p[2]);
      if(horizontal<.22&&(!underwater||Math.abs(target[1]-p[1])<.3)){reached=true;break;}
      const vector=target.map((v,i)=>v-p[i]);
      if(!underwater)vector[1]=0;
      const length=Math.hypot(...vector),delta=vector.map(v=>length?v/length*Math.min(.5,length):0);
      if(!underwater){
        walked++;velocityY-=15*.05;delta[1]=velocityY*.05;
        const support=walkingFloor(p[0],p[2],p[1])+1.9;
        if(p[1]+delta[1]<support&&p[1]>=support-.4){delta[1]=support-p[1];velocityY=0;}
      }else velocityY=0;
      p=swimStep(p,delta,owned);steps++;
    }
    assert.ok(reached,`physical route stopped before ${target}, at ${p}`);
  }
  return {position:p,steps,walked};
}

test('real 50ms swimming, dry walking and gravity cross both approaches and return without teleports',()=>{
  for(const cave of MOUNTAIN_CAVES){
    const vector=cave.entrance.map((v,i)=>v-cave.route[1][i]),length=Math.hypot(...vector);
    const lake=cave.entrance.map((v,i)=>v+vector[i]/length*12);
    assert.ok(density(...lake)<-1,'mouth begins in real open lake water');
    const outbound=travel(lake,cave.route);
    assert.ok(outbound.position[1]>3);
    assert.ok(outbound.walked>60,'the ascent becomes actual dry walking');
    const gallery=cave.rooms.at(-1),floor=walkingFloor(outbound.position[0],outbound.position[2],outbound.position[1]);
    assert.ok(Math.abs(outbound.position[1]-floor-1.9)<.3);
    assert.ok(floorHeight(outbound.position[0],outbound.position[2])>floor+10||cave.id==='antler-mountain','inside floor is not the exterior surface');
    assert.ok(Math.abs(floor-gallery.floor)<.2,'gallery has a supported level floor');
    for(const item of MOUNTAIN_CAVE_ITEMS.filter(r=>r.region===cave.id)){
      const approach=travel(outbound.position,[item.position]);
      assert.ok(distance(approach.position,item.position)<2.5,'dry item can be collected by walking');
    }
    const inbound=travel(outbound.position,[...cave.route].reverse().slice(1).concat([lake]));
    assert.ok(distance(inbound.position,lake)<.5);
    assert.ok(inbound.walked>30,'return crosses the dry bank continuously');
  }
});

test('original wall paintings follow the weathered density and archaeological models hide by stable saved IDs',()=>{
  const positions=MOUNTAIN_CAVE_ITEMS.map(item=>[...item.position]);
  const scene=new THREE.Scene(),details=createMountainCaveDetails(scene);
  assert.equal(details.models.size,4);
  assert.ok(details.paintings.every(p=>p.children.length>0));
  assert.deepEqual(details.items.map(i=>i.id),MOUNTAIN_CAVE_ITEMS.map(i=>i.id));
  for(const item of details.items){
    assert.ok(item.value>0&&item.position[1]>0);
    assert.equal(mountainCaveAt(...item.position)?.id,item.region);
    const floor=walkingFloor(item.position[0],item.position[2],item.position[1]+1.1);
    assert.ok(Math.abs(floor-(item.region==='ochre-mountain'?10:14))<.2);
    assert.ok(density(item.position[0],floor-.25,item.position[2])>0,'item stands over collision terrain');
    const model=details.models.get(item.id),bounds=new THREE.Box3().setFromObject(model,true);
    assert.ok(Math.abs(bounds.min.y-floor)<.001,`${item.id} model rests on the actual gallery floor`);
    assert.deepEqual(model.position.toArray(),item.position,'interaction anchor remains unchanged');
    const saved=JSON.parse(JSON.stringify({collected:[item.id]}));
    details.update(1,new THREE.PerspectiveCamera(),saved);
    assert.equal(details.models.get(item.id).visible,false);
    details.update(2,null,{collected:[]});
    assert.equal(details.models.get(item.id).visible,true);
  }
  assert.deepEqual(MOUNTAIN_CAVE_ITEMS.map(item=>item.position),positions,'grounding does not move collectible descriptors');
  for(const painting of details.paintings){
    for(const mesh of painting.children){
      const p=mesh.geometry.attributes.position;
      for(let i=0;i<p.count;i+=Math.max(1,Math.floor(p.count/12))){
        assert.ok(density(p.getX(i),p.getY(i),p.getZ(i))<.08,'pigment is exposed on the real weathered interior');
      }
    }
  }
});
