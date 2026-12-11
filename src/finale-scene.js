import * as THREE from 'three';
import { createHeartModel, createDiverEcho } from './mystery-models.js';
import { gearGeometry } from './treasure-models.js';
import { createCatastropheScenes } from './catastrophe-scenes.js';

export function createFinaleScene(m){
  const catastrophes=createCatastropheScenes(m);
  const scene=new THREE.Scene();scene.background=new THREE.Color('#06191e');scene.fog=new THREE.FogExp2('#06191e',.025);
  scene.add(new THREE.HemisphereLight('#a2d8d8','#13272c',2.4));
  const key=new THREE.PointLight('#9ce1ef',90,70,1.4);key.position.set(1,4,8);scene.add(key);
  const camera=new THREE.PerspectiveCamera(54,1,.1,200),sets=new Map();
  function group(id){const root=new THREE.Group();scene.add(root);sets.set(id,root);return root;}
  function box(root,size,p,color='#557477'){
    const o=new THREE.Mesh(new THREE.BoxGeometry(...size),m.organic(color,{metalness:.4,roughness:.65}));o.position.set(...p);root.add(o);return o;
  }
  const heart=createHeartModel(m);group('voice').add(heart);
  const mirror=group('reflection'),echo=createDiverEcho(m);echo.scale.setScalar(2);echo.position.z=-1;mirror.add(echo);
  const glass=new THREE.Mesh(new THREE.PlaneGeometry(10,9),new THREE.MeshPhysicalMaterial({color:'#7aabb1',transparent:true,opacity:.18,roughness:.15,metalness:.6,depthWrite:false}));glass.position.z=1;mirror.add(glass);
  for(const x of[-5,5])box(mirror,[.3,10,.5],[x,0,1]);for(const y of[-4.5,4.5])box(mirror,[10,.3,.5],[0,y,1]);
  const containment=group('containment'),vessel=new THREE.Group();containment.add(vessel);
  const lake=new THREE.Mesh(new THREE.SphereGeometry(5,48,32),new THREE.MeshStandardMaterial({color:'#336e77',metalness:.5,roughness:.3}));lake.scale.set(1,.55,1);vessel.add(lake);
  const surface=new THREE.Mesh(new THREE.CircleGeometry(4.9,64),new THREE.MeshStandardMaterial({color:'#528e8e',metalness:.35,roughness:.22}));
  surface.rotation.x=-Math.PI/2;surface.position.y=2;vessel.add(surface);
  const shore=new THREE.Mesh(new THREE.TorusGeometry(4.9,.35,12,64),m.stone);shore.rotation.x=Math.PI/2;shore.position.y=2;vessel.add(shore);
  for(let i=0;i<16;i++){
    const a=i/16*Math.PI*2;
    const hill=new THREE.Mesh(new THREE.SphereGeometry(1,16,12),m.stone);
    hill.position.set(Math.cos(a)*4.8,2,Math.sin(a)*4.8);hill.scale.set(.5,.4+Math.sin(i*2.7)*.25,.5);vessel.add(hill);
  }
  for(let i=0;i<9;i++){
    const ring=new THREE.Mesh(new THREE.TorusGeometry(5.3,.14,10,64),m.metal);ring.rotation.y=i*Math.PI/9;vessel.add(ring);
  }
  const captive=createHeartModel(m);captive.scale.setScalar(.45);captive.position.y=-4.5;vessel.add(captive);
  const shutters=[box(containment,[6,13,.4],[-8,0,6]),box(containment,[6,13,.4],[8,0,6])];
  const rewind=group('rewind'),gears=[];
  for(let i=0;i<7;i++){
    const gear=new THREE.Mesh(gearGeometry(1.4,24+i*2,.24),i%2?m.brass:m.metal);
    gear.rotation.x=Math.PI/2;gear.position.set((i%3-1)*2.65,(Math.floor(i/3)-1)*2.6,-i*.17);
    rewind.add(gear);gears.push(gear);
  }
  const grains=new THREE.Group();rewind.add(grains);
  for(let i=0;i<90;i++)box(grains,[.035,.035,.035],[Math.sin(i*12.7)*7,Math.cos(i*4.9)*5,Math.sin(i*8.3)*3],'#b3c5a5');
  const invitation=group('invitation');
  for(let i=0;i<23;i++){
    const plank=new THREE.Mesh(new THREE.BoxGeometry(9,.16,.56),m.wood);plank.position.set(0,-2.8,7-i*.59);invitation.add(plank);
  }
  for(const x of[-4.3,4.3])for(const z of[-5,0,5]){
    const post=new THREE.Mesh(new THREE.CylinderGeometry(.14,.19,3,16),m.darkWood);post.position.set(x,-2.7,z);invitation.add(post);
    box(invitation,[.1,.12,4.7],[x,-1.4,z+2],'#6b674f');
  }
  for(let y=-2.5;y<2.1;y+=.28){
    for(const x of[-3.4,3.4]){const wall=new THREE.Mesh(new THREE.BoxGeometry(.2,.25,5.3),m.wood);wall.position.set(x,y,-5);invitation.add(wall);}
    for(const x of[-2.2,2.2]){const wall=new THREE.Mesh(new THREE.BoxGeometry(2.4,.25,.2),m.wood);wall.position.set(x,y,-2.4);invitation.add(wall);}
  }
  box(invitation,[1.5,2.7,.3],[0,-1,-2.5],'#1b2c2d');
  for(const x of[-2.2,2.2]){
    box(invitation,[1.1,1.3,.23],[x,.4,-2.2],'#99b6a3');
    box(invitation,[.08,1.4,.27],[x,.4,-2.15],'#273e36');
    box(invitation,[1.2,.08,.27],[x,.4,-2.15],'#273e36');
  }
  for(const side of[-1,1]){
    const roof=box(invitation,[4.1,.2,6.6],[side*1.7,2.6,-4.8],'#243e39');roof.rotation.z=-side*.38;
  }
  const bulb=new THREE.Mesh(new THREE.SphereGeometry(.16,20,16),new THREE.MeshStandardMaterial({color:'#ffe5a0',emissive:'#ffbc4c',emissiveIntensity:3}));bulb.position.set(1,-1.8,0);invitation.add(bulb);
  const lanternLight=new THREE.PointLight('#ffd395',8,9,1.5);lanternLight.position.copy(bulb.position);invitation.add(lanternLight);
  for(const y of[-2.1,-1.5]){
    const cap=new THREE.Mesh(new THREE.CylinderGeometry(.25,.3,.1,24),m.metal);cap.position.set(1,y,0);invitation.add(cap);
  }
  for(let i=0;i<6;i++){
    const a=i/6*Math.PI*2;
    const cage=new THREE.Mesh(new THREE.CylinderGeometry(.018,.018,.6,8),m.brass);cage.position.set(1+Math.cos(a)*.23,-1.8,Math.sin(a)*.23);invitation.add(cage);
  }
  const shadow=new THREE.Mesh(new THREE.SphereGeometry(1,32,16),new THREE.MeshBasicMaterial({color:'#020b10'}));shadow.scale.set(11,.8,2);shadow.position.set(0,4,-3);invitation.add(shadow);
  return {
    render(renderer,id,progress,reduced,rebirths=0){
      if(catastrophes.render(renderer,id,progress,reduced))return;
      for(const [key,root]of sets)root.visible=key===id;
      const t=progress,p=reduced?.45:t;
      camera.aspect=renderer.domElement.clientWidth/renderer.domElement.clientHeight;camera.updateProjectionMatrix();
      camera.position.set(0,0,15);camera.lookAt(0,0,0);
      if(id==='voice'){
        camera.position.z=15-p*10;camera.lookAt(0,0,1);
        heart.userData.iris.rotation.z=p*.22;heart.userData.iris.scale.setScalar(1+Math.sin(p*8)*.04);
        key.intensity=(reduced?70:55+(Math.sin(t*35)>0?45:0))+Math.min(rebirths,10);
      }else if(id==='reflection'){
        echo.rotation.y=Math.max(0,p-.4)*Math.PI*2;echo.position.x=Math.max(0,p-.55)*10;
        echo.position.y=Math.sin(p*9)*.3;camera.position.x=reduced?0:Math.sin(p*4)*1.2;
      }else if(id==='containment'){
        camera.position.set(0,4,12+p*15);camera.lookAt(0,-1,0);vessel.rotation.y=p*.8;
        shutters.forEach((s,i)=>s.position.x=(i?1:-1)*(8-Math.max(0,p-.65)*14));
      }else if(id==='rewind'){
        gears.forEach((g,i)=>g.rotation.y=(i%2?1:-1)*p*18);
        grains.position.y=(p*12)%8-4;camera.rotation.z=reduced?0:Math.sin(p*3)*.08;
      }else{
        camera.position.set(0,1,13);camera.lookAt(0,0,-4);
        shadow.position.x=reduced?0:20-p*40;bulb.material.emissiveIntensity=reduced?2:Math.sin(t*40)>0?4:.15;
        lanternLight.intensity=reduced?8:Math.sin(t*40)>0?12:1;
      }
      if(id!=='voice')key.intensity=90;
      renderer.toneMappingExposure=1.35;renderer.render(scene,camera);
    },
  };
}
