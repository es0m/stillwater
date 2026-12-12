import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { random } from './world-data.js';

const TAU=Math.PI*2;
function combine(parts){
  for(const g of parts){
    const normals=g.attributes.normal,p=g.attributes.position;
    g.computeBoundingBox();const center=g.boundingBox.getCenter(new THREE.Vector3()),fallback=new THREE.Vector3();
    for(let i=0;i<normals.count;i++)if(Math.hypot(normals.getX(i),normals.getY(i),normals.getZ(i))<.001){
      fallback.fromBufferAttribute(p,i).sub(center).normalize();
      if(!fallback.lengthSq())fallback.set(0,1,0);
      normals.setXYZ(i,fallback.x,fallback.y,fallback.z);
    }
    if(!g.hasAttribute('color')){
      const p=g.attributes.position,c=[];
      for(let i=0;i<p.count;i++){const shade=.6+.4*Math.min(1,Math.max(0,p.getY(i))/1.5);c.push(shade,shade,shade);}
      g.setAttribute('color',new THREE.Float32BufferAttribute(c,3));
    }
  }
  const result=mergeGeometries(parts);
  for(const g of parts)g.dispose();
  return result;
}
function tube(parts,start,end,radius,rng,segments=4,sides=6){
  const mid=start.clone().lerp(end,.5);mid.x+=(rng()-.5)*start.distanceTo(end)*.13;
  const curve=new THREE.QuadraticBezierCurve3(start,mid,end),g=new THREE.TubeGeometry(curve,segments,radius,sides,false),p=g.attributes.position;
  for(let i=0;i<p.count;i++){
    const t=Math.floor(i/(sides+1))/segments,axis=curve.getPointAt(t),taper=1-t*.58;
    p.setXYZ(i,axis.x+(p.getX(i)-axis.x)*taper,axis.y+(p.getY(i)-axis.y)*taper,axis.z+(p.getZ(i)-axis.z)*taper);
  }
  g.computeVertexNormals();parts.push(g);
}
function finishWallCoral(parts){
  const g=combine(parts),p=g.attributes.position;
  g.computeBoundingBox();
  let radius=0;
  for(let i=0;i<p.count;i++)radius=Math.max(radius,Math.hypot(p.getX(i),p.getZ(i)));
  const scale=Math.min(1,.9/radius,1.85/(g.boundingBox.max.y-g.boundingBox.min.y));
  g.translate(0,-g.boundingBox.min.y,0);
  g.scale(scale,scale,scale);g.computeBoundingBox();g.computeBoundingSphere();
  return g;
}

export function lSystemCoralGeometry(seed=1,fan=false){
  const rng=random(seed),parts=[],up=new THREE.Vector3(0,1,0),stack=[];
  const rule=fan?'F[+X]F[-X]':'F[+&X][-/X][^\\X]';
  let program='X';
  for(let i=0;i<4;i++)program=program.replaceAll('X',rule);
  const position=new THREE.Vector3(),orientation=new THREE.Quaternion();
  const axes={'+':[0,0,1],'-':[0,0,-1],'&':[1,0,0],'^':[-1,0,0],'/':[0,1,0],'\\':[0,-1,0]};
  let branches=0,tips=0;
  for(const symbol of program){
    if(symbol==='[')stack.push([position.clone(),orientation.clone()]);
    else if(symbol===']'){
      const [p,q]=stack.pop();position.copy(p);orientation.copy(q);
    }else if(axes[symbol]){
      const angle=(fan?.57:.48)*( .85+rng()*.3);
      orientation.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(...axes[symbol]),angle));
    }else if(symbol==='F'||symbol==='X'){
      const before=up.clone().applyQuaternion(orientation),direction=before.clone().lerp(up,fan?.1:.22).normalize();
      orientation.premultiply(new THREE.Quaternion().setFromUnitVectors(before,direction));
      const length=(fan?.21:.44)*Math.pow(.7,stack.length)*(.9+rng()*.2);
      const end=position.clone().addScaledVector(direction,length),radius=.066*Math.pow(.68,stack.length);
      tube(parts,position.clone(),end,radius,rng,3,6);position.copy(end);branches++;
      if(symbol==='X'){
        const r=radius*.95,g=new THREE.LatheGeometry([[0,0],[r,0],[r*1.6,r],[r*1.4,r*2],[r*.7,r*1.6],[r*.3,r*.6]].map(p=>new THREE.Vector2(...p)),7);
        g.applyQuaternion(orientation);g.translate(...end.toArray());parts.push(g);tips++;
      }
    }
  }
  const g=finishWallCoral(parts);g.userData={growth:'l-system',branches,tips};
  return g;
}

export function fractalPlateGeometry(seed=1){
  const rng=random(seed),parts=[];
  function grow(center,radius,depth,phase){
    const profile=[[0,-.035],[radius*.35,-.03],[radius*.75,-.015],[radius,0],[radius,.028],[radius*.75,.045],[radius*.35,.07],[0,.085]];
    const g=new THREE.LatheGeometry(profile.map(p=>new THREE.Vector2(...p)),64),p=g.attributes.position;
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),z=p.getZ(i),a=Math.atan2(z,x),t=Math.hypot(x,z)/radius;
      const fold=Math.sin(a*9+phase)*t*.045+Math.sin(t*35+a*3)*t*.009;
      p.setY(i,p.getY(i)+fold);
    }
    g.computeVertexNormals();g.translate(...center.toArray());parts.push(g);
    if(!depth)return;
    for(let i=0;i<3;i++){
      const a=phase+i*TAU/3+(rng()-.5)*.4;
      const child=center.clone().add(new THREE.Vector3(Math.cos(a)*radius*.84,radius*(.42+rng()*.12),Math.sin(a)*radius*.84));
      tube(parts,center.clone(),child,.028*Math.pow(.65,2-depth),rng,3,6);
      grow(child,radius*(.52+rng()*.06),depth-1,a+.7);
    }
  }
  tube(parts,new THREE.Vector3(),new THREE.Vector3(0,.24,0),.09,rng);
  grow(new THREE.Vector3(0,.24,0),.65,2,rng()*TAU);
  const g=finishWallCoral(parts);g.userData={growth:'fractal',plates:13};
  return g;
}
export function reefGeometry(seed,form){
  const rng=random(seed),parts=[];
  function polyp(point,r=.025){
    const g=new THREE.LatheGeometry([[0,0],[r,0],[r*1.25,r],[r,r*1.5],[r*.55,r*1.25],[r*.3,r*.6]].map(p=>new THREE.Vector2(...p)),8);
    g.translate(...point.toArray());parts.push(g);
  }
  function grow(start,direction,length,radius,depth,spread=1){
    const end=start.clone().addScaledVector(direction,length);tube(parts,start,end,radius,rng);
    if(!depth){polyp(end,radius*.9);return;}
    const count=depth===3?3:2;
    for(let i=0;i<count;i++){
      const a=i/count*TAU+rng()*1.7;
      const d=new THREE.Vector3(direction.x*.7+Math.cos(a)*spread,.65+rng()*.6,direction.z*.7+Math.sin(a)*spread).normalize();
      grow(end,d,length*(.63+rng()*.12),radius*.69,depth-1,spread);
    }
  }
  if(form===0)grow(new THREE.Vector3(),new THREE.Vector3(0,1,0),.46,.085,4,1.05);
  else if(form===1){
    const g=new THREE.SphereGeometry(.7,64,32),p=g.attributes.position;
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i),a=Math.atan2(z,x);
      const ridge=.035*Math.cos(a*17+Math.sin(y*17)*2.5)+.018*Math.cos(y*63+a*5),s=1+ridge;
      p.setXYZ(i,x*s,(y*.78+.57)*(1+ridge*.25),z*s);
    }
    g.computeVertexNormals();parts.push(g);
    for(let i=0;i<38;i++){const a=i*2.399,r=Math.sqrt(rng())*.6;polyp(new THREE.Vector3(Math.cos(a)*r,.57+Math.sqrt(.49-r*r)*.78,Math.sin(a)*r),.022);}
  }else if(form===2){
    for(let i=0;i<7;i++){
      const r=.42+rng()*.24,g=new THREE.LatheGeometry([[0,.01],[r*.4,0],[r,0],[r,.025],[r*.65,.08],[0,.105]].map(p=>new THREE.Vector2(...p)),64),p=g.attributes.position;
      for(let j=0;j<p.count;j++){
        const x=p.getX(j),z=p.getZ(j),a=Math.atan2(z,x),d=Math.hypot(x,z);
        p.setY(j,p.getY(j)+Math.sin(a*11+i)*d*.055+Math.sin(d*90)*.007);
      }
      g.computeVertexNormals();g.rotateZ((rng()-.5)*.24);g.translate(Math.cos(i*2.4)*.16,.08+i*.13,Math.sin(i*2.4)*.16);parts.push(g);
    }
    tube(parts,new THREE.Vector3(),new THREE.Vector3(0,.9,0),.09,rng);
  }else if(form===3){
    tube(parts,new THREE.Vector3(),new THREE.Vector3(0,.28,0),.1,rng);
    for(let i=0;i<9;i++){
      const a=i*2.399,d=new THREE.Vector3(Math.cos(a)*.35,1,Math.sin(a)*.35).normalize();
      grow(new THREE.Vector3(0,.12,0),d,.55+rng()*.25,.038,2,.48);
    }
  }else{
    const style=form-4,ribs=11+style*2,levels=7,nodes=[];
    tube(parts,new THREE.Vector3(),new THREE.Vector3(0,.24,0),.055,rng);
    for(let i=0;i<ribs;i++){
      const angle=(i/(ribs-1)-.5)*(style===2?1.45:2.35),row=[];
      for(let j=0;j<=levels;j++){
        const t=j/levels,waist=style===1?t*t:t;
        const x=Math.sin(angle)*waist*(style===2?.8:1)+(style===3?t*t*.43:0);
        const height=[1.05,1.35,1.45,.82][style];
        const y=.2+t*height*Math.cos(angle*(style===1?.4:.7));
        row.push(new THREE.Vector3(x,y,Math.sin(t*7+i)*.012));
        if(j)tube(parts,row[j-1],row[j],.014*(1-t*.55),rng,2,5);
      }
      nodes.push(row);
    }
    for(let i=1;i<ribs;i++)for(let j=1;j<=levels;j++){
      tube(parts,nodes[i-1][j],nodes[i][Math.min(levels,j+(i%2))],.0065,rng,2,5);
      if(j%2===0)polyp(nodes[i][j],.012);
    }
  }
  const g=combine(parts);g.computeBoundingBox();
  const box=g.boundingBox,s=box.getSize(new THREE.Vector3());
  g.translate(-(box.min.x+box.max.x)/2,-box.min.y,-(box.min.z+box.max.z)/2);
  let radius=0;const p=g.attributes.position;
  for(let i=0;i<p.count;i++)radius=Math.max(radius,Math.hypot(p.getX(i),p.getZ(i)));
  const horizontal=Math.min(1,.79/radius);
  g.scale(horizontal,Math.min(1,1.85/s.y),horizontal);
  g.computeBoundingBox();g.computeBoundingSphere();return g;
}

export function caveFormationGeometry(seed=1){
  const rng=random(seed),parts=[];
  for(let stem=0;stem<3;stem++){
    const h=stem? .22+rng()*.35:1,r=stem?.12+rng()*.1:.58,profile=[];
    for(let j=0;j<=24;j++){
      const t=j/24;
      profile.push(new THREE.Vector2(j===24?.004:r*Math.pow(1-t,1.35)*(.87+.09*Math.sin(t*49+seed)+.04*Math.sin(t*97)),h*t));
    }
    profile.unshift(new THREE.Vector2(0,0));
    const g=new THREE.LatheGeometry(profile,24),p=g.attributes.position;
    for(let i=0;i<p.count;i++){
      const y=p.getY(i),a=Math.atan2(p.getZ(i),p.getX(i)),fold=1+.09*Math.sin(a*9+y*7)+.035*Math.sin(a*17-y*15);
      p.setXYZ(i,p.getX(i)*fold+Math.sin(y*2+seed)*y*.05,y,p.getZ(i)*fold);
    }
    g.computeVertexNormals();
    if(stem){const a=stem*2.4+seed;g.translate(Math.cos(a)*.29,0,Math.sin(a)*.29);}
    parts.push(g);
  }
  return combine(parts);
}

export function iceFormationGeometry(seed=1,cluster=true){
  const rng=random(seed),parts=[],count=cluster?7:1;
  for(let i=0;i<count;i++){
    const h=i?.28+rng()*.52:1,r=(i?.07+rng()*.065:.19),profile=[[0,0],[r*.85,0],[r,.055*h],[r*.94,h*.7],[r*.78,h*.83],[0,h]];
    let g=new THREE.LatheGeometry(profile.map(p=>new THREE.Vector2(...p)),6);
    const p=g.attributes.position;
    for(let j=0;j<p.count;j++){
      const y=p.getY(j),a=Math.atan2(p.getZ(j),p.getX(j));
      const striation=1+.022*Math.sin(y*130+a*6+seed);
      p.setXYZ(j,p.getX(j)*striation,y,p.getZ(j)*striation);
    }
    g=g.toNonIndexed();g.computeVertexNormals();g=mergeVertices(g);
    if(i){const a=i*2.399;g.rotateZ((rng()-.5)*.55);g.rotateY(a);g.translate(Math.cos(a)*.2,.015,Math.sin(a)*.2);}
    parts.push(g);
  }
  const result=combine(parts);result.computeBoundingBox();
  result.translate(0,-result.boundingBox.min.y,0);result.computeBoundingBox();result.computeBoundingSphere();return result;
}
