import * as THREE from 'three';
import { density, supportBelow } from './world-data.js';
import { MOUNTAIN_CAVES, MOUNTAIN_CAVE_ITEMS } from './mountain-caves.js';

function motifLines(motif){
  if(motif==='spiral')return [Array.from({length:85},(_,i)=>{const a=i*.19,r=.1+i*.019;return [Math.cos(a)*r,Math.sin(a)*r];})];
  if(motif==='hands'){
    const strokes=[];
    for(const offset of [-1.4,1.4]){
      strokes.push([[-.45+offset,-.9],[-.6+offset,-.1],[-.45+offset,.45],[.4+offset,.45],[.55+offset,-.1],[.4+offset,-.9]]);
      for(let f=0;f<5;f++){const x=offset-.45+f*.23;strokes.push([[x,.25],[x-.06,.9+Math.sin(f*.7)*.4]]);}
    }
    return strokes;
  }
  const strokes=[
    [[-3,-.1],[-2.8,.8],[-1.9,1.1],[-.4,1],[1,.85],[1.7,1.3],[2.5,1.2],[3,.65],[2.1,.4],[1.3,.25],[.8,-.25],[-1,-.5],[-2.3,-.35],[-3,-.1]],
    [[-2.2,-.3],[-2.4,-1.7],[-2,-1.8]],[[-1.4,-.45],[-1.3,-1.6],[-.9,-1.65]],
    [[.4,-.35],[.65,-1.6],[1,-1.65]],[[1,.2],[1.5,-1.4],[1.9,-1.5]],
    [[-2.9,.45],[-3.4,.15],[-3.6,-.65]],
  ];
  if(motif==='deer'){
    strokes.push([[1.8,1.2],[1.5,2.1],[1,2.6]],[[1.5,2.1],[2,2.6]],[[2.2,1.2],[2.6,2.1],[3.1,2.5]],[[2.6,2.1],[2.3,2.7]]);
  }else strokes.push([[1.8,1.3],[1.4,2],[1.7,2.35]],[[2.3,1.3],[2.65,1.9],[2.4,2.2]]);
  return strokes;
}

function paintedPoint(anchor,direction,x,y){
  const side=new THREE.Vector3(direction.z,0,-direction.x);
  const start=new THREE.Vector3(...anchor).addScaledVector(side,x);start.y+=y;
  let low=0,high=0;
  for(let distance=.35;distance<=42;distance+=.35){
    const p=start.clone().addScaledVector(direction,distance);
    if(density(...p.toArray())>=0){high=distance;break;}
    low=distance;
  }
  if(!high)return null;
  for(let i=0;i<12;i++){
    const mid=(low+high)/2,p=start.clone().addScaledVector(direction,mid);
    if(density(...p.toArray())>=0)high=mid;else low=mid;
  }
  return start.addScaledVector(direction,low-.08);
}
function archaeologicalModel(item,stone,ochre,bone){
  const group=new THREE.Group();
  function add(geometry,material,p=[0,0,0],rotation=[0,0,0]){
    const mesh=new THREE.Mesh(geometry,material);mesh.position.set(...p);mesh.rotation.set(...rotation);group.add(mesh);return mesh;
  }
  if(item.id.endsWith('pigment')){
    const rock=add(new THREE.DodecahedronGeometry(.55,1),ochre);rock.scale.set(1,.55,.7);
    for(let i=0;i<4;i++)add(new THREE.SphereGeometry(.09,8,6),ochre,[.2-i*.16,-.25,.25]);
  }else if(item.id.endsWith('beads')){
    for(let i=0;i<18;i++){const a=i/18*Math.PI*2;add(new THREE.TorusGeometry(.065,.027,6,12),bone,[Math.cos(a)*.5,-.35,Math.sin(a)*.35],[Math.PI/2,0,a]);}
  }else if(item.id.endsWith('carving')){
    const points=[[0,-.35,-.65],[.07,-.2,0],[-.1,-.12,.7]].map(p=>new THREE.Vector3(...p));
    add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points),16,.12,8,false),bone);
    for(let i=0;i<3;i++)add(new THREE.ConeGeometry(.075,.5,8),bone,[.16,-.05,-.3+i*.3],[0,0,-.9]);
    for(let i=0;i<5;i++)add(new THREE.BoxGeometry(.012,.012,.12),ochre,[-.04,-.075,-.3+i*.13],[0,-.4,0]);
  }else{
    const profile=[[0,0],[.4,0],[.58,.15],[.6,.3],[.46,.3],[.35,.15],[0,.12]].map(p=>new THREE.Vector2(...p));
    add(new THREE.LatheGeometry(profile,24),stone,[0,-.55,0]);
    add(new THREE.CylinderGeometry(.28,.28,.015,24),ochre,[0,-.415,0]);
  }
  group.position.set(...item.position);
  const floor=supportBelow(item.position[0],item.position[2],item.position[1]);
  if(floor!==null){
    group.updateMatrixWorld(true);
    const bounds=new THREE.Box3().setFromObject(group,true);
    for(const child of group.children)child.position.y+=floor-bounds.min.y;
    group.updateMatrixWorld(true);
  }
  return group;
}

export function createMountainCaveDetails(scene,materials={}){
  const group=new THREE.Group();group.name='mountain-archaeology';scene.add(group);
  const ochre=new THREE.MeshStandardMaterial({color:'#a34f2d',roughness:1});
  const bone=new THREE.MeshStandardMaterial({color:'#c7b58b',roughness:1});
  const stone=materials.stone||new THREE.MeshStandardMaterial({color:'#736a5d',roughness:1});
  const paintings=[];
  for(const cave of MOUNTAIN_CAVES)for(const painting of cave.paintings){
    const root=new THREE.Group();root.name=`${cave.id}-${painting.motif}`;
    const direction=new THREE.Vector3(...painting.direction);
    for(const stroke of motifLines(painting.motif)){
      const points=[];
      for(let i=1;i<stroke.length;i++){
        const a=stroke[i-1],b=stroke[i],steps=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/.18));
        if(i===1){const p=paintedPoint(painting.position,direction,...a);if(p)points.push(p);}
        for(let j=1;j<=steps;j++){const t=j/steps,p=paintedPoint(painting.position,direction,a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t);if(p)points.push(p);}
      }
      if(points.length>1)root.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points),Math.max(4,points.length*2),.045,5,false),ochre));
    }
    group.add(root);paintings.push(root);
  }
  const models=new Map();
  for(const item of MOUNTAIN_CAVE_ITEMS){const model=archaeologicalModel(item,stone,ochre,bone);model.name=item.id;group.add(model);models.set(item.id,model);}
  return {group,items:MOUNTAIN_CAVE_ITEMS,models,paintings,
    update(time,camera,state={}){
      for(const [id,model] of models)model.visible=!(state.collected||[]).includes(id);
    }};
}
