import { random, solidDensity } from './world-data.js';

export const FISH_HABITATS = [
  { center: [-22,-22,35], radius: 17, height: 6, clearance: 1.65, speed: 1.7 },
  { center: [75,-40,-62], radius: 16, height: 3, clearance: 1.65, speed: 1.4 },
  { center: [92,-42,-66], radius: 11, height: 2, clearance: 4.2, speed: .85 },
];

const STEP = 1/30, MAX_STEPS = 6;
const shell = [];
for(let x=-1;x<=1;x++) for(let y=-1;y<=1;y++) for(let z=-1;z<=1;z++) {
  const length=Math.hypot(x,y,z)||1;
  shell.push([x/length,y/length,z/length]);
}

// Fixed ticks, local waypoints and a swept, inflated body keep stalls from
// becoming teleports. The field includes cave roofs, not just lakebed height.
export function createWildlifeSchool({ seed = 8147, field = solidDensity } = {}) {
  const rng = random(seed), members = [];
  let accumulator = 0, clock = 0, probes = 0;
  function clear(body,x,y,z) {
    const [cx,cy,cz] = body.center;
    if (!Number.isFinite(x+y+z) || Math.hypot(x-cx,z-cz)>body.radius || Math.abs(y-cy)>body.height || y+body.clearance>-.7) return false;
    for (const p of shell) {
      probes++;
      if (!(field(x+p[0]*body.clearance,y+p[1]*body.clearance,z+p[2]*body.clearance)<-.45)) return false;
    }
    return true;
  }
  function candidate(body, target, centered = false) {
    const angle=rng()*Math.PI*2, radius=Math.sqrt(rng())*body.radius*.82;
    target.x=body.center[0]+(centered?0:Math.cos(angle)*radius);
    target.y=body.center[1]+(rng()*2-1)*body.height*.85;
    target.z=body.center[2]+(centered?0:Math.sin(angle)*radius);
    return clear(body,target.x,target.y,target.z);
  }
  function recover(body, attempts) {
    for(let i=0;i<attempts;i++) if(candidate(body,body.goal,i===0)) {
      Object.assign(body.position,body.goal);
      body.active=true;body.vx=body.vy=body.vz=0;
      return true;
    }
    return false;
  }
  function add({ center, radius, height = 3, clearance = 1.65, speed = 1.5, group = 0, position }) {
    const body={
      center, radius, height, clearance, speed, group,
      position: position ? {x:position[0],y:position[1],z:position[2]} : {x:center[0],y:center[1],z:center[2]},
      goal:{x:0,y:0,z:0}, vx:0,vy:0,vz:0, nx:0,ny:0,nz:0,
      yaw:rng()*Math.PI*2, nextGoal:0, retryAt:0, active:false,
    };
    if(position && clear(body,body.position.x,body.position.y,body.position.z)) body.active=true;
    else recover(body,64);
    Object.assign(body.goal,body.position);
    members.push(body);
    return body;
  }
  function tick() {
    clock+=STEP;
    for(const body of members) {
      if(body.captureState&&body.captureState!=='active')continue;
      if(!body.active) {
        if(clock>=body.retryAt) {recover(body,4);body.retryAt=clock+1;}
        continue;
      }
      const p=body.position;
      if(clock>=body.nextGoal || Math.hypot(body.goal.x-p.x,body.goal.y-p.y,body.goal.z-p.z)<2) {
        // A failed waypoint never overwrites the last safe target.
        const gx=body.goal.x,gy=body.goal.y,gz=body.goal.z;
        if(!candidate(body,body.goal)) {body.goal.x=gx;body.goal.y=gy;body.goal.z=gz;}
        body.nextGoal=clock+5+rng()*8;
      }
      let dx=body.goal.x-p.x,dy=(body.goal.y-p.y)*.65,dz=body.goal.z-p.z;
      const distance=Math.hypot(dx,dy,dz)||1;
      dx=dx/distance*body.speed;dy=dy/distance*body.speed;dz=dz/distance*body.speed;
      let sx=0,sy=0,sz=0,ax=0,az=0,cx=0,cz=0,count=0;
      for(const other of members) {
        if(other===body || !other.active || other.group!==body.group) continue;
        const ox=p.x-other.position.x,oy=p.y-other.position.y,oz=p.z-other.position.z,d2=ox*ox+oy*oy+oz*oz;
        if(d2>100) continue;
        count++;ax+=other.vx;az+=other.vz;cx+=other.position.x;cz+=other.position.z;
        if(d2<16) {
          // Give coincident initial members a deterministic escape direction.
          const force=1/Math.max(.3,d2);
          sx+=(d2<.001?Math.cos(body.yaw):ox)*force;
          sy+=oy*force;sz+=(d2<.001?Math.sin(body.yaw):oz)*force;
        }
      }
      if(count) {dx+=sx*1.4+(ax/count-body.vx)*.2+(cx/count-p.x)*.045;dy+=sy;dz+=sz*1.4+(az/count-body.vz)*.2+(cz/count-p.z)*.045;}
      const length=Math.hypot(dx,dy,dz)||1, scale=Math.min(1,body.speed/length);
      const blend=1-Math.exp(-STEP*1.5);
      body.nx=body.vx+(dx*scale-body.vx)*blend;
      body.ny=body.vy+(dy*scale-body.vy)*blend;
      body.nz=body.vz+(dz*scale-body.vz)*blend;
    }
    for(const body of members) {
      if(body.captureState&&body.captureState!=='active')continue;
      if(!body.active) continue;
      const p=body.position;
      let dx=body.nx*STEP,dy=body.ny*STEP,dz=body.nz*STEP,accepted=false;
      // Try the intended course, then two gentle horizontal deflections.
      for(let attempt=0;attempt<3;attempt++) {
        if(attempt) {
          const angle=attempt===1?.7:-1.4,c=Math.cos(angle),s=Math.sin(angle),x=dx;
          dx=x*c-dz*s;dz=x*s+dz*c;
        }
        if(clear(body,p.x+dx*.5,p.y+dy*.5,p.z+dz*.5) && clear(body,p.x+dx,p.y+dy,p.z+dz)) {
          p.x+=dx;p.y+=dy;p.z+=dz;
          body.vx=dx/STEP;body.vy=dy/STEP;body.vz=dz/STEP;
          if(Math.hypot(dx,dz)>.00001) body.yaw=Math.atan2(body.vx,body.vz);
          accepted=true;break;
        }
      }
      if(!accepted) {
        body.vx=body.vy=body.vz=0;body.nextGoal=0;
        Object.assign(body.goal,body.position);
      }
    }
  }
  return {
    add, members,
    update(dt) {
      probes=0;
      if(!Number.isFinite(dt) || dt<=0) return;
      accumulator+=Math.min(dt,STEP*MAX_STEPS);
      let steps=0;
      while(accumulator+1e-10>=STEP && steps<MAX_STEPS) {tick();accumulator=Math.max(0,accumulator-STEP);steps++;}
    },
    get probes(){return probes;},
  };
}
