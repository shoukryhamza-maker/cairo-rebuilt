// Keeps the game smooth: leaves out what cannot be seen, does not work out again where unmoving things stand, holds an even beat, and picks a picture quality the device can keep up with.
import * as T from 'three';
export function initSpeed({R,S,cam,phone}){
 // ---- what is worth drawing. Only the main picture is trimmed; shadows still come from things outside the view
 let main=false,far=1e9,px=0,py=0,pz=0,shX=0,shY=0,shZ=0,shDist=0;const io=T.Frustum.prototype.intersectsObject,sp=new T.Sphere;
 R.__shCull=(x,y,z,d)=>{shX=x;shY=y;shZ=z;shDist=d};
 R.setOpaqueSort((a,b)=>{if(a.groupOrder!==b.groupOrder)return a.groupOrder-b.groupOrder;if(a.renderOrder!==b.renderOrder)return a.renderOrder-b.renderOrder;
  if(a.renderOrder===21){const ua=a.object.userData,ub=b.object.userData,at=ua&&ua.tx!==undefined,bt=ub&&ub.tx!==undefined;if(at!==bt)return at?-1:1;if(at)return((ua.tx-px)**2+(ua.tz-pz)**2)-((ub.tx-px)**2+(ub.tz-pz)**2)}
  return a.material.id!==b.material.id?a.material.id-b.material.id:a.z!==b.z?a.z-b.z:a.id-b.id});
 const ball=o=>{if(o.__ws)return o.__ws;if(o.boundingSphere!==undefined){if(o.boundingSphere===null)o.computeBoundingSphere();return sp.copy(o.boundingSphere).applyMatrix4(o.matrixWorld)}const g=o.geometry;if(g.boundingSphere===null)g.computeBoundingSphere();sp.copy(g.boundingSphere).applyMatrix4(o.matrixWorld);if(o.__s&&o.__n>40)o.__ws=sp.clone();return sp};
 // instanced sets were always drawn, wherever you looked. A small set is left out when none of its copies is in view
 const some=(o,F)=>{const n=o.count;if(n===0)return false;if(n>72)return true;const g=o.geometry;if(g.boundingSphere===null)g.computeBoundingSphere();const r0=g.boundingSphere.radius+g.boundingSphere.center.length()+.6,a=o.instanceMatrix.array,w=o.pk?o.pk.stride:16,P=F.planes;for(let i=0,q=0;i<n;i++,q+=w){const sx=Math.hypot(a[q],a[q+1],a[q+2]),sy=Math.hypot(a[q+4],a[q+5],a[q+6]),sz=Math.hypot(a[q+8],a[q+9],a[q+10]),s=Math.max(sx,sy,sz);if(s===0)continue;const x=a[q+12],y=a[q+13],z=a[q+14];if(x===0&&z===0)return true;const r=r0*s;let k=0;for(;k<6;k++){const p=P[k],m=p.normal;if(m.x*x+m.y*y+m.z*z+p.constant<-r)break}if(k===6)return true}return false};
 T.Frustum.prototype.intersectsObject=function(o){if(api.all)return o.isInstancedMesh&&(o.__all||!o.boundingSphere)?true:io.call(this,o);if(o.isInstancedMesh){if(o.count===0)return false;if(o.__all)return o.parent===S&&(main||o.count<=72)?some(o,this):true}
  if(!main){if(shDist>0&&(!o.isInstancedMesh||(!o.__all&&o.count<=72))){const b=ball(o),c=b.center;if(Math.hypot(c.x-shX,c.y-shY,c.z-shZ)>shDist+b.radius)return false}return io.call(this,o)}const b=ball(o);if(!this.intersectsSphere(b))return false;const c=b.center,d=Math.hypot(c.x-px,c.y-py,c.z-pz)-b.radius;return d<60||(d<far||o.material.fog===false)&&b.radius>d*.0011};
 // ---- the ground is laid in up to twelve coats, and each used to be worked out in full, light and shadow and all, before the next one, a wall or a car covered it. Now everything
 // that stands goes first and leaves a mark where it is. Then come the coats, top one first, and each fills only what has no mark yet; the sky takes the rest
 let coats=false,mark=null;const dm=new T.MeshBasicMaterial({colorWrite:false}),gl0=R.getContext();
 // within one coat, too, what was painted last must now come first
 const flip=g=>{if(g.__f)return;g.__f=1;const I=g.index;if(!I){const n=g.attributes.position.count,x=new Uint32Array(n);for(let i=0;i<n;i+=3){x[i]=n-3-i;x[i+1]=n-2-i;x[i+2]=n-1-i}g.setIndex(new T.BufferAttribute(x,1));return}const a=I.array;for(let i=0,j=a.length-3;i<j;i+=3,j-=3)for(let k=0;k<3;k++){const t=a[i+k];a[i+k]=a[j+k];a[j+k]=t}I.needsUpdate=true};
 const coat=c=>{const m=c.material;if(!c.isMesh||c.isInstancedMesh||Array.isArray(m)||m.transparent)return;if(!m.__g){if(c.renderOrder<1||c.renderOrder>=14||m.depthTest!==m.depthWrite||m.isShaderMaterial)return;m.__g=m.depthTest?2:1;m.stencilWrite=true;m.stencilFunc=T.EqualStencilFunc;m.stencilRef=0;m.stencilZPass=T.IncrementStencilOp;if(m.__g===2){m.depthWrite=false;m.polygonOffset=true;m.polygonOffsetFactor=m.polygonOffsetUnits=-1}}
  flip(c.geometry);if(c.renderOrder<14)c.renderOrder=60-c.renderOrder;if(m.__g===2&&!c.__d){const d=c.__d=new T.Mesh(c.geometry,dm);d.renderOrder=-3;d.raycast=()=>{};c.add(d)}};
 const ground=sky=>{coats=true;mark=new T.Mesh(new T.BufferGeometry().setAttribute('position',new T.BufferAttribute(new Float32Array(9),3)),dm);mark.frustumCulled=false;mark.renderOrder=-2;mark.onAfterRender=()=>{const st=R.state;st.disable(gl0.STENCIL_TEST);st.buffers.stencil.reset();gl0.enable(gl0.STENCIL_TEST);gl0.stencilMask(255);gl0.stencilFunc(gl0.ALWAYS,1,255);gl0.stencilOp(gl0.KEEP,gl0.KEEP,gl0.REPLACE)};S.add(mark);
  const m=sky.material;m.stencilWrite=true;m.stencilFunc=T.EqualStencilFunc;m.stencilRef=0;sky.renderOrder=90;for(const c of [...C])if(c.isMesh)coat(c)};
 // ---- unmoving things keep their place until something about them changes
 const um=T.Object3D.prototype.updateMatrixWorld,C=S.children;
 S.updateMatrixWorld=function(force){if(force||this.matrixWorldNeedsUpdate)return um.call(this,force);for(let i=0;i<C.length;i++){const c=C[i];if(!c.visible)continue;if(!c.__w&&api.fresh&&!c.isLight){c.__w=true;api.fresh(c)}if(c.isInstancedMesh&&!c.frustumCulled&&!c.__all){c.__all=true;c.frustumCulled=true}
   if(c.children.length||!c.isMesh||!c.matrixAutoUpdate){c.updateMatrixWorld(false);continue}const p=c.position,q=c.quaternion,s=c.scale,k=c.__s;
   if(k&&k[0]===p.x&&k[1]===p.y&&k[2]===p.z&&k[3]===q.x&&k[4]===q.y&&k[5]===q.z&&k[6]===q.w&&k[7]===s.x&&k[8]===s.y&&k[9]===s.z){if(c.__n<99)c.__n++;continue}
   if(!k&&coats)coat(c);const w=k||(c.__s=new Float64Array(10));w[0]=p.x;w[1]=p.y;w[2]=p.z;w[3]=q.x;w[4]=q.y;w[5]=q.z;w[6]=q.w;w[7]=s.x;w[8]=s.y;w[9]=s.z;c.__n=0;c.__ws=undefined;c.updateMatrixWorld(true)}};
 const sm=R.shadowMap,sr=sm.render;sm.render=function(...a){main=false;try{return sr.apply(this,a)}finally{shDist=0}};
 const view=()=>{const e=cam.matrixWorld.elements;px=e[12];py=e[13];pz=e[14];far=S.fog?S.fog.far*1.01:1e9;main=true};
 // ---- an even beat. On a 120 Hz screen a picture that takes 13 ms would come after 2 beats, then 3, then 2: that is what looks like stutter. So every picture gets the same number of beats
 let lr=0,ld=0,hz=[],T0=16.7,div=1,easy=0;
 const beat=now=>{const g=now-lr;lr=now;if(g>2&&g<40){hz.push(g);if(hz.length>=90){hz.sort((a,b)=>a-b);T0=Math.min(16.9,Math.max(4,hz[18]));hz=[];const n=Math.max(1,Math.round(16.67/T0));div=easy===1?1:n}}if(now-ld<div*T0-T0*.5)return false;ld=now;return true};
 // ---- how long the graphics chip needs, where the browser tells
 const gl=R.getContext(),X=gl.getExtension&&gl.getExtension('EXT_disjoint_timer_query_webgl2'),Q=[];let qn=0,gpu=0,open=null;
 const begin=()=>{if(X&&++qn%12===0&&Q.length<4){open=gl.createQuery();gl.beginQuery(X.TIME_ELAPSED_EXT,open)}},end=()=>{if(open){gl.endQuery(X.TIME_ELAPSED_EXT);Q.push(open);open=null}while(Q.length&&gl.getQueryParameter(Q[0],gl.QUERY_RESULT_AVAILABLE)){const q=Q.shift();if(!gl.getParameter(X.GPU_DISJOINT_EXT)){const v=gl.getQueryParameter(q,gl.QUERY_RESULT)/1e6;gpu=gpu?gpu*.7+v*.3:v}gl.deleteQuery(q)}};
 // ---- which part is too slow, and what to do about it. Each step is a trial: one that brings nothing is taken back, so the picture is never made coarser for no gain
 let gaps=[],cpu=0,good=0,bad=0,skip=3,trial=null,down=null,rest=0,noUp=0,wait=40,ups=0,log=[];
 const clear=()=>{gaps=[];cpu=0},reset=()=>{clear();good=bad=0;skip=3;trial=down=null;noUp=ups=rest=0;wait=40;easy=0},note=(a,l,c,...w)=>{log.push([+a.toFixed(1),+l.toFixed(2),+c.toFixed(1),+gpu.toFixed(1),...w]);if(log.length>40)log.shift()};
 // what one sees as lag is not the average but the pictures that come late, so those are counted: goal is under one in sixteen
 // less: {cpu(), gpu()} each make one thing cheaper and say whether anything was left to do; more() makes the picture finer; keep() and put() remember and restore it
 const judge=(gap,work,L)=>{if(gap>200){clear();return}gaps.push(gap);cpu+=work;const N=30;if(gaps.length<N)return;const c=cpu/N,goal=div*T0;gaps.sort((x,y)=>x-y);let a=0,l=0;for(let i=0;i<N-3;i++)a+=gaps[i];a/=N-3;const p95=gaps[Math.min(N-1,Math.floor(N*.95))];for(const g of gaps)if(g>goal*1.28)l++;l/=N;clear();if(skip>0){skip--;return}
  const mark=l+Math.max(0,a/goal-1),late=l>.08||p95>goal*1.25||a>goal*1.08;if(noUp>0)noUp--;if(rest>0)rest--;
  if(trial){const t=trial;trial=null;if(l>.065){L.put(t.s);noUp=wait;wait=Math.min(600,wait*2);skip=1;note(a,l,c,'back');return}}
  // one step alone often shows nothing, because a picture that is a little late waits for the next beat all the same. So it goes on down until all is even; if the bottom is reached and nothing was won, the finer picture comes back
  if(late){good=0;if(++bad<2&&a<goal*1.3&&!down)return;bad=0;if(easy===1){easy=2;div=Math.max(1,Math.round(16.67/T0));skip=2;return}if(rest)return;if(!down)down={s:L.keep(),m:mark};const heavy=c>goal*.7&&!(gpu>goal*.75&&gpu>c*1.2);for(const k of heavy?['cpu','gpu']:['gpu','cpu']){const did=L[k]();if(did){skip=1;noUp=Math.max(noUp,12);note(a,l,c,k,did);return}}if(mark>down.m*.75){L.put(down.s);note(a,l,c,'no gain')}down=null;rest=60;return}
  down=null;bad=0;if(++good>=4){good=0;if(!phone&&div>1&&!easy&&c<T0*.55&&gpu&&gpu<T0*.6){easy=1;return}if(!noUp&&ups<12&&(gpu?gpu<goal*.8:c<goal*.45)){const s=L.keep();if(L.more()){ups++;trial={up:1,s};skip=1;note(a,l,c,'up')}}}};
 const api={all:false,fresh:null,ground,flip,view,beat,begin,end,judge,reset,done(){main=false},get info(){return{hz:Math.round(1e3/T0),div,gpu:+gpu.toFixed(1),log}}};
 return api}
