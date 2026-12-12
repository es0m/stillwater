import * as THREE from 'three';
import { RESEARCH_STATION } from './research.js';
import { CHALLENGE_ZONES } from './challenges.js';

export function createResearchVisuals(scene,camera,materials,research,challenges){
  const metal=new THREE.MeshStandardMaterial({color:'#78bdb5',metalness:.55,roughness:.48});
  const dark=new THREE.MeshStandardMaterial({color:'#19383e',roughness:.8});
  const cyan=new THREE.MeshStandardMaterial({color:'#91e7dd',emissive:'#24796d',emissiveIntensity:.3,roughness:.6});
  const mesh=(parent,g,m,p=[0,0,0])=>{const o=new THREE.Mesh(g,m);o.position.set(...p);parent.add(o);return o;};
  function label(text,color='#dce7a1',width=3){
    const canvas=document.createElement('canvas');canvas.width=768;canvas.height=128;
    const ctx=canvas.getContext('2d');ctx.fillStyle='#102b2bdd';ctx.fillRect(0,0,768,128);
    ctx.strokeStyle=color;ctx.lineWidth=4;ctx.strokeRect(4,4,760,120);
    ctx.fillStyle=color;ctx.font='bold 34px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(text,384,64,730);
    const sprite=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(canvas),depthWrite:false}));
    sprite.scale.set(width,width/6,1);return sprite;
  }
  const station=new THREE.Group();station.position.set(...RESEARCH_STATION.position);scene.add(station);station.name='live-specimen-retrieval-station';
  mesh(station,new THREE.BoxGeometry(2.2,1.3,1.4),materials.wood,[0,.65,0]);
  mesh(station,new THREE.BoxGeometry(2.4,.15,1.6),metal,[0,1.35,0]);
  for(const x of[-.7,0,.7]){
    mesh(station,new THREE.CylinderGeometry(.22,.22,.85,20),cyan,[x,1.85,0]);
    mesh(station,new THREE.TorusGeometry(.23,.04,8,24),metal,[x,2.28,0]).rotation.x=Math.PI/2;
  }
  const sign=label('LIVE SPECIMEN RETRIEVAL / G');sign.position.set(0,2.9,0);station.add(sign);
  const kit=new THREE.Group();camera.add(kit);scene.add(camera);
  const tools={};
  for(const id of['capture-net','stun-trident','tether-harpoon']){
    const root=new THREE.Group();root.position.set(.4,-.33,-.75);kit.add(root);tools[id]=root;
    mesh(root,new THREE.CylinderGeometry(.023,.03,.95,12),metal,[0,0,-.12]).rotation.x=Math.PI/2;
    mesh(root,new THREE.CylinderGeometry(.04,.04,.2,12),dark,[0,0,.24]).rotation.x=Math.PI/2;
    if(id==='capture-net'){
      mesh(root,new THREE.TorusGeometry(.22,.02,8,40),metal,[0,0,-.6]);
      const points=[];
      for(let i=-3;i<=3;i++){
        const x=i*.055,r=Math.sqrt(.22**2-x*x);
        points.push(new THREE.Vector3(x,-r,-.6),new THREE.Vector3(x,r,-.6),new THREE.Vector3(-r,x,-.6),new THREE.Vector3(r,x,-.6));
      }
      root.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(points),new THREE.LineBasicMaterial({color:'#a9e3ca',transparent:true,opacity:.65})));
    }else if(id==='stun-trident'){
      mesh(root,new THREE.BoxGeometry(.24,.03,.035),metal,[0,0,-.55]);
      for(const x of[-.1,0,.1]){
        mesh(root,new THREE.CylinderGeometry(.018,.018,.22,10),metal,[x,0,-.66]).rotation.x=Math.PI/2;
        mesh(root,new THREE.SphereGeometry(.035,12,8),cyan,[x,0,-.78]);
      }
    }else{
      mesh(root,new THREE.CylinderGeometry(.065,.065,.58,16),dark,[0,0,-.45]).rotation.x=Math.PI/2;
      mesh(root,new THREE.SphereGeometry(.06,16,10),cyan,[0,0,-.75]);
      mesh(root,new THREE.TorusGeometry(.09,.02,8,20),metal,[.09,.02,-.25]).rotation.y=Math.PI/2;
    }
  }
  const scooter=new THREE.Group();kit.add(scooter);scooter.position.set(0,-.48,-1);
  mesh(scooter,new THREE.SphereGeometry(.25,24,16),metal).scale.set(1,1,2.2);
  mesh(scooter,new THREE.TorusGeometry(.23,.035,8,28),dark,[0,0,.45]);
  for(const x of[-.4,.4]){
    mesh(scooter,new THREE.CylinderGeometry(.03,.03,.35,12),dark,[x,0,.12]).rotation.z=Math.PI/2;
    mesh(scooter,new THREE.SphereGeometry(.05,12,8),cyan,[x,0,.2]);
  }
  const propeller=mesh(scooter,new THREE.BoxGeometry(.37,.04,.04),dark,[0,0,.46]);
  const pulse=new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(),new THREE.Vector3()]),new THREE.LineBasicMaterial({color:'#b0fff4',transparent:true,opacity:.8}));
  scene.add(pulse);pulse.visible=false;
  const zones=CHALLENGE_ZONES.map((z,index)=>{
    const anchor=new THREE.Group();anchor.position.set(...z.anchor);scene.add(anchor);
    mesh(anchor,new THREE.TorusGeometry(1.1,.12,8,32),metal);
    const sign=label(`Z${index+1} / ${z.name.toUpperCase()} / E`,'#e4ce8a',5);sign.position.y=2;anchor.add(sign);
    const points=z.points.map((p,i)=>{
      const root=new THREE.Group();root.position.set(...p);scene.add(root);
      const tint=z.mode==='interact'?['#72bde8','#efc581','#91d5b8','#c6a9ec'][i]:'#91e7dd';
      const ring=mesh(root,new THREE.TorusGeometry(1.8,.07,8,40),new THREE.MeshStandardMaterial({color:tint,emissive:tint,emissiveIntensity:.12,roughness:.65}));
      const number=label(z.mode==='interact'?['BLUE','AMBER','GREEN','VIOLET'][i]:`${i+1}`,'#9fe4df',2);
      number.position.y=2.3;root.add(number);
      return {root,ring};
    });
    return {definition:z,anchor,points};
  });
  const cargoMeshes=new Map(),tmp=new THREE.Vector3(),look=new THREE.Vector3();
  return {station,
    update(time,dt,env){
      kit.visible=env.diver&&camera.position.y<.3;
      const powered=research.movement(camera.position.y<.3).powered;
      scooter.visible=powered;
      propeller.rotation.z=time*20;
      for(const [id,root]of Object.entries(tools))root.visible=!powered&&env.state.research.tool===id&&env.state.owned.includes(id);
      pulse.visible=!!research.effect&&env.diver;
      if(pulse.visible){
        const a=pulse.geometry.attributes.position;
        a.setXYZ(0,...research.effect.origin);a.setXYZ(1,...research.effect.target);a.needsUpdate=true;pulse.geometry.computeBoundingSphere();
      }
      for(const zone of zones){
        zone.anchor.visible=camera.position.distanceToSquared(zone.anchor.position)<85**2;
        const active=challenges.active?.id===zone.definition.id,next=challenges.point();
        zone.points.forEach(({root,ring},i)=>{
          root.visible=camera.position.distanceToSquared(root.position)<65**2;
          ring.rotation.y=time*.2;
          root.scale.setScalar(active&&next&&root.position.distanceToSquared(tmp.set(...next))<.01?1.12:1);
          if(!active)root.visible=root.visible&&i===0;
        });
      }
      for(const [id,entry]of cargoMeshes)if(!research.cargo.some(a=>a.id===id)){scene.remove(entry.root);entry.net.geometry.dispose();entry.net.material.dispose();cargoMeshes.delete(id);}
      camera.getWorldDirection(look);
      research.cargo.forEach((actor,i)=>{
        let entry=cargoMeshes.get(actor.id);
        if(!entry){
          const root=new THREE.Group(),radius=actor.definition.large?2:.55;
          const net=mesh(root,new THREE.SphereGeometry(radius,16,12),new THREE.MeshBasicMaterial({color:'#7ad2bd',wireframe:true,transparent:true,opacity:.22}));
          if(actor.model){
            const animal=actor.model.clone(true);animal.visible=true;
            animal.position.set(0,0,0);animal.rotation.set(0,0,.15);
            animal.scale.multiplyScalar(actor.definition.large?.38:.5);root.add(animal);
          }
          root.position.copy(camera.position).addScaledVector(look,-(actor.definition.large?4:2.2));
          scene.add(root);entry={root,net};cargoMeshes.set(actor.id,entry);
        }
        tmp.copy(camera.position).addScaledVector(look,-(actor.definition.large?4:2.2));tmp.y-=actor.definition.large?.4:.8;tmp.x+=(i-1)*.8;
        entry.root.position.lerp(tmp,1-Math.exp(-dt*3));entry.root.rotation.y=camera.rotation.y;
        entry.root.visible=env.diver;
      });
    }};
}
