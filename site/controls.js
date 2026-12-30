// Map-style camera: the ground you grab stays under your finger. Metres, y up, z south.
import * as T from 'three';
const clamp=T.MathUtils.clamp,V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),UP=V(0,1,0);
const BOX=[-13300,2400,-1650,9600],NEAR=25,FAR=13000;
export function mapControls(cam,el,{ground,calm,start,change}){
const target=V(),vel=V(),P=new Map(),d=V(),a=V(),b=V(),sp=new T.Spherical();
let two=null,zoom=0,zx=0,zy=0,moved=0,many=false,orbit=false,ease=null,last=0,home=true;
const keys={},hold={zoom:0,turn:0};
const floor=()=>ground(target.x,-target.z);
// where a screen point meets the ground; near the horizon it keeps moving at a steady rate instead of racing off
const off=(x,y,lim,out)=>{const t=Math.tan(cam.fov*Math.PI/360),h=Math.max(12,cam.position.y-floor()),nx=(x/innerWidth*2-1)*t*cam.aspect;
 const dir=ny=>d.set(nx,ny*t,-1).applyQuaternion(cam.quaternion);let ny=1-y/innerHeight*2;dir(ny);let s=-d.y/d.length(),ex=0;
 if(s<lim){let lo=-3,hi=ny;for(let i=0;i<18;i++){const m=(lo+hi)/2;dir(m);-d.y/d.length()<lim?hi=m:lo=m}ex=(ny-lo)*h*2.2/lim;dir(lo)}
 const dy=Math.max(1e-4,-d.y);out.copy(d).multiplyScalar(h/dy);out.y=0;if(ex){const l=Math.hypot(out.x,out.z)||1;out.multiplyScalar((l+ex)/l)}else for(let i=0;i<3;i++){const g=ground(cam.position.x+out.x,-(cam.position.z+out.z));out.copy(d).multiplyScalar(Math.max(6,cam.position.y-g)/dy);out.y=0}return out};
const look=()=>{if(cam.position.distanceToSquared(target)>1e-6)cam.lookAt(target);cam.updateMatrixWorld()};
const slide=(x,z)=>{const g=floor(),X=clamp(target.x+x,BOX[0],BOX[1])-target.x,Z=clamp(target.z+z,BOX[2],BOX[3])-target.z;target.x+=X;target.z+=Z;const r=floor()-g;target.y+=r;cam.position.x+=X;cam.position.y+=r;cam.position.z+=Z;change()};
const drag=(x0,y0,x1,y1)=>{off(x0,y0,.18,a);off(x1,y1,.18,b);a.sub(b);const m=cam.position.distanceTo(target)*1.2+80;a.clampLength(0,m);slide(a.x,a.z);return a};
const scale=(k,x,y)=>{const D=cam.position.distanceTo(target);k=clamp(k,NEAR/D,FAR/D);if(Math.abs(k-1)<1e-5)return;const A=off(x,y,.25,V()).add(cam.position);A.y=target.y;
 cam.position.sub(A).multiplyScalar(k).add(A);target.sub(A).multiplyScalar(k).add(A);slide(0,0)};
const spin=(r,A)=>{const all=A?[cam.position,target]:[cam.position];A=(A||target).clone();for(const v of all)v.sub(A).applyAxisAngle(UP,r).add(A);look();change()};
const tilt=r=>{sp.setFromVector3(d.copy(cam.position).sub(target));sp.phi=clamp(sp.phi+r,.06,1.5);cam.position.setFromSpherical(sp).add(target);look();change()};
const pair=()=>{const [p,q]=[...P.values()];return{x:(p.x+q.x)/2,y:(p.y+q.y)/2,l:Math.hypot(p.x-q.x,p.y-q.y)||1,r:Math.atan2(q.y-p.y,q.x-p.x),p:p.y,q:q.y}};
const wrap=r=>Math.atan2(Math.sin(r),Math.cos(r));
el.addEventListener('contextmenu',e=>e.preventDefault());
el.addEventListener('pointerdown',e=>{if(!api.enabled)return;start();ease=null;zoom=0;vel.set(0,0,0);if(!P.size){many=false;moved=0}
 try{el.setPointerCapture(e.pointerId)}catch{}P.set(e.pointerId,{x:e.clientX,y:e.clientY});orbit=e.pointerType==='mouse'&&(e.button===2||e.button===1||e.shiftKey||e.ctrlKey||e.metaKey);
 if(e.button===1)e.preventDefault();if(P.size===2){many=true;two={o:pair(),n:pair(),mode:0}}last=e.timeStamp;el.style.cursor='grabbing'});
el.addEventListener('pointermove',e=>{const p=P.get(e.pointerId);if(!p||!api.enabled)return;const x=p.x,y=p.y;p.x=e.clientX;p.y=e.clientY;moved+=Math.hypot(p.x-x,p.y-y);
 if(P.size===1){if(orbit){spin(-(p.x-x)*.005);tilt(-(p.y-y)*.004);return}const m=drag(x,y,p.x,p.y),dt=Math.max(.004,(e.timeStamp-last)/1000);last=e.timeStamp;if(dt<.12)vel.lerp(d.copy(m).divideScalar(dt),.45);return}
 if(P.size!==2||!two)return;const o=two.o,n=pair(),l=two.n,tw=wrap(n.r-o.r),pinch=Math.abs(Math.log(n.l/o.l));
 if(!two.mode){const u=n.p-o.p,v=n.q-o.q;if(pinch>.09||Math.abs(tw)>.12||Math.abs(n.x-o.x)>16)two.mode=1;else if(u*v>0&&Math.min(Math.abs(u),Math.abs(v))>9)two.mode=2;else return;two.n=n;return}
 if(two.mode===2)tilt(-(n.y-l.y)*.006);else{drag(l.x,l.y,n.x,n.y);scale(l.l/n.l,n.x,n.y);const A=off(n.x,n.y,.25,V()).add(cam.position);A.y=target.y;spin(wrap(n.r-l.r),A)}two.n=n});
const up=e=>{if(!P.delete(e.pointerId))return;if(P.size===2)two={o:pair(),n:pair(),mode:0};else two=null;if(!P.size){el.style.cursor='';orbit=false;if(calm||many||e.type!=='pointerup'||e.timeStamp-last>90)vel.set(0,0,0);else vel.clampLength(0,cam.position.distanceTo(target)*1.2)}else vel.set(0,0,0)};
el.addEventListener('pointerup',up);el.addEventListener('pointercancel',up);
el.addEventListener('wheel',e=>{e.preventDefault();if(!api.enabled)return;start();ease=null;vel.set(0,0,0);const k=e.deltaMode===1?18:e.deltaMode===2?300:1;zoom=clamp(zoom+clamp(e.deltaY*k,-240,240)*(e.ctrlKey?.009:.0019),-1.6,1.6);zx=e.clientX;zy=e.clientY},{passive:false});
const typing=e=>e.ctrlKey||e.metaKey||e.altKey||/INPUT|TEXTAREA|SELECT/.test(e.target.tagName||'');
addEventListener('keydown',e=>{if(!api.enabled||typing(e))return;keys[e.code]=1;if(/^Arrow/.test(e.code)){e.preventDefault()}});addEventListener('keyup',e=>{keys[e.code]=0});addEventListener('blur',()=>{for(const k in keys)keys[k]=0;hold.zoom=hold.turn=0});
const api={target,enabled:true,hold,
 get tapped(){return !many&&moved<(matchMedia('(pointer:coarse)').matches?12:7)},
 stop(){vel.set(0,0,0);zoom=0;ease=null;two=null;P.clear();hold.zoom=hold.turn=0;for(const k in keys)keys[k]=0},
 step(what){start();vel.set(0,0,0);if(what==='in'||what==='out'){zoom=clamp(zoom+(what==='in'?-.6:.6),-1.6,1.6);zx=innerWidth/2;zy=innerHeight/2}else if(what==='turn')ease={turn:Math.PI/4,phi:0};else if(what==='tilt'){sp.setFromVector3(d.copy(cam.position).sub(target));ease={turn:0,phi:(sp.phi>.45?.06:1.05)-sp.phi}}},
 closer(x,y){start();vel.set(0,0,0);zoom=-.75;zx=x;zy=y},
 update(dt=0){if(api.enabled&&dt){const k=c=>keys[c]?1:0,fx=k('ArrowRight')+k('KeyD')-k('ArrowLeft')-k('KeyA'),fy=k('ArrowUp')+k('KeyW')-k('ArrowDown')-k('KeyS'),q=k('KeyE')-k('KeyQ'),zk=k('Minus')+k('NumpadSubtract')-k('Equal')-k('NumpadAdd')+hold.zoom,fast=k('ShiftLeft')+k('ShiftRight')?2.2:1;
   if(fx||fy||q||zk){start();ease=null}
   if(fx||fy){const s=cam.position.distanceTo(target)*.75*fast*dt/Math.hypot(fx,fy);d.set(0,0,-1).applyQuaternion(cam.quaternion);if(Math.hypot(d.x,d.z)<.05)d.set(0,1,0).applyQuaternion(cam.quaternion);d.y=0;d.normalize();slide((d.x*fy-d.z*fx)*s,(d.z*fy+d.x*fx)*s)}
   if(q||hold.turn)spin((q*-1+hold.turn)*1.1*dt);if(zk)scale(Math.exp(zk*1.25*dt),innerWidth/2,innerHeight/2);
   if(!P.size&&vel.lengthSq()>.01){slide(vel.x*dt,vel.z*dt);vel.multiplyScalar(Math.exp(-dt*4.2));if(vel.length()<cam.position.distanceTo(target)*.004)vel.set(0,0,0)}
   if(zoom){const z=calm?zoom:zoom*(1-Math.exp(-dt*11));scale(Math.exp(z),zx,zy);zoom-=z;if(Math.abs(zoom)<.002)zoom=0}
   if(ease){const f=calm?1:1-Math.exp(-dt*8),t=ease.turn*f,p=ease.phi*f;if(t)spin(t);if(p)tilt(p);ease.turn-=t;ease.phi-=p;if(Math.abs(ease.turn)+Math.abs(ease.phi)<.004)ease=null}}
  look()}};
return api}
