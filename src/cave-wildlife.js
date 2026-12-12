import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CAVES, solidDensity, supportBelow, clamp } from './world-data.js';
const CRAB_HEIGHT=1.15;

export const CAVE_SPECIES = {
  moray:{name:'Moray eel',reach:3,speed:0,bounds:[2.9,.8,2.9]},
  crab:{name:'Crab',reach:3.1,speed:1.55,bounds:[2.3,.7,2.3]},
  octopus:{name:'Octopus',reach:3.4,speed:1.9,bounds:[2.6,1.8,2.6]},
};
export function wildlifeDanger(depth){
  const pressure=clamp((depth-12)/105,0,1);
  return {damage:6+pressure*20,notice:7+pressure*5,windup:1.6-pressure*.5,cooldown:4.5-pressure*1.6,speed:1+pressure*.5};
}
export function encounterDanger(body){
  const danger=wildlifeDanger(-body.home[1]);
  return {...danger,damage:danger.damage*(body.role==='juvenile'?.32:body.role==='terminal'?1.35:1),
    notice:danger.notice*(body.role==='juvenile'?.7:body.role==='terminal'?1.35:1),
    windup:danger.windup*(body.role==='terminal'?1.4:1)};
}
export function createCaveEncounters({caves=CAVES.filter(c=>c.cliff),field=solidDensity,ground=supportBelow}={}){
  const members=[];
  for(const cave of caves){
    const roster=cave.system?[
      {species:'moray',role:'juvenile',scale:.44,center:cave.center,offset:[-3,1,-2]},
      {species:'crab',role:'juvenile',scale:.42,center:cave.center,offset:[3,0,2]},
      {species:'octopus',role:'juvenile',scale:.48,center:cave.system.rooms[1].center,offset:[2,1,-2]},
      {species:cave.system.terminal.species,role:'terminal',scale:cave.system.terminal.species==='crab'?2.3:2.5,center:cave.system.terminal.center,offset:[0,0,0]},
    ]:['moray','crab','octopus'].map((species,i)=>({species,role:'resident',scale:1,center:cave.center,offset:[[-4,1,-3],[-3,0,2],[4,2,2]][i]}));
    for(const entry of roster){
    const {species,role,scale}=entry,home=entry.center.map((v,j)=>v+entry.offset[j]);
    if(species==='crab'){
      const floor=ground(home[0],home[2],entry.center[1]);
      if(floor===null)continue;home[1]=floor+CRAB_HEIGHT*scale;
    }
    const creature={id:`${cave.id}-${role}-${species}`,species,role,scale,cave:cave.id,habitat:cave.habitat,home,position:[...home],
      bounds:CAVE_SPECIES[species].bounds.map(v=>v*scale),reach:CAVE_SPECIES[species].reach*scale,leash:role==='terminal'?5:role==='juvenile'?3.5:9,
      floorLift:CRAB_HEIGHT*scale,yaw:Math.atan2(cave.entrance[0]-home[0],cave.entrance[2]-home[2]),phase:'idle',windup:0,cooldown:0,pulse:0};
    if(species==='crab')for(let attempt=0;attempt<5&&!clear(creature,home);attempt++){
      home[1]+=.1;creature.position[1]=home[1];creature.floorLift+=.1;
    }
    if(clear(creature,home))members.push(creature);
    }
  }
  let hurtGrace=0,warning=null;
  function clear(body,p){
    const bounds=body.bounds;
    if(p[1]>-2||Math.hypot(...p.map((v,i)=>v-body.home[i]))>body.leash)return false;
    for(let x=-1;x<=1;x++)for(let y=-1;y<=1;y++)for(let z=-1;z<=1;z++){
      const length=Math.hypot(x,y,z)||1;
      if(field(...p.map((v,i)=>v+[x,y,z][i]/length*bounds[i]))>-.15)return false;
    }
    return field(...p)<-.3;
  }
  function visible(a,b){
    if(field(...a)>-.2||field(...b)>-.2)return false;
    const distance=Math.hypot(...a.map((v,i)=>v-b[i])),steps=Math.ceil(distance/.7);
    for(let i=1;i<=steps;i++)if(field(...a.map((v,j)=>v+(b[j]-v)*i/steps))>-.2)return false;
    return true;
  }
  return {
    members,
    get warning(){return warning;},
    update(dt,player){
      warning=null;
      if(!Number.isFinite(dt)||dt<=0)return {damage:0,warning};
      dt=Math.min(.1,dt);hurtGrace=Math.max(0,hurtGrace-dt);
      let damage=0,nearest=Infinity;
      for(const body of members){
        if(body.captureState&&body.captureState!=='active'){body.phase=body.captureState;body.windup=0;body.pulse=0;continue;}
        const species=CAVE_SPECIES[body.species],danger=encounterDanger(body),p=body.position;
        const distance=Math.hypot(...p.map((v,i)=>v-player[i]));
        body.cooldown=Math.max(0,body.cooldown-dt);body.pulse=Math.max(0,body.pulse-dt*.65);
        const noticed=player[1]<-1&&distance<danger.notice&&Math.hypot(...player.map((v,i)=>v-body.home[i]))<body.leash+body.reach+2&&visible(p,player);
        const reachable=body.species!=='crab'||Math.abs(player[1]-p[1])<1.6*body.scale;
        body.phase=noticed?'warning':'idle';
        const target=noticed&&reachable?player:body.home;
        if(noticed)body.yaw=Math.atan2(player[0]-p[0],player[2]-p[2]);
        if((!noticed||distance>body.reach)&&species.speed&&Math.hypot(...target.map((v,i)=>v-p[i]))>.05){
          const d=target.map((v,i)=>v-p[i]);if(body.species==='crab')d[1]=0;
          const length=Math.hypot(...d)||1,step=Math.min(length,species.speed*danger.speed*dt);
          const next=p.map((v,i)=>v+d[i]/length*step);
          if(body.species==='crab'){
            const floor=ground(next[0],next[2],p[1]+1);
            if(floor!==null&&Math.abs(floor+body.floorLift-p[1])<1.5)next[1]=floor+body.floorLift;
          }
          if(clear(body,next))body.position=next;
        }
        if(noticed&&reachable&&distance<=body.reach&&body.cooldown<=0){
          body.phase='windup';body.windup+=dt;
          if(body.windup>=danger.windup){
            body.pulse=1;body.cooldown=danger.cooldown;body.windup=0;
            if(hurtGrace<=0){damage+=danger.damage;hurtGrace=.85;}
          }
        }else body.windup=0;
        if(body.cooldown>0)body.phase='recover';
        if(noticed&&reachable&&distance<nearest){
          nearest=distance;warning=`${body.role==='terminal'?'DEN GUARDIAN / ':body.role==='juvenile'?'JUVENILE / ':''}${species.name.toUpperCase()} / ${body.phase==='windup'?'STRIKING - BACK AWAY':body.phase==='recover'?'RECOVERING - RETREAT':'TERRITORIAL - KEEP DISTANCE'}${body.species==='crab'?' / SWIM ABOVE IT':''}`;
        }
      }
      return {damage,warning};
    },
  };
}

export function createCaveCreature(species,materials,habitat='reef',role='resident'){
  const root=new THREE.Group(),moving=[],up=new THREE.Vector3(0,1,0);
  const tint=habitat==='chemical'?'#a5ab70':habitat==='ice'?'#a7c7db':species==='moray'?'#9aaf73':species==='crab'?'#b27567':'#bc86a5';
  const skin=materials.organic(tint,{roughness:.7,microBump:.045});
  const dark=materials.organic('#172f34'),ivory=materials.organic('#ead6ac'),eye=materials.organic('#e8b26a',{emissive:'#785127',emissiveIntensity:.3});
  const sphere=new THREE.SphereGeometry(1,32,20);
  function mesh(g,m,p=[0,0,0],s=[1,1,1],parent=root){
    const object=new THREE.Mesh(g,m);object.position.set(...p);object.scale.set(...s);parent.add(object);return object;
  }
  function segment(parent,a,b,r=.1){
    const start=new THREE.Vector3(...a),end=new THREE.Vector3(...b),direction=end.clone().sub(start);
    const part=mesh(new THREE.CylinderGeometry(r*.65,r,direction.length(),12,3),skin,start.clone().lerp(end,.5).toArray(),[1,1,1],parent);
    part.quaternion.setFromUnitVectors(up,direction.normalize());return part;
  }
  let jaw=null;
  if(species==='moray'){
    const curve=new THREE.CatmullRomCurve3([[-.1,0,-1.3],[.08,.1,-.4],[0,.1,.7],[0,.12,1.5]].map(p=>new THREE.Vector3(...p)));
    mesh(new THREE.TubeGeometry(curve,48,.3,12,false),skin);
    const tail=new THREE.Group();tail.position.z=-1.3;root.add(tail);moving.push(tail);
    const g=new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0,0,0],[.1,0,-.7],[.3,.1,-1.4]].map(p=>new THREE.Vector3(...p))),32,.28,10,false),p=g.attributes.position;
    for(let i=0;i<p.count;i++){
      const t=Math.floor(i/11)/32,axis=g.parameters.path.getPointAt(t),taper=1-t*.95;
      p.setXYZ(i,axis.x+(p.getX(i)-axis.x)*taper,axis.y+(p.getY(i)-axis.y)*taper,axis.z);
    }
    g.computeVertexNormals();mesh(g,skin,[0,0,0],[1,1,1],tail);
    mesh(sphere,skin,[0,.15,1.4],[.4,.32,.6]);
    mesh(sphere,dark,[0,-.03,1.77],[.31,.2,.3]);
    jaw=new THREE.Group();jaw.position.set(0,-.15,1.25);root.add(jaw);
    mesh(sphere,skin,[0,-.05,.35],[.32,.13,.5],jaw);
    for(const side of[-1,1]){
      mesh(sphere,eye,[side*.33,.31,1.56],[.09,.1,.08]);
      mesh(sphere,dark,[side*.35,.32,1.6],[.035,.065,.04]);
      for(let i=0;i<7;i++){
        mesh(new THREE.ConeGeometry(.033,.15,8),ivory,[side*.21,0,.1+i*.09],[1,1,1],jaw);
        const tooth=mesh(new THREE.ConeGeometry(.027,.12,8),ivory,[side*.22,.05,1.39+i*.09]);tooth.rotation.x=Math.PI;
      }
    }
  }else if(species==='crab'){
    mesh(sphere,skin,[0,0,0],[1.1,.55,.85]);
    mesh(sphere,ivory,[0,-.25,0],[.91,.28,.7]);
    for(const side of[-1,1]){
      for(let i=0;i<4;i++){
        const leg=new THREE.Group();leg.position.set(side*.75,-.1,(i-1.5)*.4);root.add(leg);moving.push(leg);
        segment(leg,[0,0,0],[side*.9,.12,(i-1.5)*.22],.11);
        segment(leg,[side*.9,.12,(i-1.5)*.22],[side*1.55,-1,(i-1.5)*.36],.075);
      }
      segment(root,[side*.65,.1,.55],[side*1.35,.2,1.2],.2);
      mesh(sphere,skin,[side*1.35,.2,1.4],[.4,.34,.55]);
      const claw=new THREE.Group();claw.position.set(side*1.35,.2,1.75);root.add(claw);moving.push(claw);
      for(const finger of[-1,1]){
        const point=mesh(new THREE.ConeGeometry(.16,.65,12),skin,[finger*.17,0,.2],[1,1,1],claw);point.rotation.x=Math.PI/2;point.rotation.z=finger*.25;
      }
      segment(root,[side*.4,.3,.5],[side*.48,.7,.62],.065);
      mesh(sphere,eye,[side*.48,.72,.64],[.12,.13,.13]);
      mesh(sphere,dark,[side*.48,.74,.74],[.055,.065,.04]);
    }
    for(let i=0;i<12;i++){
      const a=i/12*Math.PI*2;mesh(new THREE.ConeGeometry(.1,.2,8),skin,[Math.cos(a),.12,Math.sin(a)*.78]);
    }
  }else{
    mesh(sphere,skin,[0,.65,-.25],[.8,1.1,.85]);
    mesh(sphere,skin,[0,.05,.35],[.8,.55,.65]);
    for(const side of[-1,1]){
      mesh(sphere,eye,[side*.65,.3,.65],[.24,.23,.22]);
      mesh(sphere,dark,[side*.7,.32,.8],[.13,.045,.06]);
    }
    for(let i=0;i<8;i++){
      const a=i/8*Math.PI*2,arm=new THREE.Group();arm.rotation.y=a;root.add(arm);moving.push(arm);
      const curve=new THREE.CatmullRomCurve3([[0,0,.4],[.08,-.35,1],[.22,-.65,1.7],[.52,-.4,2.3],[.78,-.15,2.1]].map(p=>new THREE.Vector3(...p)));
      const g=new THREE.TubeGeometry(curve,36,.21,10,false),p=g.attributes.position;
      for(let j=0;j<p.count;j++){
        const t=Math.floor(j/11)/36,axis=curve.getPointAt(t),taper=1-t*.94;
        p.setXYZ(j,axis.x+(p.getX(j)-axis.x)*taper,axis.y+(p.getY(j)-axis.y)*taper,axis.z+(p.getZ(j)-axis.z)*taper);
      }
      g.computeVertexNormals();mesh(g,skin,[0,0,0],[1,1,1],arm);
      const cups=[];
      for(let j=0;j<12;j++){
        const t=.1+j*.065,r=.085*(1-t*.7),v=curve.getPointAt(t);
        const cup=new THREE.LatheGeometry([[0,0],[r,0],[r*1.1,r*.4],[r*.9,r*.75],[r*.5,r*.5],[r*.25,r*.1]].map(p=>new THREE.Vector2(...p)),10);
        cup.rotateX(Math.PI);cup.translate(v.x,v.y-.19*(1-t),v.z);cups.push(cup);
      }
      mesh(mergeGeometries(cups),ivory,[0,0,0],[1,1,1],arm);cups.forEach(g=>g.dispose());
    }
  }
  const ink=species==='octopus'?mesh(new THREE.SphereGeometry(1,20,14),new THREE.MeshBasicMaterial({color:'#162333',transparent:true,opacity:0,depthWrite:false}),[0,0,1]):null;
  if(role==='terminal'){
    const scar=materials.organic(habitat==='chemical'?'#d8c98f':'#ddd3b1',{roughness:.95});
    for(let i=0;i<9;i++){
      const a=i/9*Math.PI*2;
      mesh(new THREE.ConeGeometry(.1,.32,7),scar,[Math.cos(a)*.5,species==='octopus'?1.25:.45,Math.sin(a)*.55],[1,1,1]);
    }
    for(const side of[-1,1])for(let i=0;i<4;i++)mesh(sphere,scar,[side*.6,.22+i*.035,-.6+i*.24],[.055,.035,.16]);
  }
  root.userData={species,habitat,role};
  return {root,animate(time,body){
    root.position.set(...body.position);root.rotation.y=body.yaw;
    root.scale.setScalar(body.scale||1);
    if(jaw)jaw.rotation.x=-(body.phase==='windup'?.5:.15)-Math.sin(time*2.7)*.07;
    moving.forEach((part,i)=>{
      if(species==='moray')part.rotation.y=Math.sin(time*2.4)*.23;
      else if(species==='crab')part.rotation.y=Math.sin(time*5+i*2)*.09;
      else {part.rotation.x=Math.sin(time*1.3+i)*.06;part.rotation.z=Math.cos(time+i)*.05;}
    });
    if(ink){ink.visible=body.pulse>.02;ink.scale.setScalar(1+(1-body.pulse)*3);ink.material.opacity=body.pulse*.42;}
  }};
}

export function createCaveWildlife(scene,materials){
  const encounters=createCaveEncounters(),models=encounters.members.map(body=>createCaveCreature(body.species,materials,body.habitat,body.role));
  models.forEach(model=>scene.add(model.root));
  const lights=CAVES.filter(c=>c.system).map(c=>{
    const spec=c.system.terminal.light,light=new THREE.PointLight(spec.color,spec.intensity,spec.distance,spec.decay);
    light.name=`${c.id}-terminal-light`;light.userData={cave:c.id,role:'terminal',source:c.habitat};
    light.position.set(...spec.position);scene.add(light);return light;
  });
  return {members:encounters.members,models,lights,update:encounters.update,get warning(){return encounters.warning;},
    animate(time,camera){
      encounters.members.forEach((body,i)=>{
        const model=models[i];model.root.visible=!['carried','respawning'].includes(body.captureState)&&camera.position.distanceToSquared(new THREE.Vector3(...body.position))<85**2;
        if(model.root.visible){model.animate(time,body);model.root.rotation.z=body.captureState==='stunned'?.22:0;}
      });
      lights.forEach(light=>{light.visible=camera.position.distanceToSquared(light.position)<75**2;});
    },
  };
}
