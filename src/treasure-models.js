import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { shellGeometry, erodedBlockGeometry } from './asset-geometry.js';

const TAU=Math.PI*2;
function builder(){
  const root=new THREE.Group();
  function add(geometry,material,p=[0,0,0],rotation=[0,0,0],scale=[1,1,1]){
    const mesh=new THREE.Mesh(geometry,material);mesh.position.set(...p);mesh.rotation.set(...rotation);mesh.scale.set(...scale);root.add(mesh);return mesh;
  }
  const box=(size,m,p,rotation)=>add(new THREE.BoxGeometry(...size),m,p,rotation);
  const ring=(r,t,m,p,rotation)=>add(new THREE.TorusGeometry(r,t,8,48),m,p,rotation);
  function finish(size=1.8){
    root.updateMatrixWorld(true);
    const bounds=new THREE.Box3().setFromObject(root,true),extent=bounds.getSize(new THREE.Vector3()),factor=size/Math.max(extent.x,extent.y,extent.z);
    const offset=new THREE.Vector3(-(bounds.min.x+bounds.max.x)/2,-bounds.min.y,-(bounds.min.z+bounds.max.z)/2);
    const batches=new Map(),output=new THREE.Group();
    for(const child of root.children){
      let geometry=child.geometry.clone().applyMatrix4(child.matrixWorld).translate(...offset.toArray()).scale(factor,factor,factor).translate(0,-1.4,0);
      if(geometry.index)geometry=geometry.toNonIndexed();
      if(!batches.has(child.material))batches.set(child.material,[]);
      batches.get(child.material).push(geometry);
      child.geometry.dispose();
    }
    for(const [material,geometries]of batches){output.add(new THREE.Mesh(mergeGeometries(geometries),material));geometries.forEach(g=>g.dispose());}
    return output;
  }
  return{root,add,box,ring,finish};
}
export function gearGeometry(radius=.6,teeth=24,thickness=.12,openSpokes=true){
  const shape=new THREE.Shape();
  const pitch=radius*.93,base=pitch*Math.cos(Math.PI/9),root=radius*.82,step=TAU/teeth,half=Math.PI/(teeth*2);
  const involute=r=>{const a=Math.acos(Math.min(1,base/r));return Math.tan(a)-a;},atPitch=involute(pitch);
  for(let tooth=0;tooth<teeth;tooth++){
    const center=tooth*step,outline=[[-step*.49,root],[-half-atPitch,root]];
    for(let i=0;i<=4;i++){const r=base+(radius-base)*i/4;outline.push([-half-atPitch+involute(r),r]);}
    for(let i=4;i>=0;i--){const r=base+(radius-base)*i/4;outline.push([half+atPitch-involute(r),r]);}
    outline.push([half+atPitch,root],[step*.49,root]);
    for(const [offset,r]of outline){const a=center+offset,x=Math.cos(a)*r,y=Math.sin(a)*r;if(!tooth&&offset===outline[0][0])shape.moveTo(x,y);else shape.lineTo(x,y);}
  }
  shape.closePath();
  const hole=new THREE.Path();hole.absarc(0,0,radius*.19,0,TAU,true);shape.holes.push(hole);
  if(openSpokes)for(let i=0;i<6;i++){
    const a=i/6*TAU+.36*TAU/6,b=i/6*TAU-.36*TAU/6,window=new THREE.Path();
    window.moveTo(Math.cos(a)*radius*.7,Math.sin(a)*radius*.7);
    window.absarc(0,0,radius*.7,a,b,true);window.lineTo(Math.cos(b)*radius*.29,Math.sin(b)*radius*.29);
    window.absarc(0,0,radius*.29,b,a,false);window.closePath();shape.holes.push(window);
  }
  return new THREE.ExtrudeGeometry(shape,{depth:thickness,bevelEnabled:true,bevelSegments:1,steps:1,bevelSize:radius*.012,bevelThickness:radius*.012,curveSegments:16}).rotateX(-Math.PI/2);
}
export function createRelicModel(relic,m,low=false){
  const b=builder(),metal=m.brass,stone=(relic.kind==='amphora'?m.ceramic:m.marble)||m.stone,black=m.ink||m.darkWood,segments=low?12:40;
  const sphere=(r,material,p,scale=[1,1,1])=>b.add(new THREE.SphereGeometry(r,segments,low?8:20),material,p,[0,0,0],scale);
  const disc=(r,h,material,p=[0,0,0])=>b.add(new THREE.CylinderGeometry(r,r,h,segments),material,p);
  switch(relic.kind){
    case'watch':case'compass':{
      disc(.64,.16,metal);disc(.55,.025,stone,[0,.1,0]);
      b.ring(.59,.045,metal,[0,.13,0],[Math.PI/2,0,0]);
      const count=low?4:12;
      for(let i=0;i<count;i++){const a=i/count*TAU;b.box([.025,.025,.085],black,[Math.sin(a)*.45,.12,Math.cos(a)*.45],[0,a,0]);}
      b.box([.035,.035,.68],black,[0,.14,0],[0,relic.kind==='watch'?.6:1,0]);
      b.box([.035,.035,.36],metal,[.12,.16,0],[0,-.8,0]);
      if(!low){
        for(let i=0;i<48;i++){const a=i/48*TAU;b.box([.022,.08,.028],metal,[Math.cos(a)*.64,.015,Math.sin(a)*.64],[0,-a,0]);}
        if(relic.kind==='compass')for(let i=0;i<8;i++){const a=i/8*TAU;b.add(new THREE.ConeGeometry(.055,i%2?.21:.35,3),i%2?metal:black,[Math.sin(a)*.2,.125,Math.cos(a)*.2],[Math.PI/2,a,0],[1,.8,.18]);}
        else{disc(.13,.01,black,[-.2,.12,.17]);b.ring(.14,.012,metal,[-.2,.13,.17],[Math.PI/2,0,0]);}
        disc(.035,.025,metal,[0,.18,0]);
      }
      if(relic.kind==='watch'){b.ring(.16,.045,metal,[0,0,-.8],[Math.PI/2,0,0]);disc(.07,.12,metal,[0,0,-.65]);}
      break;
    }
    case'amphora':{
      b.add(new THREE.LatheGeometry([[0,0],[.28,0],[.36,.1],[.55,.6],[.48,1],[.2,1.3],[.19,1.6],[.3,1.65],[.3,1.75],[.15,1.75],[.15,1.45]].map(p=>new THREE.Vector2(...p)),segments),stone);
      for(const sign of[-1,1])b.add(new THREE.TorusGeometry(.35,.07,8,segments,Math.PI*1.35),metal,[sign*.38,1.2,0],[0,0,sign*.55],[.7,1,1]);
      b.ring(.49,.035,metal,[0,.95,0],[Math.PI/2,0,0]);break;
    }
    case'helmet':{
      b.add(new THREE.SphereGeometry(.65,segments,low?8:20,0,TAU,0,Math.PI*.6),metal,[0,.5,0]);
      b.ring(.62,.06,metal,[0,.3,0],[Math.PI/2,0,0]);
      for(const sign of[-1,1])b.box([.16,.65,.3],metal,[sign*.5,.1,.25],[0,0,sign*.2]);
      b.box([.09,.5,.75],black,[0,1.05,0]);b.box([.1,.55,.12],metal,[0,.15,.6]);break;
    }
    case'crown':{
      b.add(new THREE.CylinderGeometry(.7,.6,.3,segments,1,true),metal);
      for(let i=0;i<8;i++){const a=i/8*TAU;b.add(new THREE.ConeGeometry(.15,.55,6),metal,[Math.cos(a)*.65,.35,Math.sin(a)*.65]);sphere(.075,stone,[Math.cos(a)*.65,.62,Math.sin(a)*.65]);}
      break;
    }
    case'necklace':{
      const n=low?9:24;
      for(let i=0;i<n;i++){const a=i/n*TAU;b.ring(.085,.025,metal,[Math.cos(a)*.5,.04,Math.sin(a)*.7],[Math.PI/2,i%2*.8,0]);}
      b.ring(.2,.07,metal,[0,.03,.87],[Math.PI/2,0,0]);sphere(.16,stone,[0,.06,.87],[.75,.4,1]);break;
    }
    case'tablet':case'fossil':{
      if(low)b.box([1.25,.18,1.5],stone);
      else b.add(erodedBlockGeometry(relic.kind==='tablet'?13:27,5),stone,[0,0,0],[0,0,0],[1.25,.18,1.5]);
      if(relic.kind==='tablet')for(let i=0;i<6;i++)b.box([.7-i%3*.15,.025,.025],metal,[-.1,.11,-.5+i*.18]);
      else{
        const points=[];for(let i=0;i<80;i++){const a=i/79*TAU*2.7,r=.035+i/79*.48;points.push(new THREE.Vector3(Math.cos(a)*r,.12,Math.sin(a)*r));}
        b.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points),low?30:100,.045,6,false),metal);
        if(!low)for(let i=12;i<70;i+=2){
          const a=i/79*TAU*2.7,r=.035+i/79*.48;
          b.box([.016,.025,.11],black,[Math.cos(a)*r,.16,Math.sin(a)*r],[0,Math.PI/2-a,0]);
        }
      }break;
    }
    case'shell':{
      b.add(shellGeometry(low?36:112,low?8:16),stone);
      sphere(.075,metal,[.68,.24,0]);break;
    }
    case'flower':{
      sphere(.15,metal,[0,.2,0]);
      for(let i=0;i<6;i++){const a=i/6*TAU;b.add(new THREE.OctahedronGeometry(.45,low?0:1),stone,[Math.cos(a)*.35,.15,Math.sin(a)*.35],[0,-a,Math.PI/2],[.4,1,.25]);}
      break;
    }
    case'sextant':{
      b.add(new THREE.TorusGeometry(.75,.06,8,segments,Math.PI*.65),metal,[0,.08,0],[Math.PI/2,0,0]);
      for(const a of[0,Math.PI*.65])b.box([.065,.08,.8],metal,[Math.sin(a)*.35,.07,Math.cos(a)*.35],[0,a,0]);
      b.box([.11,.12,1.3],black,[.15,.18,.15],[0,.65,0]);sphere(.13,metal,[0,.2,0]);break;
    }
    default:{
      b.box([1,.65,.8],metal);disc(.25,.05,stone,[0,.36,0]);
      b.box([.03,.04,.3],black,[0,.4,0],[0,.8,0]);
      for(const x of[-.4,.4])for(const z of[-.3,.3])sphere(.045,black,[x,.34,z]);
      b.ring(.2,.04,black,[0,.3,-.48],[0,0,0]);
    }
  }
  return b.finish(relic.kind==='amphora'?2.1:1.75);
}
export function createPartModel(part,m,low=false){
  const b=builder(),metal=m.brass,dark=m.metal,kind=part.kind;
  if(kind.includes('gear')){
    b.add(gearGeometry(.64,low?12:kind==='idler-gear'?18:28,.1,!low),metal);
    b.ring(.14,.035,dark,[0,.13,0],[Math.PI/2,0,0]);
    if(!low)for(let i=0;i<12;i++){const a=i/12*TAU;b.box([.015,.014,.045],dark,[Math.sin(a)*.49,.12,Math.cos(a)*.49],[0,a,0]);}
    if(kind==='crown-gear')for(let i=0;i<12;i++){const a=i/12*TAU;b.box([.08,.16,.08],metal,[Math.cos(a)*.53,.2,Math.sin(a)*.53]);}
  }else if(kind==='dial'||kind==='plate'){
    b.add(new THREE.CylinderGeometry(.7,.7,.08,low?12:48,1,false,.1,Math.PI*1.32),metal);
    for(let i=0;i<9;i++){const a=.2+i*.4;b.box([.02,.025,.13],dark,[Math.sin(a)*.54,.06,Math.cos(a)*.54],[0,a,0]);}
    if(kind==='plate')for(const x of[-.3,.3])b.ring(.1,.035,dark,[x,.075,.05],[Math.PI/2,0,0]);
  }else if(kind==='ring'){
    b.ring(.58,.095,metal,[0,0,0],[Math.PI/2,0,0]);
    for(let i=0;i<16;i++){const a=i/16*TAU;b.box([.035,.03,.09],dark,[Math.sin(a)*.57,.1,Math.cos(a)*.57],[0,a,0]);}
  }else if(kind==='pointer'){
    b.box([.07,.06,1.5],metal);b.add(new THREE.ConeGeometry(.16,.4,3),metal,[0,0,.7],[Math.PI/2,0,0]);b.ring(.16,.06,dark,[0,.04,-.35],[Math.PI/2,0,0]);
  }else if(kind==='axle'){
    b.add(new THREE.CylinderGeometry(.085,.085,1.4,16),metal,[0,.1,0],[Math.PI/2,0,0]);
    for(const z of[-.4,.4])b.add(new THREE.CylinderGeometry(.2,.2,.13,20),dark,[0,.1,z],[Math.PI/2,0,0]);
  }else{
    b.box([1.3,.14,.3],metal);
    for(const x of[-.5,.5])b.ring(.16,.055,dark,[x,.09,0],[Math.PI/2,0,0]);
    if(kind==='crank')b.add(new THREE.CylinderGeometry(.09,.09,.5,16),dark,[.5,.3,0]);
    else b.box([.15,.1,.7],metal,[0,.12,.15]);
  }
  return b.finish(1.55);
}
export function createRestoredMechanism(m){
  const root=new THREE.Group();
  const plate=new THREE.Mesh(new THREE.BoxGeometry(1.6,.09,1.4),m.metal);root.add(plate);
  for(const [x,z,r]of[[-.36,-.18,.4],[.32,.08,.29],[-.04,.47,.23]]){
    const gear=new THREE.Mesh(gearGeometry(r,Math.round(r*60),.055),m.brass);gear.position.set(x,.07,z);root.add(gear);
  }
  const dial=new THREE.Mesh(new THREE.TorusGeometry(.62,.018,6,48),m.brass);dial.rotation.x=Math.PI/2;dial.position.y=.2;root.add(dial);
  const hand=new THREE.Mesh(new THREE.BoxGeometry(.035,.025,1.1),m.stone);hand.position.y=.23;hand.rotation.y=.6;root.add(hand);
  return root;
}
