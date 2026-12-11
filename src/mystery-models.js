import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
const UP=new THREE.Vector3(0,1,0),TAU=Math.PI*2;
function mesh(root,geometry,material,p=[0,0,0],s=[1,1,1]){
  const o=new THREE.Mesh(geometry,material);o.position.set(...p);o.scale.set(...s);root.add(o);return o;
}
function rod(root,a,b,r,material){
  const v=new THREE.Vector3(...b).sub(new THREE.Vector3(...a));
  const o=mesh(root,new THREE.CylinderGeometry(r*.8,r,v.length(),12),material,a.map((v,i)=>(v+b[i])/2));
  o.quaternion.setFromUnitVectors(UP,v.normalize());return o;
}
function tube(root,points,r,material){
  return mesh(root,new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p))),32,r,8,false),material);
}
function batch(root){
  root.updateMatrixWorld(true);
  const groups=new Map();
  for(const child of [...root.children]){
    if(!child.isMesh)continue;
    let g=child.geometry.clone().applyMatrix4(child.matrixWorld);
    if(g.index)g=g.toNonIndexed();
    if(!groups.has(child.material))groups.set(child.material,[]);
    groups.get(child.material).push(g);root.remove(child);
  }
  for(const [material,list]of groups){
    root.add(new THREE.Mesh(mergeGeometries(list),material));for(const g of list)g.dispose();
  }
}
export function createValeModel(m){
  const root=new THREE.Group(),bone=m.organic('#d7cba2',{roughness:.92}),dark=m.organic('#182b2a',{roughness:.88});
  const sphere=new THREE.SphereGeometry(1,24,16);
  mesh(root,sphere,bone,[0,1.99,0],[.24,.3,.22]);
  mesh(root,sphere,bone,[0,1.76,.045],[.18,.12,.17]);
  for(const side of[-1,1]){
    mesh(root,sphere,dark,[side*.095,2.01,.19],[.075,.085,.035]);
    mesh(root,sphere,bone,[side*.16,1.78,.07],[.045,.14,.08]);
    rod(root,[0,1.4,0],[side*.48,1.33,0],.035,bone);
    const elbow=[side*.65,.75,.03],hand=[side*.9,.36,.15];
    rod(root,[side*.45,1.34,0],elbow,.045,bone);
    for(const offset of[-.024,.024])rod(root,[elbow[0]+offset,elbow[1],elbow[2]],hand,.025,bone);
    for(let i=0;i<5;i++)rod(root,hand,[hand[0]+side*(.06+i*.018),hand[1]-.12-i*.018,hand[2]+(i-2)*.035],.012,bone);
    mesh(root,sphere,bone,[side*.17,.15,0],[.18,.18,.1]);
    const knee=[side*.29,-.65,.06],ankle=[side*.39,-1.45,.18];
    rod(root,[side*.17,.1,0],knee,.055,bone);
    rod(root,knee,ankle,.042,bone);
    rod(root,[knee[0]+side*.07,knee[1],knee[2]],ankle,.023,bone);
    mesh(root,sphere,bone,[...knee],[.075,.09,.07]);
    mesh(root,new THREE.BoxGeometry(.24,.12,.55),dark,[ankle[0],ankle[1]-.05,ankle[2]+.16]);
    for(let i=0;i<9;i++){
      const y=1.28-i*.115,w=.36-Math.abs(i-3)*.035;
      tube(root,[[side*.035,y,-.035],[side*w,y-.025,.01],[side*w*.9,y-.12,.17],[side*.09,y-.14,.22]],.022,bone);
    }
    mesh(root,new THREE.CylinderGeometry(.15,.15,1.15,24),m.metal,[side*.2,.87,-.33]);
    mesh(root,new THREE.CylinderGeometry(.045,.045,.16,12),m.brass,[side*.2,1.52,-.33]);
    rod(root,[side*.3,1.38,-.1],[side*.25,.3,.12],.055,dark);
  }
  for(let i=0;i<15;i++)mesh(root,sphere,bone,[0,.25+i*.095,-.025],[.055,.046,.045]);
  for(let i=0;i<8;i++)mesh(root,new THREE.BoxGeometry(.025,.055,.025),bone,[(i-3.5)*.032,1.79,.205]);
  mesh(root,sphere,dark,[0,1.9,.215],[.21,.1,.04]);
  mesh(root,new THREE.BoxGeometry(.23,.17,.025),m.brass,[.31,1.13,.22]);
  tube(root,[[.2,1.5,-.35],[.5,1.7,-.1],[.4,1.4,.35],[.1,1.87,.26]],.027,dark);
  batch(root);
  root.rotation.x=-Math.PI/2;root.updateMatrixWorld(true);
  const bounds=new THREE.Box3().setFromObject(root);
  root.position.y=-bounds.min.y;
  const grounded=new THREE.Group();grounded.add(root);grounded.name='Dr. Mara Vale / skeletal diver';
  return grounded;
}
export function createDiverEcho(m){
  const root=new THREE.Group(),fabric=m.organic('#284d52',{roughness:.7}),rubber=m.organic('#142f33',{roughness:.8});
  mesh(root,new THREE.SphereGeometry(1,24,16),fabric,[0,.6,0],[.48,.78,.26]);
  mesh(root,new THREE.SphereGeometry(.31,24,16),fabric,[0,1.6,0]);
  mesh(root,new THREE.BoxGeometry(.43,.17,.12),m.metal,[0,1.64,.27]);
  const visor=new THREE.MeshStandardMaterial({color:'#b8eeec',emissive:'#65c8cd',emissiveIntensity:1});
  mesh(root,new THREE.BoxGeometry(.33,.1,.025),visor,[0,1.64,.34]);
  for(const side of[-1,1]){
    rod(root,[side*.4,1.1,0],[side*.6,.65,0],.14,fabric);
    rod(root,[side*.6,.65,0],[side*.72,.2,.1],.11,fabric);
    mesh(root,new THREE.SphereGeometry(.145,16,12),rubber,[side*.6,.65,0]);
    mesh(root,new THREE.SphereGeometry(1,20,12),rubber,[side*.74,.13,.1],[.12,.17,.1]);
    rod(root,[side*.22,.1,0],[side*.25,-.5,.04],.17,fabric);
    rod(root,[side*.25,-.5,.04],[side*.28,-1.05,0],.13,fabric);
    mesh(root,new THREE.SphereGeometry(1,16,12),rubber,[side*.25,-.5,.12],[.15,.18,.08]);
    mesh(root,new THREE.BoxGeometry(.3,.08,.8),rubber,[side*.28,-1.05,.25]);
    for(let i=0;i<4;i++)mesh(root,new THREE.BoxGeometry(.025,.025,.5),m.metal,[side*.28+(i-1.5)*.065,-.99,.32]);
    mesh(root,new THREE.CylinderGeometry(.16,.16,1.1,24),m.metal,[side*.18,.7,-.4]);
    mesh(root,new THREE.CylinderGeometry(.04,.04,.15,12),m.brass,[side*.18,1.3,-.4]);
    rod(root,[side*.32,1.2,.15],[side*.28,.2,.22],.05,rubber);
    mesh(root,new THREE.TorusGeometry(.24,.025,8,24),rubber,[side*.18,.8,-.4]).rotation.x=Math.PI/2;
  }
  mesh(root,new THREE.BoxGeometry(.7,.1,.6),rubber,[0,.1,0]);
  mesh(root,new THREE.SphereGeometry(.11,20,16),m.metal,[0,1.43,.31]);
  tube(root,[[0,1.43,.3],[.4,1.35,.4],[.59,.95,0],[.2,1.2,-.4]],.035,rubber);
  mesh(root,new THREE.CylinderGeometry(.11,.11,.08,24),m.brass,[-.3,.5,.3]).rotation.x=Math.PI/2;
  for(const x of[-.14,.14])mesh(root,new THREE.BoxGeometry(.2,.07,.02),visor,[x,1.64,.35]);
  return root;
}
export function createHeartModel(m){
  const root=new THREE.Group(),flesh=m.organic('#396e73',{roughness:.35,metalness:.15});
  const luminous=new THREE.MeshStandardMaterial({color:'#83d5da',emissive:'#3eb0ca',emissiveIntensity:1.6,roughness:.27});
  const iris=new THREE.Group();root.add(iris);
  mesh(iris,new THREE.SphereGeometry(1,48,32),flesh,[0,0,0],[4.5,4,2]);
  for(let i=0;i<28;i++){
    const a=i/28*TAU;
    const petal=mesh(iris,new THREE.SphereGeometry(1,20,12),i%4?flesh:luminous,[Math.cos(a)*2.1,Math.sin(a)*2.1,1.8],[.27,1.7,.3]);
    petal.rotation.z=a-Math.PI/2;
  }
  mesh(iris,new THREE.SphereGeometry(1,32,24),luminous,[0,0,2],[1.5,1.5,.4]);
  mesh(iris,new THREE.SphereGeometry(1,32,24),m.darkWood,[0,0,2.4],[.38,1.3,.16]);
  mesh(root,new THREE.TorusGeometry(4.8,.14,10,64),m.metal,[0,0,-.8]);
  for(let i=0;i<14;i++){
    const a=i/14*TAU,x=Math.cos(a),y=Math.sin(a);
    tube(root,[[x*3,y*3,0],[x*4.5,y*4.5,.8],[x*5.2,y*4,2],[x*4,y*3.5,3.8]],.1+(i%3)*.04,flesh);
    for(let j=0;j<5;j++)mesh(root,new THREE.TorusGeometry(.24,.06,8,16),m.metal,[x*(4.4+j*.5),y*(4.4+j*.5),-.7],[1,1,1]).rotation.y=j%2?Math.PI/2:0;
  }
  root.userData.iris=iris;return root;
}
export function createSealedGate(gate,m){
  const root=new THREE.Group(),doors=[];
  root.position.set(...gate.position);
  const alongX=gate.size[0]>gate.size[2],width=alongX?gate.size[0]:gate.size[2];
  for(const side of[-1,1]){
    const leaf=new THREE.Group();
    const size=alongX?[width/2+.05,gate.size[1],gate.size[2]]:[gate.size[0],gate.size[1],width/2+.05];
    mesh(leaf,new THREE.BoxGeometry(...size),m.metal);
    for(let y=-gate.size[1]/2+1;y<gate.size[1]/2;y+=2){
      mesh(leaf,new THREE.BoxGeometry(alongX?width/2:.2,.18,alongX?.2:width/2),m.brass,[alongX?0:gate.size[0]/2+.12,y,alongX?gate.size[2]/2+.12:0]);
      for(const edge of[-1,1])mesh(leaf,new THREE.SphereGeometry(.12,12,8),m.brass,[alongX?edge*width*.2:gate.size[0]/2+.25,y,alongX?gate.size[2]/2+.25:edge*width*.2]);
    }
    leaf.position[alongX?'x':'z']=side*width/4;leaf.userData.side=side;
    doors.push(leaf);root.add(leaf);
  }
  root.userData.doors=doors;root.userData.width=width;root.userData.axis=alongX?'x':'z';
  return root;
}
export function createDrainPlug(m){
  const root=new THREE.Group(),rubber=m.organic('#132826',{roughness:.88});
  mesh(root,new THREE.CylinderGeometry(2.85,3.05,.8,64),m.metal);
  for(const y of[-.35,.35])mesh(root,new THREE.TorusGeometry(2.9,.12,12,64),rubber,[0,y,0]).rotation.x=Math.PI/2;
  for(let i=0;i<16;i++){
    const a=i/16*TAU;
    mesh(root,new THREE.CylinderGeometry(.11,.11,.14,6),m.brass,[Math.cos(a)*2.5,.47,Math.sin(a)*2.5]);
  }
  mesh(root,new THREE.TorusGeometry(.8,.17,16,48),m.brass,[0,1.05,0]);
  for(let i=0;i<13;i++)mesh(root,new THREE.TorusGeometry(.28,.075,10,24),m.metal,[0,1.7+i*.42,0]).rotation.y=i%2?Math.PI/2:0;
  return root;
}
export function createForbiddenLever(m){
  const root=new THREE.Group(),red=m.organic('#a23321',{metalness:.4,roughness:.55});
  mesh(root,new THREE.BoxGeometry(1.6,2.4,.4),m.metal,[0,.2,0]);
  for(const x of[-.65,.65])for(const y of[-.8,1.2])mesh(root,new THREE.SphereGeometry(.09,12,8),m.brass,[x,y,.25]);
  const handle=new THREE.Group();handle.position.set(0,-.35,.35);root.add(handle);
  rod(handle,[0,0,0],[0,1.5,.1],.09,m.brass);
  mesh(handle,new THREE.CylinderGeometry(.16,.16,1.05,24),red,[0,1.5,.1]).rotation.z=Math.PI/2;
  mesh(root,new THREE.SphereGeometry(.19,20,16),m.brass,[0,-.35,.4]);
  root.userData.handle=handle;return root;
}
export function createResetConsole(m){
  const root=new THREE.Group(),red=m.organic('#b32620',{metalness:.3,roughness:.4});
  mesh(root,new THREE.BoxGeometry(1.7,1.25,.65),m.metal);
  mesh(root,new THREE.BoxGeometry(1.35,.9,.09),m.darkWood,[0,0,.37]);
  mesh(root,new THREE.TorusGeometry(.35,.07,12,48),m.brass,[0,.1,.45]);
  const button=mesh(root,new THREE.CylinderGeometry(.28,.28,.22,48),red,[0,.1,.51]);button.rotation.x=Math.PI/2;
  for(const x of[-.7,.7])for(const y of[-.48,.48])mesh(root,new THREE.SphereGeometry(.055,12,8),m.brass,[x,y,.36]);
  root.userData.button=button;return root;
}
