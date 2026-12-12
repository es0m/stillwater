import * as THREE from 'three';
import { CAVES, density, floorHeight, noise } from './world-data.js';

const TAU=Math.PI*2;
const phase=(p,a,b)=>THREE.MathUtils.smoothstep(p,a,b);
const cathedral=CAVES.find(c=>c.id==='cathedral');
const anchor=new THREE.Vector3(...cathedral.center);
const sectorRadii=[210,170,235,210,210,230];
const angleOf=(x,z)=>(Math.atan2(z,x)+TAU+Math.PI/6)%TAU;
const sectorOf=(x,z)=>Math.floor(angleOf(x,z)/(TAU/6));
const mesh=(root,geometry,material,p=[0,0,0])=>{
  const o=new THREE.Mesh(geometry,material);o.position.set(...p);root.add(o);return o;
};

// Reduced motion advances through still storyboards, rather than hiding the launch.
export function cathedralLaunchState(progress,reduced=false){
  const input=THREE.MathUtils.clamp(Number.isFinite(progress)?progress:0,0,1);
  const p=reduced?(input<.22?.1:input<.43?.34:input<.62?.54:input<.8?.72:input<.96?.9:1):input;
  return {progress:p,seams:phase(p,.1,.24),peel:phase(p,.19,.4),turn:phase(p,.28,.52),
    assemble:phase(p,.34,.62),ignition:phase(p,.58,.72),ascent:phase(p,.7,.98),
    space:phase(p,.77,.88),blackout:phase(p,.97,1)};
}

// Sample the gameplay density, including its real entrance, weathering and skylight.
// A deliberately small marching-tetrahedra volume is split into articulated panels.
export function cathedralShellGeometries(){
  const step=2,nx=41,ny=39,nz=45,origin=[-40,-32,-44];
  const field=new Float32Array(nx*ny*nz),at=(x,y,z)=>x+nx*(y+ny*z);
  for(let z=0;z<nz;z++)for(let y=0;y<ny;y++)for(let x=0;x<nx;x++){
    field[at(x,y,z)]=density(anchor.x+origin[0]+x*step,anchor.y+origin[1]+y*step,anchor.z+origin[2]+z*step,-150);
  }
  const corners=[[0,0,0],[1,0,0],[0,1,0],[1,1,0],[0,0,1],[1,0,1],[0,1,1],[1,1,1]];
  const tetrahedra=[[0,5,1,7],[0,1,3,7],[0,3,2,7],[0,2,6,7],[0,6,4,7],[0,4,5,7]];
  const panels=Array.from({length:8},()=>[]),points=corners.map(()=>new THREE.Vector3());
  const values=new Float32Array(8);
  function triangle(a,b,c,inside){
    const ab=b.clone().sub(a),ac=c.clone().sub(a);
    if(ab.cross(ac).dot(inside.clone().sub(a))>0)[b,c]=[c,b];
    const sector=Math.floor(((Math.atan2(a.z+b.z+c.z,a.x+b.x+c.x)+TAU)%TAU)/TAU*8);
    panels[sector].push(...a.toArray(),...b.toArray(),...c.toArray());
  }
  for(let z=0;z<nz-1;z++)for(let y=0;y<ny-1;y++)for(let x=0;x<nx-1;x++){
    let mask=0;
    corners.forEach(([dx,dy,dz],i)=>{
      points[i].set(origin[0]+(x+dx)*step,origin[1]+(y+dy)*step,origin[2]+(z+dz)*step);
      values[i]=field[at(x+dx,y+dy,z+dz)];if(values[i]>0)mask|=1<<i;
    });
    if(!mask||mask===255)continue;
    for(const tetra of tetrahedra){
      const solid=tetra.filter(i=>values[i]>0),air=tetra.filter(i=>values[i]<=0);
      if(!solid.length||!air.length)continue;
      const cross=(a,b)=>points[a].clone().lerp(points[b],values[a]/(values[a]-values[b]));
      if(solid.length===1||air.length===1){
        const one=solid.length===1?solid[0]:air[0],others=solid.length===1?air:solid;
        triangle(...others.map(i=>cross(one,i)),points[solid[0]]);
      }else{
        const a=cross(solid[0],air[0]),b=cross(solid[0],air[1]),c=cross(solid[1],air[0]),d=cross(solid[1],air[1]);
        triangle(a,b,c,points[solid[0]]);triangle(b,d,c,points[solid[0]]);
      }
    }
  }
  return panels.map(vertices=>{
    const g=new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
    g.computeVertexNormals();return g;
  });
}

function terrainGeometry(points,triangles,offset=0){
  const colors=[],sand=new THREE.Color('#a5ae88'),rock=new THREE.Color('#6e837c'),grass=new THREE.Color('#65855e');
  for(let i=0;i<points.length;i+=3){
    const y=points[i+1]+offset,c=(y>1?grass:y>-8?sand:rock).clone();
    c.multiplyScalar(.83+noise(points[i]*.12,points[i+2]*.12)*.3);colors.push(c.r,c.g,c.b);
  }
  const geometry=new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute(points,3));
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));geometry.setIndex(triangles);geometry.computeVertexNormals();return geometry;
}

export function createCathedralStarshipScene(m){
  const scene=new THREE.Scene(),day=new THREE.Color('#7fadae'),night=new THREE.Color('#020610');
  scene.background=day.clone();scene.fog=new THREE.Fog(day,210,1050);
  scene.add(new THREE.HemisphereLight('#d5eee7','#263d42',2.4));
  const sun=new THREE.DirectionalLight('#fff0ce',3);sun.position.set(-80,250,120);scene.add(sun);
  const camera=new THREE.PerspectiveCamera(54,1,.3,4500);
  const landscape=new THREE.Group(),ship=new THREE.Group();scene.add(landscape,ship);
  const terrainMaterial=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.96,side:THREE.DoubleSide});
  const rockMaterial=new THREE.MeshStandardMaterial({color:'#89998c',roughness:.98,side:THREE.DoubleSide});
  const metal=m.organic('#526c73',{metalness:.38,roughness:.5});
  const edgeMaterial=new THREE.MeshStandardMaterial({color:'#a9dfd9',emissive:'#5dd8e1',emissiveIntensity:0,metalness:.6,roughness:.35});
  const waterMaterial=new THREE.MeshStandardMaterial({color:'#38858a',metalness:.38,roughness:.28,transparent:true,opacity:.76,side:THREE.DoubleSide});
  const plateWaterMaterial=waterMaterial.clone();
  const stillPoints=[],stillIndices=[],stillWater=[],stillWaterIndices=[];
  const lower=-440,step=16,count=56;
  for(let z=0;z<count;z++)for(let x=0;x<count;x++){
    const X=lower+x*step,Z=lower+z*step,localX=X-anchor.x,localZ=Z-anchor.z;
    stillPoints.push(localX,floorHeight(X,Z)-anchor.y,localZ);
    stillWater.push(localX,-anchor.y,localZ);
    if(!x||!z)continue;
    const cx=localX-step/2,cz=localZ-step/2,r=Math.hypot(cx,cz);
    if(r<sectorRadii[sectorOf(cx,cz)]+1)continue;
    const i=x+z*count,tri=[i-count-1,i-1,i,i-count-1,i,i-count];
    stillIndices.push(...tri);
    if(floorHeight(X-step/2,Z-step/2)<0)stillWaterIndices.push(...tri);
  }
  mesh(landscape,terrainGeometry(stillPoints,stillIndices,anchor.y),terrainMaterial);
  const stillWaterGeometry=new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute(stillWater,3)).setIndex(stillWaterIndices);
  stillWaterGeometry.computeVertexNormals();mesh(landscape,stillWaterGeometry,waterMaterial);
  const plates=[],trunkGeometry=new THREE.CylinderGeometry(.6,1,9,7),crownGeometry=new THREE.ConeGeometry(4,16,8);
  const treeMaterial=m.organic('#35513d',{roughness:.95});
  const dummy=new THREE.Object3D();
  for(let i=0;i<6;i++){
    const a=i/6*TAU,root=new THREE.Group(),hinge=new THREE.Group(),length=sectorRadii[i]-38;
    root.rotation.y=-a;root.position.set(Math.cos(a)*38,-anchor.y,Math.sin(a)*38);root.add(hinge);ship.add(root);
    const points=[],indices=[],waterPoints=[],waterIndices=[],rows=20,columns=16;
    for(let r=0;r<=rows;r++)for(let j=0;j<=columns;j++){
      const radius=38+length*r/rows,angle=(j/columns-.5)*(TAU/6-.014);
      const x=Math.cos(angle)*radius,z=Math.sin(angle)*radius,X=anchor.x+Math.cos(a)*x-Math.sin(a)*z,Z=anchor.z+Math.sin(a)*x+Math.cos(a)*z;
      points.push(x-38,floorHeight(X,Z),z);waterPoints.push(x-38,.15,z);
      if(!r||!j)continue;
      const n=j+r*(columns+1),tri=[n-columns-2,n-1,n,n-columns-2,n,n-columns-1];indices.push(...tri);
      if(floorHeight(X,Z)<-.3)waterIndices.push(...tri);
    }
    mesh(hinge,terrainGeometry(points,indices),terrainMaterial);
    const water=mesh(hinge,new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute(waterPoints,3)).setIndex(waterIndices),plateWaterMaterial);
    water.geometry.computeVertexNormals();
    const hullPoints=points.map((value,index)=>index%3===1?-36:value);
    const hullGeometry=new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute(hullPoints,3)).setIndex(indices);
    hullGeometry.computeVertexNormals();
    const hullMaterial=metal.clone();hullMaterial.side=THREE.DoubleSide;
    const hull=mesh(hinge,hullGeometry,hullMaterial);hull.visible=false;
    const ribs=[];
    for(let j=1;j<5;j++){
      const r=38+length*j/5;
      const rib=mesh(hinge,new THREE.TorusGeometry(r,.55,6,24,TAU/6-.04),edgeMaterial,[-38,-36.6,0]);
      rib.rotation.set(Math.PI/2,0,-Math.PI/6);ribs.push(rib);
    }
    plates.push({root,hinge,water,hull,ribs});
  }
  // A station left on the stationary southern shore fixes the lake's scale.
  const station=new THREE.Group();station.position.set(13-anchor.x,2.6-anchor.y,156-anchor.z);landscape.add(station);
  for(let i=0;i<19;i++)mesh(station,new THREE.BoxGeometry(7,.2,.6),m.wood,[0,0,-i*.63]);
  mesh(station,new THREE.BoxGeometry(8,5.7,7),m.wood,[0,6,8]);
  for(const side of[-1,1]){
    const roof=mesh(station,new THREE.BoxGeometry(5,.3,9),m.darkWood,[side*2.1,9.6,8]);roof.rotation.z=-side*.48;
    mesh(station,new THREE.BoxGeometry(1.6,1.8,.2),edgeMaterial,[side*2.3,6.6,4.4]);
  }
  const trunks=new THREE.InstancedMesh(trunkGeometry,m.darkWood,180),crowns=new THREE.InstancedMesh(crownGeometry,treeMaterial,180);
  for(let i=0;i<180;i++){
    const a=i*2.399963,r=265+noise(i,5)*115,x=Math.cos(a)*r,z=Math.sin(a)*r;
    const X=x+anchor.x,Z=z+anchor.z,y=floorHeight(X,Z)-anchor.y,valid=y+anchor.y>1;
    dummy.position.set(x,y+4.5,z);dummy.scale.setScalar(valid?.7+noise(i,9)*.8:0);dummy.updateMatrix();trunks.setMatrixAt(i,dummy.matrix);
    dummy.position.y=y+13;dummy.updateMatrix();crowns.setMatrixAt(i,dummy.matrix);
  }
  landscape.add(trunks,crowns);
  const basin=mesh(landscape,new THREE.CircleGeometry(240,96),terrainMaterial,[0,-29,0]);basin.rotation.x=-Math.PI/2;
  const basinColor=[];
  for(let i=0;i<basin.geometry.attributes.position.count;i++)basinColor.push(.18,.29,.26);
  basin.geometry.setAttribute('color',new THREE.Float32BufferAttribute(basinColor,3));
  const remainingWaterMaterial=waterMaterial.clone();remainingWaterMaterial.opacity=0;
  const remainingWater=mesh(landscape,new THREE.CircleGeometry(235,96),remainingWaterMaterial,[0,21.8,0]);remainingWater.rotation.x=-Math.PI/2;
  const engine=new THREE.Group();ship.add(engine);
  const panels=cathedralShellGeometries().map((g,i)=>{
    const pivot=new THREE.Group();pivot.position.y=-20;engine.add(pivot);g.translate(0,20,0);
    mesh(pivot,g,rockMaterial);return {pivot,angle:(i+.5)/8*TAU};
  });
  const bell=mesh(engine,new THREE.LatheGeometry([[7,-11],[8,0],[10,10],[15,20],[23,28],[23.5,29]].map(p=>new THREE.Vector2(...p)),64),metal);
  bell.material=metal.clone();bell.material.side=THREE.DoubleSide;
  const throat=mesh(engine,new THREE.CircleGeometry(7,48),edgeMaterial,[0,-10,0]);throat.rotation.x=-Math.PI/2;
  const collars=[];
  for(const y of[-7,1,12,24]){
    const ring=mesh(engine,new THREE.TorusGeometry(y===24?20:y===12?11:8,.5,8,64),edgeMaterial,[0,y,0]);ring.rotation.x=Math.PI/2;collars.push(ring);
  }
  const spine=mesh(ship,new THREE.CylinderGeometry(7,13,135,32),metal,[0,95,0]);
  const nose=mesh(ship,new THREE.ConeGeometry(12,35,32),metal,[0,180,0]);
  const aperture=mesh(engine,new THREE.CylinderGeometry(6,6,40,32,1,true),edgeMaterial,[0,5,0]);
  const shaftMaterial=new THREE.MeshBasicMaterial({color:'#c5f8df',transparent:true,opacity:.1,depthWrite:false,side:THREE.DoubleSide});
  const shaft=mesh(ship,new THREE.CylinderGeometry(4,7,48,32,1,true),shaftMaterial,[-4,31,-3]);
  const flameMaterial=new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending,
    uniforms:{uPower:{value:0},uTime:{value:0}},
    vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`uniform float uPower,uTime;varying vec2 vUv;void main(){
      float ribs=.8+.2*sin(vUv.x*75.+vUv.y*24.-uTime*19.);
      float fade=sin(vUv.y*3.14159)*ribs*uPower;
      vec3 color=mix(vec3(.12,.52,1.),vec3(.85,.96,1.),pow(vUv.y,2.));
      gl_FragColor=vec4(color,fade*.7);
    }`,
  });
  const flame=mesh(ship,new THREE.ConeGeometry(19,155,48,1,true),flameMaterial,[0,-102,0]);flame.rotation.z=Math.PI;
  const innerFlame=mesh(ship,new THREE.ConeGeometry(9,115,32,1,true),flameMaterial,[0,-82,0]);innerFlame.rotation.z=Math.PI;
  const glow=new THREE.PointLight('#7ee9ff',0,340,1.3);glow.position.set(0,-25,0);ship.add(glow);
  const sprayPositions=new Float32Array(650*3),sprayGeometry=new THREE.BufferGeometry().setAttribute('position',new THREE.BufferAttribute(sprayPositions,3));
  const sprayMaterial=new THREE.PointsMaterial({color:'#d5f9f5',size:2,transparent:true,opacity:0,depthWrite:false});
  const spray=new THREE.Points(sprayGeometry,sprayMaterial);scene.add(spray);
  const waves=[];
  const foamMaterial=new THREE.MeshBasicMaterial({color:'#c6efdf',transparent:true,opacity:0,depthWrite:false});
  for(let i=0;i<4;i++){
    const ring=mesh(scene,new THREE.TorusGeometry(1,.018,5,96),foamMaterial,[0,22.4+i*.06,0]);ring.rotation.x=-Math.PI/2;waves.push(ring);
  }
  const starsPosition=new Float32Array(1000*3);
  for(let i=0;i<1000;i++){
    const a=i*2.399963,z=1-2*(i+.5)/1000,r=Math.sqrt(1-z*z)*1800;
    starsPosition.set([Math.cos(a)*r,z*1800,Math.sin(a)*r],i*3);
  }
  const starsMaterial=new THREE.PointsMaterial({color:'#ffffff',size:2.5,transparent:true,opacity:0,depthWrite:false,fog:false,toneMapped:false});
  const stars=new THREE.Points(new THREE.BufferGeometry().setAttribute('position',new THREE.BufferAttribute(starsPosition,3)),starsMaterial);scene.add(stars);
  const planet=mesh(scene,new THREE.SphereGeometry(1100,48,32),new THREE.MeshStandardMaterial({color:'#39798b',roughness:.85,fog:false}),[0,-1300,-1450]);
  const curtainMaterial=new THREE.ShaderMaterial({
    transparent:true,depthTest:false,depthWrite:false,uniforms:{uOpacity:{value:0}},
    vertexShader:'void main(){gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:'uniform float uOpacity;void main(){gl_FragColor=vec4(0.,0.,0.,uOpacity);}',
  });
  const curtain=mesh(scene,new THREE.PlaneGeometry(2,2),curtainMaterial);curtain.frustumCulled=false;curtain.renderOrder=10000;
  const near=new THREE.Vector3(65,13,82),wide=new THREE.Vector3(320,210,370),launch=new THREE.Vector3(270,165,350),target=new THREE.Vector3();
  return {scene,camera,stagedReduced:true,update(progress,reduced){
    const s=cathedralLaunchState(progress,reduced),p=s.progress,lift=s.ascent*s.ascent*1050;
    ship.position.y=lift;engine.rotation.x=s.turn*Math.PI;
    panels.forEach(({pivot,angle})=>{
      pivot.position.set(Math.cos(angle)*s.peel*10,-20,Math.sin(angle)*s.peel*10);
      pivot.rotation.set(Math.sin(angle)*s.peel*.48,0,-Math.cos(angle)*s.peel*.48);
    });
    edgeMaterial.emissiveIntensity=s.seams*(1+s.ignition*3);
    bell.visible=p>.16;collars.forEach(o=>o.visible=p>.16);aperture.visible=p>.16;
    throat.visible=p>.16;shaft.visible=p<.28;
    spine.scale.setScalar(Math.max(.001,s.assemble));spine.position.y=28+67.5*s.assemble;
    nose.scale.setScalar(Math.max(.001,s.assemble));nose.position.y=28+152.5*s.assemble;
    spine.visible=nose.visible=s.assemble>.04;
    plates.forEach(({hinge,hull,ribs},i)=>{
      const turn=phase(p,.34+i*.013,.59+i*.006);
      hinge.rotation.z=turn*(Math.PI/2-.14);
      hull.visible=p>.35;ribs.forEach(r=>r.visible=p>.16);
    });
    plateWaterMaterial.opacity=(1-phase(p,.38,.66))*.76;
    flame.visible=innerFlame.visible=s.ignition>0;
    flame.scale.set(1,.1+s.ignition*.9,1);innerFlame.scale.copy(flame.scale);
    flameMaterial.uniforms.uPower.value=s.ignition;flameMaterial.uniforms.uTime.value=reduced?0:p*33;
    glow.intensity=s.ignition*850;
    sprayMaterial.opacity=phase(p,.39,.62)*(1-phase(p,.8,.88))*.72;
    for(let i=0;i<650;i++){
      const t=(noise(i,21)+p*(i<300?5:3))%1;
      if(i<300){
        const a=i*2.399963,r=35+t*110,y=22+Math.sin(t*Math.PI)*(25+s.ignition*90);
        sprayPositions.set([Math.cos(a)*r,y,Math.sin(a)*r],i*3);
      }else{
        const j=i%6,a=j/6*TAU,turn=plates[j].hinge.rotation.z,r=45+noise(i,18)*(sectorRadii[j]-45);
        const radial=38+(r-38)*Math.cos(turn),z=(noise(i,27)-.5)*r*.65;
        sprayPositions.set([Math.cos(a)*radial-Math.sin(a)*z,lift+22+(r-38)*Math.sin(turn)-t*t*130,Math.sin(a)*radial+Math.cos(a)*z],i*3);
      }
    }
    sprayGeometry.attributes.position.needsUpdate=true;
    foamMaterial.opacity=s.ignition*(1-s.space)*.55;
    waves.forEach((wave,i)=>wave.scale.setScalar(30+((p*2.8+i/4)%1)*210));
    landscape.visible=p<.89;planet.visible=p>.8;stars.position.y=lift;
    remainingWaterMaterial.opacity=phase(p,.41,.61)*.72;
    starsMaterial.opacity=s.space;scene.background.copy(day).lerp(night,s.space);
    scene.fog.color.copy(scene.background);scene.fog.far=1050+s.space*3000;
    const pull=phase(p,.13,.4),follow=phase(p,.63,.79);
    camera.position.copy(near).lerp(wide,pull).lerp(launch,follow);camera.position.y+=lift;
    target.set(0,8+phase(p,.26,.62)*70+lift,0);
    camera.position.sub(target).multiplyScalar(Math.max(1,1.25/camera.aspect)).add(target);camera.lookAt(target);
    curtainMaterial.uniforms.uOpacity.value=s.blackout;
  }};
}
