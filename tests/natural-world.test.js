import {test} from 'node:test';
import assert from 'node:assert/strict';
import {iceFormationGeometry,caveFormationGeometry} from '../src/natural-geometry.js';
import {AZURE_EYE,CAVES,floorHeight,density,reliefHeight} from '../src/world-data.js';
import {mountainGeometry} from '../src/asset-geometry.js';

test('Azure Eye joins mainland through a continuous shallow platform without filling the shaft or arch',()=>{
  const [a,b]=AZURE_EYE.shelf;
  for(let i=0;i<=40;i++){
    const t=i/40,x=a[0]+(b[0]-a[0])*t,z=a[1]+(b[1]-a[1])*t,y=floorHeight(x,z);
    assert.ok(y>=-.7,`shelf disconnected at ${x},${z}: ${y}`);
    assert.ok(density(x,y-.8,z)>0,'platform is real collision terrain');
  }
  assert.ok(floorHeight(...b)>3,'platform meets dry mainland');
  assert.ok(density(AZURE_EYE.center[0],-20,AZURE_EYE.center[2])<0,'shaft remains open');
  for(let x=AZURE_EYE.arch[0][0];x<=AZURE_EYE.arch[1][0];x++)assert.ok(density(x,-11,80)<-1,'eastern underwater arch stays connected');
});

test('seeded displacement map is periodic and changes real terrain, not just its color',()=>{
  const values=[];
  for(let x=-300;x<300;x+=13){
    const h=reliefHeight(x,x*.37);values.push(h);
    assert.ok(Number.isFinite(h)&&h>=0&&h<=1);
    assert.ok(Math.abs(h-reliefHeight(x+192,x*.37))<1e-6);
  }
  assert.ok(Math.max(...values)-Math.min(...values)>.25);
  const mountain=mountainGeometry();
  assert.ok(mountain.attributes.position.count>25000,'ridges have enough subdivisions for actual displacement');
  assert.ok(mountain.index.array instanceof Uint16Array);
  mountain.dispose();
});

test('ice clusters and flowstone have grounded detailed, finite, independently seeded surfaces',()=>{
  for(const create of[iceFormationGeometry,caveFormationGeometry]){
    const a=create(713),b=create(714),p=a.attributes.position,n=a.attributes.normal;
    a.computeBoundingBox();
    assert.ok(Math.abs(a.boundingBox.min.y)<1e-6);
    assert.ok(p.count>300,'formations are not single low-sided cones');
    assert.notDeepEqual(p.array,b.attributes.position.array);
    for(let i=0;i<p.count;i++){
      assert.ok(Number.isFinite(p.getX(i)+p.getY(i)+p.getZ(i)));
      assert.ok(Math.abs(Math.hypot(n.getX(i),n.getY(i),n.getZ(i))-1)<1e-5);
    }
    a.dispose();b.dispose();
  }
});

test('Cathedral erosion cuts silhouette gullies and real multi-meter bedding ledges',()=>{
  const c=CAVES.find(c=>c.id==='cathedral'),rotation=.86**2+.51**2;
  const point=(u,y,v)=>[c.center[0]+(u*.86-v*.51)/rotation,y,c.center[2]+(v*.86+u*.51)/rotation];
  const rock=(u,y,v)=>density(...point(u,y,v),-150);
  const top=(u,v)=>{
    for(let y=22;y>=-15;y-=.25)if(rock(u,y,v)>0)return y;
    assert.fail(`missing outcrop at ${u},${v}`);
  };
  for(const [u,v,left,right]of[[14,-20,8,18],[-10,20,-14,-6]]){
    const gully=top(u,v);
    assert.ok(top(left,v)>gully+4,'one shoulder stands above the eroded joint');
    assert.ok(top(right,v)>gully+4,'the other shoulder survives beside the joint');
  }
  let ledges=0,previous;
  for(let y=-10;y<=8;y+=2){
    let edge=0;
    for(let u=0;u<=45;u+=.5)if(rock(u,y,-10)>0)edge=u;
    if(previous!==undefined&&edge>previous+1)ledges++;
    previous=edge;
  }
  assert.ok(ledges>=2,'bedding creates repeated real shelves, not a smooth ellipsoid or bump texture');
});

test('weathered Cathedral retains its chamber, entrance clearance, roof and open skylight',()=>{
  const c=CAVES.find(c=>c.id==='cathedral');
  for(let x=-.6;x<=.6;x+=.3)for(let y=-.6;y<=.6;y+=.3)for(let z=-.6;z<=.6;z+=.3){
    if(Math.hypot(x,y,z)>.8)continue;
    assert.ok(density(...c.center.map((v,i)=>v+[x,y,z][i]*c.radius[i]))<-1,'inner chamber remains navigable');
  }
  for(let i=0;i<=24;i++){
    const t=i/24,p=c.entrance.map((v,a)=>v+(c.exit[a]-v)*t);
    for(const offset of[[0,0,0],[0,3,0],[0,-3,0],[0,0,3],[0,0,-3]]){
      assert.ok(density(...p.map((v,a)=>v+offset[a]))<-2,'entrance keeps diver-width clearance');
    }
    const y=c.center[1]+(25-c.center[1])*t;
    assert.ok(density(c.center[0]-4*t,y,c.center[2]-3*t)<-2,'skylight stays open');
  }
  for(let i=0;i<16;i++){
    const angle=i/16*Math.PI*2;
    assert.ok(density(c.center[0]+Math.cos(angle)*11,0,c.center[2]+Math.sin(angle)*11)>1,'roof shell surrounds the skylight');
  }
});
