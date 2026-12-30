// Light: sun shadows that are crisp where things touch the ground and soften with distance, and the streets at night,
// lit by the shops, signs, lamps and headlights that are really there. Works by patching three's own shader pieces, so
// every material in the city gets it without knowing about it.
import * as T from 'three';
import {hi,floors,isShop,signOf,WALL} from './facade.js';
const C=T.ShaderChunk;
// ==== what every lit material receives
C.shadowmap_pars_vertex+='\n#ifdef USE_SHADOWMAP\nvarying highp vec3 vShP;\n#endif\n';
C.shadowmap_vertex=C.shadowmap_vertex.replace(/#if NUM_DIR_LIGHT_SHADOWS > 0\s+#pragma unroll_loop_start[\s\S]*?#pragma unroll_loop_end\s+#endif/,'vShP=worldPosition.xyz;');
C.shadowmap_pars_fragment+=`
#ifdef USE_SHADOWMAP
varying highp vec3 vShP;
uniform highp sampler2D uShZ;uniform highp sampler2DShadow uShD;uniform mat3 uShR;uniform vec3 uShO;uniform vec4 uShC[4],uShQ[4];uniform vec4 uShN,uBdC,uBdM,uMtC,uMtQ,uMtA;
uniform sampler2D uLm0,uLm1;uniform vec4 uLmB,uLN,uBmP;uniform vec3 uBmD,uLmF;uniform mat4 uBmM;
float shJ(){return fract(52.9829189*fract(dot(gl_FragCoord.xy+uShN.w,vec2(.06711056,.00583715))));}
// Four nested maps share one picture. Each pixel takes the finest that covers it; the hand-over is dithered, so no edge shows.
// A first look finds what blocks the sun and how far away it is; that distance sets how wide the shadow's edge is.
// the kite's own shadow is worked out from its outline each frame, so it never trails behind it: sharp close by, soft and faint from high up
float birdSh(){vec3 q=uShR*(vShP-uShO)-uBdC.xyz;float dz=-q.z;if(uBdC.w<.01||dz<.10||abs(q.x)>4.||abs(q.y)>4.)return 1.;
 float u=abs(uBdM.x*q.x+uBdM.y*q.y),v=uBdM.z*q.x+uBdM.w*q.y,p=.012+dz*.0047,t=u/uBdC.w,w=max(abs(v-.06+.09*t*t)-.105*(1.-.5*t*t),u-uBdC.w),b=(length(vec2(u/.062,(v-.01)/.25))-1.)*.062,a=max(abs(v+.30)-.13,u-.045-.10*clamp(-v-.18,0.,.25));
 return 1.-(1.-smoothstep(-p,p,min(w,min(a,b))))*min(1.,.15/p)*smoothstep(.10,.22,dz);}
float sunSh0(vec3 N){
 vec3 q=uShR*(vShP-uShO),n=uShR*N;float j=shJ(),m=0.;int c=4;
 for(int i=0;i<4;i++){vec2 e=abs(q.xy-uShC[i].xy)*uShC[i].z;m=max(e.x,e.y);if(m<(i==3?.97:.95-.13*j)){c=i;break;}}
 if(c>3)return 1.;
 vec4 A=uShC[c],B=uShQ[c];float t=A.w;vec2 s=n.z>.1?-n.xy/n.z:vec2(0.);float sl=length(s);if(sl>4.){s*=4./sl;sl=4.;}
 // level ground casts nothing itself, so it needs almost no safety gap: shadows meet the foot of the wall
 float g=N.y>.995?.14:1.;q+=n*t*.6*g;float b=(t*(n.z>.1?.35+1.05*sl:2.5)+.004)*g;
 vec2 o=vec2(float(c&1),float(c>>1))*.5,uv=((q.xy-A.xy)*A.z*.5+.5)*.5+o,k=vec2(A.z*.25),lo=o+.0006,hi=o+.4994;uv.y*=uMtA.y;k.y*=uMtA.y;lo.y*=uMtA.y;hi.y*=uMtA.y;float zr=(B.x-q.z-b)*B.y;
 float a0=j*6.2831853,pen=t*.85,cv=1.;int nb=c==0?int(uShN.x):0,nt=c==0?int(uShN.y):c==1?max(4,int(uShN.y)/2):max(2,int(uShN.y)/3);
 if(nb>0){float R=max(.75,t*2.),sum=0.,cnt=0.;for(int i=0;i<nb;i++){float r=sqrt((float(i)+j*.8)/float(nb))*R,a=a0+float(i)*2.3999632;vec2 d=vec2(cos(a),sin(a))*r;float z=unpackRGBAToDepth(textureLod(uShZ,clamp(uv+d*k,lo,hi),0.)),f=zr-dot(d,s)*B.y;if(z<f){sum+=f-z;cnt+=1.;}}
  if(cnt<.5)return 1.;cv=min(1.,cnt*.5);pen=clamp(sum/cnt/B.y*uShN.z,t*.6,R);}
 float sh=0.;for(int i=0;i<nt;i++){float r=sqrt((float(i)+.5)/float(nt))*pen,a=a0+float(i)*2.3999632;vec2 d=vec2(cos(a),sin(a))*r;sh+=texture(uShD,vec3(clamp(uv+d*k,lo,hi),zr-dot(d,s)*B.y));}
 sh/=float(nt);sh=mix(1.,sh,cv);return c==3?mix(sh,1.,smoothstep(.78,.96,m)):sh;}
// the motorcycle and its rider have a small map of their own, drawn every frame, so their shadow moves exactly as they do
float bikeSh(vec3 N){vec3 q=uShR*(vShP-uShO);vec2 e=abs(q.xy-uMtC.xy)*uMtC.z;if(uMtC.z<=0.||max(e.x,e.y)>.97)return 1.;
 vec3 n=uShR*N;float t=uMtC.w,dz=max(0.,uMtQ.z-q.z),g=N.y>.995?.2:1.;vec2 s=n.z>.1?-n.xy/n.z:vec2(0.);float sl=length(s);if(sl>3.){s*=3./sl;sl=3.;}q+=n*t*.7*g;float b=(t*(.5+1.05*sl)+.004)*g,p=clamp(dz*.011,t*.9,.07),a0=shJ()*6.2831853,sh=0.;
 vec2 K=vec2(uMtA.x,uMtA.z),c=((q.xy-uMtC.xy)*uMtC.z*.5+.5);float zr=min(1.,(uMtQ.x-q.z-b)*uMtQ.y);
 for(int i=0;i<8;i++){float r=sqrt((float(i)+.5)/8.)*p,a=a0+float(i)*2.3999632;vec2 d=vec2(cos(a),sin(a))*r;sh+=texture(uShD,vec3(clamp(c+d*uMtC.z*.5,.002,.998)*K+vec2(0.,uMtA.y),zr-dot(d,s)*uMtQ.y));}
 return sh*.125;}
float sunSh(vec3 N){return sunSh0(N)*birdSh()*bikeSh(N);}
float lmH(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float lmNs(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(lmH(i),lmH(i+vec2(1,0)),f.x),mix(lmH(i+vec2(0,1)),lmH(i+vec2(1,1)),f.x),f.y);}
#endif
`;
C.lights_fragment_begin=C.lights_fragment_begin.replace(/#if \( NUM_DIR_LIGHTS > 0 \) && defined\( RE_Direct \)[\s\S]*?#pragma unroll_loop_end\s+#endif/,`
#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )
 {DirectionalLight directionalLight=directionalLights[0];getDirectionalLightInfo(directionalLight,directLight);
 #ifdef USE_SHADOWMAP
 if(receiveShadow&&dot(geometryNormal,directLight.direction)>0.)directLight.color*=sunSh(inverseTransformDirection(nonPerturbedNormal,viewMatrix));
 #endif
 RE_Direct(directLight,geometryPosition,geometryNormal,geometryViewDir,geometryClearcoatNormal,material,reflectedLight);}
#endif
`)+`
#if defined( USE_SHADOWMAP ) && defined( RE_IndirectDiffuse )
irradiance*=uLN.y;
#endif
`;
C.lights_fragment_maps+=`
#if defined( USE_SHADOWMAP ) && defined( RE_IndirectDiffuse )
iblIrradiance*=uLN.y;
#endif
#if defined( USE_SHADOWMAP ) && defined( RE_IndirectSpecular )
radiance*=uLN.y;
#endif
`;
// The light map around the viewer: uLm0 = colour of the light arriving 1.2 m above the street, and brightness x distance squared.
// uLm1 = brightness x (offset to the lamp in x and z, lamp height, 1). From these each pixel works out where its light comes from.
C.transmission_fragment+=`
#if defined( USE_SHADOWMAP ) && defined( RE_Direct )
if(uLN.x>.005){ReflectedLight nl=ReflectedLight(vec3(0.),vec3(0.),vec3(0.),vec3(0.));vec3 nw=inverseTransformDirection(geometryNormal,viewMatrix),gn=inverseTransformDirection(nonPerturbedNormal,viewMatrix),am=vec3(0.);
 vec2 q=(vShP.xz+gn.xz*.7-uLmB.xy)*uLmB.z;float e=max(abs(q.x),abs(q.y)),inn=1.-smoothstep(.41,.49,e),y=vShP.y-uLmB.w,r0=material.roughness;
 material.roughness=mix(r0,min(r0,.58),step(.93,gn.y)*smoothstep(1.4,.3,y));
 if(inn>0.){vec4 a=textureLod(uLm0,q+.5,0.),b=textureLod(uLm1,q+.5,0.);if(b.a>1e-4){vec2 o=b.rg/b.a;float hm=b.b/b.a,d2=a.a/b.a,dh=hm-y,kk=min((d2+(hm-1.2)*(hm-1.2)+1.)/(d2+dh*dh+1.),1.9)*exp(-max(0.,-dh-.5)*.34);
   vec3 l=vec3(o.x,dh,o.y),E=a.rgb*kk*inn;E/=1.+.045*dot(E,vec3(.3,.6,.1));float L=length(l),p=clamp(L/sqrt(d2+dh*dh+.4),0.,1.);p=.20+.70*p*p;directLight.direction=normalize((viewMatrix*vec4(l+vec3(0.,.02,0.),0.)).xyz);directLight.color=E*p;directLight.visible=true;
   RE_Direct(directLight,geometryPosition,geometryNormal,geometryViewDir,geometryClearcoatNormal,material,nl);am+=E*(1.-p)*(.55+.25*nw.y);}
  // light that has bounced off street and walls: the same map, blurred wide
  am+=textureLod(uLm0,q+.5,4.2).rgb*inn*uLN.w*exp(-max(0.,y-1.5)*.14);}
 if(inn<1.)am+=uLmF*(1.-inn)*smoothstep(-2.6,-.9,y)*exp(-max(0.,y)*.13)*(.25+1.5*lmNs(vShP.xz*.055)*lmNs(vShP.xz*.013+7.));
 nl.directDiffuse+=am*BRDF_Lambert(material.diffuseColor);nl.directDiffuse*=uLN.x;nl.directSpecular*=uLN.x;
 // the rider's own headlight: a dipped beam with a flat top edge, brightest just under it
 if(uBmP.w>0.){vec3 r=vShP-uBmP.xyz;float d=length(r);if(d>.5&&d<90.){vec3 rn=r/d;float fw=dot(rn,uBmD);if(fw>.25){vec3 bx=normalize(vec3(-uBmD.z,0.,uBmD.x)),by=cross(bx,uBmD);by*=sign(by.y);float az=dot(rn,bx)/fw,el=dot(rn,by)/fw-.075,dn=max(0.,-el);
   float I=(exp(-az*az*9.)*1.+exp(-az*az*1.7)*.20)*(1./(1.+dn*dn*34.))*mix(.045,1.,smoothstep(.035,-.015,el));float sh=1.;
   if(uLN.z>0.&&I>.004){vec4 s=uBmM*vec4(vShP+gn*.03,1.);s.xyz/=s.w;if(all(lessThan(abs(s.xyz-.5),vec3(.5)))){float j=shJ()*6.2831853;sh=0.;for(int i=0;i<4;i++){float an=j+float(i)*1.5707963,rr=(.35+.65*float(i&1))*.0016;sh+=texture(uShD,vec3(clamp((s.xy+vec2(cos(an),sin(an))*rr)*.5,.0006,.4994)*vec2(1.,uMtA.y),s.z-.00035));}sh*=.25;}}
   if(sh>0.&&I>.002){float f=uBmP.w*I*sh*smoothstep(90.,40.,d)*120./(10.+d*d*.16);directLight.direction=normalize((viewMatrix*vec4(-rn,0.)).xyz);directLight.color=vec3(1.,.90,.72)*f*.92;directLight.visible=true;RE_Direct(directLight,geometryPosition,geometryNormal,geometryViewDir,geometryClearcoatNormal,material,nl);nl.directDiffuse+=vec3(1.,.90,.72)*f*.055*BRDF_Lambert(material.diffuseColor);}}}}
 material.roughness=r0;totalDiffuse+=nl.directDiffuse;totalSpecular+=nl.directSpecular;reflectedLight.indirectDiffuse+=nl.directDiffuse;reflectedLight.indirectSpecular+=nl.directSpecular;}
#endif
`;
// ==== shops glow from inside. The same draw of lots picks each shop's lamp here and in the light map below
const KH=[2060,155,430];// Khan el-Khalili: older, warmer light
const TONE=[[1,.90,.72],[.84,1,.97],[1,.67,.35],[.82,1,.78]],toneOf=(ty,h,kh)=>kh?h<.72?2:0:ty===5?h<.46?0:h<.74?1:2:h<.24?0:h<.66?1:h<.86?2:3;
const v3=a=>`vec3(${a.map(v=>v.toFixed(3)).join()})`;
WALL[2]=WALL[2].replace('diffuseColor.rgb*gE*uNight*1.1','diffuseColor.rgb*gE*uNight*2.1')+`if(gL>.5&&gS<.9&&gW>.01&&uNight>0.){int ty=int(floor(vC.w*7.0833+.5)),A=int(vC.z*255.+.5);float h=hi(int(floor(vU/bayW(ty,A))),98,int(vD.z*255.+.5));bool kh=distance(vP.xz,vec2(${KH[0]}.,${KH[1]}.))<${KH[2]}.;
 vec3 tn=kh?(h<.72?${v3(TONE[2])}:${v3(TONE[0])}):ty==5?(h<.46?${v3(TONE[0])}:h<.74?${v3(TONE[1])}:${v3(TONE[2])}):h<.24?${v3(TONE[0])}:h<.66?${v3(TONE[1])}:h<.86?${v3(TONE[2])}:${v3(TONE[3])};totalEmissiveRadiance+=(diffuseColor.rgb*5.6+.022)*tn*clamp(gW*1.82,0.,1.)*uNight*(1.-uTruth);}`;
const LAMP=[[1,.55,.19],[1,.89,.70],[.86,.95,1]];

export function initLight({R,S,cam,U,world,sun}){
const {L,BL,box,grid,gk,GRID,walls,base,gy,phone}=world;
// ---- shared by every program
const TILE=phone?1024:2048,AT=TILE*2,TB=512,AH=AT+TB,V4=()=>new T.Vector4();
const depth=new T.DepthTexture(AT,AH,T.UnsignedIntType);depth.compareFunction=T.LessEqualCompare;depth.minFilter=depth.magFilter=T.LinearFilter;
const atlas=new T.WebGLRenderTarget(AT,AH,{minFilter:T.NearestFilter,magFilter:T.NearestFilter,depthBuffer:true,depthTexture:depth,generateMipmaps:false});atlas.scissorTest=true;atlas.scissor.set(0,0,AT,AH);
const G={uShZ:{value:atlas.texture},uShD:{value:depth},uShR:{value:new T.Matrix3},uShO:{value:new T.Vector3},uShC:{value:[V4(),V4(),V4(),V4()]},uShQ:{value:[V4(),V4(),V4(),V4()]},uShN:{value:new T.Vector4(8,10,.013,0)},uBdC:{value:V4()},uBdM:{value:V4()},uMtC:{value:V4()},uMtQ:{value:V4()},uMtA:{value:new T.Vector4(TB/AT,AT/AH,TB/AH,0)},
 uLm0:{value:null},uLm1:{value:null},uLmB:{value:new T.Vector4(0,0,1e-6,0)},uLN:{value:new T.Vector4(0,1,0,.15)},uLmF:{value:new T.Color(0,0,0)},uBmP:{value:V4()},uBmD:{value:new T.Vector3(0,0,1)},uBmM:{value:new T.Matrix4}};
Object.assign(U,G);
// materials that never went through shade() need the same values
T.Material.prototype.onBeforeCompile=function(s){if(s.uniforms&&s.uniforms.directionalLights)Object.assign(s.uniforms,G)};
// small changes to text other modules hand to shade(): sign boards as bright as the painted ones, lamps with their own colour
{const o=world.shade;world.shade=(m,vh,vb,fh,fb,fe='')=>o(m,vh,vb,fh,fb,fe.replace('diffuseColor.rgb*uNight*1.1','diffuseColor.rgb*uNight*2.1').replace('vec3(1.,.66,.3)*uNight*5.',`(vM.x<-.5?vec3(0.):vM.x<.5?${v3(LAMP[0])}:vM.x<1.5?${v3(LAMP[1])}:${v3(LAMP[2])})*uNight*9.`))}
// ==== shadows: four suns share one picture, a quarter each. Only the first one shines; the others just draw their maps
const LOOK=[1,1,2,2,4,8],suns=[sun];let bike=null;for(let k=1;k<6;k++){const l=new T.DirectionalLight(0,0);l.castShadow=true;S.add(l,l.target);suns.push(l)}
suns.forEach((l,k)=>{const s=l.shadow,c=k&3;s.mapSize.set(TILE,TILE);s.autoUpdate=false;let due=false;Object.defineProperty(s,'needsUpdate',{get:()=>due,set(v){due=v;if(!v)cam.layers.mask=1}});s._viewports[0].set(c&1,c>>1,1,1);if(k===5){s.mapSize.set(TB,TB);s._viewports[0].set(0,AT/TB,1,1)}if(k===4)s.camera=new T.PerspectiveCamera(74,1,.35,70);
 // three asks for the map right before it clears and draws it: the moment to fence off this quarter and choose who casts
 Object.defineProperty(s,'map',{get(){if(k===5)atlas.scissor.set(0,AT,TB,TB);else atlas.scissor.set((c&1)*TILE,(c>>1)*TILE,TILE,TILE);return atlas},set(){}});const u=s.updateMatrices;s.updateMatrices=function(a,b){cam.layers.mask=LOOK[k];if(bike)for(const m of bike)m.castShadow=k===5;if(k===4)R.__shCull?.(l.position.x,l.position.y,l.position.z,82);else R.__shCull?.(0,0,0,0);return u.call(this,a,b)}});
const pend=[0,0,0,0,0];
const RAT=phone?3.4:3.5,cen=[0,1,2,3].map(()=>new T.Vector3(1e9,0,0)),rad=[0,0,0,0],ax=new T.Vector3,ay=new T.Vector3,az=new T.Vector3,F0=new T.Vector3,tmp=new T.Vector3,UP=new T.Vector3(0,1,0);let r0=0,n=0,farT=0,far3=0,lastFar=0;
// big things (buildings, trees, monuments) also cast in the two far maps; street detail only in the near ones; the bike not in its own beam
const sort=()=>{for(const o of S.children)if(o.isMesh&&o.castShadow){const m=o.renderOrder<=22?7:5;if(o.layers.mask===1)o.layers.mask=m}};
const draw=(k,at)=>{const r=r0*RAT**k,t=2*r/TILE,l=suns[k],c=l.shadow.camera,x=Math.round(at.dot(ax)/t)*t,y=Math.round(at.dot(ay)/t)*t,z=Math.round(at.dot(az)/8)*8;cen[k].copy(at);rad[k]=r;
 const up=1700+Math.min(2600,r*1.6),far=up+r*2.2+700;l.target.position.set(0,0,0).addScaledVector(ax,x).addScaledVector(ay,y).addScaledVector(az,z);l.position.copy(l.target.position).addScaledVector(az,up);c.left=c.bottom=-r;c.right=c.top=r;c.near=0;c.far=far;c.updateProjectionMatrix();l.updateMatrixWorld();l.target.updateMatrixWorld();
 const O=G.uShO.value;G.uShC.value[k].set(x-O.dot(ax),y-O.dot(ay),1/r,t);G.uShQ.value[k].set(z+up-O.dot(az),1/far,far,0);l.shadow.needsUpdate=true;pend[k]=1;R.shadowMap.needsUpdate=true};
let sunSet=false,budget=0;const F1=new T.Vector3,F2=new T.Vector3,F3=new T.Vector3,fd=new T.Vector2;const shadows=(F,riding,stale,dyn,q,night,bird,moto)=>{n++;cam.layers.mask=1;pend.fill(0);const D=cam.position.distanceTo(F);let w=riding?(phone?20:22):Math.max(phone?20:22,Math.min(420,D*.36));let all=false;if(bird)w=60;
 if(!r0||w/r0>1.22||w/r0<.8||bird&&r0!==w){r0=w;all=true}
 const hi=cam.position.y-F.y,low=riding||!!bird||hi<130;if(riding)F0.copy(cam.position).lerp(F,.5).setY(F.y);else F0.copy(F);F1.copy(F0);F2.copy(F3.copy(F));
 // in the air the maps keep one size, whatever the height, and lie ahead of the kite, each as far as it reaches: nothing resizes or swings about
 if(bird){const p=bird.p,h=Math.max(0,p.y-F.y),x=Math.sin(bird.me.a),z=Math.cos(bird.me.a),k=fd.x||fd.y?.05:1;fd.x+=(x-fd.x)*k;fd.y+=(z-fd.y)*k;const at=(o,d)=>o.set(p.x+fd.x*d,F.y,p.z+fd.y*d);at(F0,34+Math.min(300,Math.max(0,h-30)*.9));at(F1,110+Math.min(300,Math.max(0,h-90)*.7));at(F2,360);at(F3,1000)}else fd.set(0,0);
 // the frame of reference only moves with the sun or a long way, never while it would show
 if(az.distanceToSquared(S.userData.sunDir)>1e-9){all=true;az.copy(S.userData.sunDir);ax.crossVectors(UP,az).normalize();ay.crossVectors(az,ax);G.uShR.value.set(ax.x,ax.y,ax.z,ay.x,ay.y,ay.z,az.x,az.y,az.z)}
 if(!sunSet||G.uShO.value.distanceToSquared(F)>9e6){G.uShO.value.copy(F).round();sunSet=true;all=true}
 const beam=!phone&&budget<2&&riding&&night>.3&&q>=2&&!!G.uBmP.value.w,moved=(k,m)=>cen[k].distanceToSquared(k?k<2?F1:k<3?F2:F3:F0)>(rad[k]*m)**2;let did=false;
 if(stale&&!farT)farT=Math.max(n,lastFar+15);if(all)farT=0;
 // near: every third frame while cars and people move (on phones they cast no shadow here, so only as you travel). next: every fourth. The far two only when you have travelled, one per frame
 const live=dyn&&low,slow=night>.5,air=!!bird&&hi>130,c0=budget>=2?8:budget===1?Math.max(5,air?8:5):slow?4:air?8:3,c1=budget>=2?16:budget===1?Math.max(10,air?16:10):slow?12:air?16:6;
 if(all||stale||moved(0,.12)||live&&!beam&&!phone&&n%c0===0){if(!beam||all){draw(0,F0);did=true}}
 if(all||stale||moved(1,.15)||live&&!phone&&n%c1===1){draw(1,F1);did=true}
 const st2=farT&&n>=farT;
 if(all||moved(2,.16)||st2){sort();draw(2,F2);did=true;if(farT)far3=1;farT=0;lastFar=n}
 if(all||!pend[2]&&(moved(3,.16)||far3)){sort();draw(3,F3);did=true;far3=0}
 if(n%30===1)sort();
 // the bike: three and a half metres of the world, every frame
 if(riding&&moto){if(!bike){bike=[];moto.root.traverse(m=>{if(m.isMesh){m.layers.enable(3);bike.push(m)}})}const m=moto.me,l=suns[5],c=l.shadow.camera,r=1.75,t=2*r/TB,O=G.uShO.value,P=tmp.set(m.x,m.z+.85,-m.y),x=Math.round(P.dot(ax)/t)*t,y=Math.round(P.dot(ay)/t)*t,z=P.dot(az);l.target.position.set(0,0,0).addScaledVector(ax,x).addScaledVector(ay,y).addScaledVector(az,z);l.position.copy(l.target.position).addScaledVector(az,3);c.left=c.bottom=-r;c.right=c.top=r;c.near=0;c.far=30;c.updateProjectionMatrix();l.updateMatrixWorld();l.target.updateMatrixWorld();G.uMtC.value.set(x-O.dot(ax),y-O.dot(ay),1/r,t);G.uMtQ.value.set(z+3-O.dot(az),1/30,z-O.dot(az),0);l.shadow.needsUpdate=true;R.shadowMap.needsUpdate=true}else G.uMtC.value.z=0;
 if(bird){const m=bird.mesh,e=m.matrixWorld.elements,O=G.uShO.value,P=tmp.copy(m.position).sub(O),a=e[0]*ax.x+e[1]*ax.y+e[2]*ax.z,b=e[8]*ax.x+e[9]*ax.y+e[10]*ax.z,c=e[0]*ay.x+e[1]*ay.y+e[2]*ay.z,d=e[8]*ay.x+e[9]*ay.y+e[10]*ay.z;let q=a*d-b*c;q=(q<0?-1:1)*Math.max(.22,Math.abs(q));G.uBdC.value.set(P.dot(ax),P.dot(ay),P.dot(az),bird.B.span);G.uBdM.value.set(d/q,-b/q,-c/q,a/q)}else G.uBdC.value.w=0;
 G.uShN.value.set(budget>=2||slow||!q?0:budget===1?(phone?3:q>1?5:4):phone?(q>1?5:4):q>2?10:q>1?8:5,budget>=2?4:budget===1?(slow?3:phone?4:q>2?7:5):slow?3:phone?(q>1?6:4):q>2?12:q>1?9:6,.013,U.uFr?U.uFr.value:0);
 G.uLN.value.z=0;if(beam){const l=suns[4],p=G.uBmP.value,c=l.shadow.camera;l.position.set(p.x,p.y,p.z);l.target.position.copy(l.position).add(G.uBmD.value);l.updateMatrixWorld();l.target.updateMatrixWorld();l.shadow.updateMatrices(l);cam.layers.mask=1;G.uBmM.value.copy(l.shadow.matrix);l.shadow.needsUpdate=true;pend[0]=0;suns[0].shadow.needsUpdate=false;pend[4]=1;R.shadowMap.needsUpdate=true;G.uLN.value.z=1;G.uShC.value[0].z=1e9;cen[0].set(1e9,0,0)}
 return did&&!live};
// ==== the light map. Shops, signs, doors and lamps are added up once as you move; vehicles are added every frame
const N=phone?256:512,MAXS=phone?420:1000,MAXV=phone?72:190,rt=(mip)=>{const t=new T.WebGLRenderTarget(N,N,{count:2,type:T.HalfFloatType,format:T.RGBAFormat,minFilter:T.LinearFilter,magFilter:T.LinearFilter,depthBuffer:false,generateMipmaps:false});if(mip){t.textures[0].generateMipmaps=true;t.textures[0].minFilter=T.LinearMipmapLinearFilter}return t};
const A=rt(false),B=rt(true);G.uLm0.value=B.textures[0];G.uLm1.value=B.textures[1];
const quad=max=>{const g=new T.InstancedBufferGeometry();g.setAttribute('position',new T.BufferAttribute(new Float32Array([-1,-1,0,1,-1,0,1,1,0,-1,1,0]),3));g.setIndex([0,1,2,0,2,3]);for(const k of['aP','aC','aD']){const a=new T.InstancedBufferAttribute(new Float32Array(max*4),4);a.setUsage(T.DynamicDrawUsage);g.setAttribute(k,a)}g.instanceCount=0;return g};
const splat=new T.RawShaderMaterial({glslVersion:T.GLSL3,depthTest:false,depthWrite:false,blending:T.CustomBlending,blendEquation:T.AddEquation,blendSrc:T.OneFactor,blendDst:T.OneFactor,uniforms:{uAO:U.uAO,uAOB:U.uAOB,uB:{value:V4()}},
 vertexShader:'precision highp float;in vec3 position;in vec4 aP,aC,aD;uniform vec4 uB;out vec2 w;flat out vec4 P,C,D;void main(){P=aP;C=aC;D=aD;vec2 c=position.xy,n=aD.xy,s=vec2(-n.y,n.x);float r=aP.w;vec2 o=aC.a<.5?c*r:aC.a<1.5?n*(c.x*.5+.5)*r+s*c.y*(aD.z+r*.9):aC.a<2.5?n*(c.x*.5+.5)*r+s*c.y*r*.55:n*(c.x*.5+.5)*r+s*c.y*r*.8;w=aP.xy+o;gl_Position=vec4((w-uB.xy)*uB.z*2.,0.,1.);}',
 fragmentShader:`precision highp float;in vec2 w;flat in vec4 P,C,D;uniform sampler2D uAO;uniform vec4 uAOB;layout(location=0) out vec4 o0;layout(location=1) out vec4 o1;
 float inside(vec2 p){vec2 q=(p-uAOB.xy)*uAOB.z+.5;return texture(uAO,q).r;}
 void main(){vec2 r=w-P.xy,n=D.xy,sd=vec2(-n.y,n.x),s0=P.xy;float T=C.a;if(T>.5&&T<1.5){float u=clamp(dot(r,sd),-D.z,D.z);s0+=sd*u;r-=sd*u;}
  float d2=dot(r,r),R=P.w;if(d2>R*R)discard;float d=sqrt(d2),f=1.-d2*d2/(R*R*R*R),c=d>.01?dot(r,n)/d:1.,dh=D.w-1.2;f*=f;
  if(T<.5)f/=d2+dh*dh+1.;else if(T<1.5)f*=smoothstep(-.15,.7,c)/(d2+dh*dh+1.1);else if(T<2.5)f*=(smoothstep(.76,.985,c)+.07*smoothstep(.2,.8,c))*smoothstep(.0,2.2,d)/(d2*.30+9.);else f*=smoothstep(-.1,.8,c)/(d2+.9);
  // walls stop light: walk back towards the lamp through the map of footprints
  if(uAOB.z>1e-5&&d>1.5){float b=0.;for(int i=0;i<8;i++){float t=(float(i)+.5)/8.;b=max(b,inside(s0+r*mix(min(1.6/d,.8),.93,t)));}f*=1.-smoothstep(.55,.80,b);}
  vec3 l=C.rgb*f;float k=dot(l,vec3(.3,.6,.1));o0=vec4(l,k*d2);o1=vec4(-r*k,P.z*k,k);}`});
const gS=quad(MAXS),gV=quad(MAXV),sS=new T.Scene,sV=new T.Scene,ocam=new T.Camera,mk=(g,m,s,o)=>{const q=new T.Mesh(g,m);q.frustumCulled=false;q.renderOrder=o;s.add(q);return q};mk(gS,splat,sS,1);
const tri=new T.BufferGeometry;tri.setAttribute('position',new T.BufferAttribute(new Float32Array([-1,-1,0,3,-1,0,-1,3,0]),3));
mk(tri,new T.RawShaderMaterial({glslVersion:T.GLSL3,depthTest:false,depthWrite:false,uniforms:{a:{value:A.textures[0]},b:{value:A.textures[1]}},vertexShader:'in vec3 position;void main(){gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:'precision highp float;uniform sampler2D a,b;layout(location=0) out vec4 o0;layout(location=1) out vec4 o1;void main(){ivec2 p=ivec2(gl_FragCoord.xy);o0=texelFetch(a,p,0);o1=texelFetch(b,p,0);}'}),sV,0);mk(gV,splat,sV,1);
const cc=new T.Color,into=(t,s)=>{R.getClearColor(cc);const a=R.getClearAlpha(),o=R.getRenderTarget();R.setClearColor(0,0);R.setRenderTarget(t);R.render(s,ocam);R.setRenderTarget(o);R.setClearColor(cc,a)};
// ---- average colour of each painted sign, read from the picture itself
let SG=null;const signC=()=>{const im=U.uSign.value.image;if(!im||!im.width||im.width<64)return null;const c=document.createElement('canvas');c.width=4;c.height=16;const g=c.getContext('2d',{willReadFrequently:true});g.imageSmoothingQuality='high';try{const m=document.createElement('canvas');m.width=128;m.height=512;m.getContext('2d').drawImage(im,0,0,128,512);g.drawImage(m,0,0,4,16)}catch{return null}const d=g.getImageData(0,0,4,16).data,o=[];for(let i=0;i<64;i++)o.push([0,1,2].map(k=>Math.pow(d[i*4+k]/255,2.2)));return o};
// ---- what one building gives off, worked out once: [x,z,height,reach, r,g,b,type, dirx,dirz,halfwidth,height above its own ground]
const bank=new Map,gather=b=>{let o=bank.get(b);if(o)return o;o=[];const [h,,nm,,rg,st]=BL[b];if(!(st===4||st===9||st===3||nm==='Cairo Tower')){const A=b*73%256,z0=base(b),r=rg[0],n=r.length/2,w=walls(b)[0],{G:g,n:nf}=floors(st,A,h/10),kh=Math.hypot(box[b*4]-KH[0],-box[b*4+1]-KH[1])<KH[2],sh=Math.min(g-.62,st===5?3.55:2.72);
  for(let i=0;i<n;i++){const m=w[i*3];if(!m||w[i*3+1])continue;const hs=w[i*3+2],j=(i+1)%n,X=r[i*2]/10,Y=r[i*2+1]/10,dx=r[j*2]/10-X,dy=r[j*2+1]/10-Y,l=Math.hypot(dx,dy),ux=dx/l,uy=dy/l,nx=uy,ny=-ux,bw=l/m;
   for(let k=0;k<m;k++){const x=X+ux*(k+.5)*bw+nx*.12,y=Y+uy*(k+.5)*bw+ny*.12;let c=null,H=2.1,rc=phone?10:12;
    if(st===1){if(k%4===1)c=TONE[0].map(v=>v*5)}
    else if(isShop(st,m,hs,k)){const op=hi(k,93,hs)>(st===5?.42:.60),sx=nf>0?signOf(st,hs,k):-1;c=[0,0,0];if(op){const t=TONE[toneOf(st,hi(k,98,hs),kh)],p=(st===5?12.5:11.5)*(.6+.8*hi(k,97,hs))*(kh?.62:1);for(let q=0;q<3;q++)c[q]+=t[q]*p}
     if(sx>=0&&SG){const t=SG[sx];for(let q=0;q<3;q++)c[q]+=t[q]*5.2+.10}if(!op){H=sh+.3;rc=7;if(sx<0)c=null}}
    else if(m>1&&k===hs%m&&hi(k,99,hs)<.55){const t=TONE[hi(k,100,hs)<.6?2:0];c=t.map(v=>v*2.6);H=2.6;rc=8}
    if(c)o.push(x,-y,z0+H,rc,c[0],c[1],c[2],1,nx,-ny,bw*.42,H)}}}
 if(SG)bank.set(b,o);return o};
// ---- lanterns modelled into the monuments and the bazaar: found by their part number, grouped by place
const lant=new WeakMap,lanterns=m=>{let o=lant.get(m.geometry);if(o)return o;o=[];const p=m.geometry.attributes.position.array,a=m.geometry.attributes.aM.array,c=m.geometry.attributes.aC.array,cl=new Map;for(let i=0,n=p.length/3;i<n;i++)if(a[i*4]===14){const x=p[i*3],y=p[i*3+1],z=p[i*3+2],k=(Math.floor(x/2.4)+4000)*8192+Math.floor(z/2.4)+4000;let q=cl.get(k);if(!q)cl.set(k,q=[0,0,0,0,0,0,0]);q[0]+=x;q[1]+=y;q[2]+=z;q[3]+=c[i*4];q[4]+=c[i*4+1];q[5]+=c[i*4+2];q[6]++}
 const s=m.position;for(const q of cl.values()){const k=q[6],h=q[1]/k;if(h>9)continue;const t=[3,4,5].map(i=>Math.pow(q[i]/k/255,1.)*2.3),l=Math.max(.05,t[0]*.3+t[1]*.6+t[2]*.1),e=1.9*Math.min(1.5,.5+k/260);o.push(s.x+q[0]/k,s.z+q[2]/k,s.y+h,7.5,e*(.35*t[0]/l+.85),e*(.35*t[1]/l+.50),e*(.35*t[2]/l+.24),0,0,1,0,Math.max(1.6,h))}lant.set(m.geometry,o);return o};
const extra=[],lit=world.lights={add:f=>extra.push(f)};// other modules: world.lights.add((x,z,R,emit)=>emit([x,z,y,reach,r,g,b,0,0,1,0,height]))
let nS=0,CX=1e9,CZ=0,HS=0,lv=-1,ab=new T.Vector3(1e9,0,0),marksN=-1,mons=[];const buf=k=>gS.attributes[k].array;
const put=(g,i,e,o=0)=>{const p=g.attributes.aP.array,c=g.attributes.aC.array,d=g.attributes.aD.array;for(let k=0;k<4;k++){p[i*4+k]=e[o+k];c[i*4+k]=e[o+4+k];d[i*4+k]=e[o+8+k]}p[i*4+2]-=G.uLmB.value.w};
const lampK=(x,z)=>{const f=Math.sin(x*12.9898+z*78.233)*43758.5453,h=f-Math.floor(f),dt=x>-640&&x<575&&z<470&&z>-1180;return h>.94?-1:dt?h<.36?0:h<.74?1:2:h<.68?0:h<.85?1:2};
const refill=(F,half)=>{SG=SG||signC();const t=2*half/N,x=Math.round(F.x/t)*t,z=Math.round(F.z/t)*t,y=-z;CX=F.x;CZ=F.z;HS=half;G.uLmB.value.set(x,z,.5/half,gy(x,y));nS=0;const near=(X,Z,r)=>Math.abs(X-x)<half+r&&Math.abs(Z-z)<half+r;
 const add=(e,o=0)=>{if(nS<MAXS&&near(e[o],e[o+1],e[o+3]*.5))put(gS,nS++,e,o)};
 const W=world.night;if(W){const a=W.lamp.instanceMatrix.array,M=W.lamp.A.iM;for(let i=0;i<W.lamp.count;i++){const X=a[i*16+12],Y=a[i*16+13],Z=a[i*16+14],k=lampK(X,Z);M.setXYZW(i,k,0,0,0);if(k<0)continue;const c=LAMP[k],p=k?46:54;add([X+a[i*16+8]*1.5,Z+a[i*16+10]*1.5,Y+6.9,phone?17:21,c[0]*p,c[1]*p,c[2]*p,0,0,1,0,6.9])}M.needsUpdate=true}
 for(const m of mons)if(m.visible)for(let e=lanterns(m),i=0;i<e.length;i+=12)add(e,i);
 for(const f of extra)f(x,z,half,add);
 const seen=new Set,li=[],R1=half+6;for(let i=Math.floor((x-R1)/GRID);i<=Math.floor((x+R1)/GRID);i++)for(let j=Math.floor((y-R1)/GRID);j<=Math.floor((y+R1)/GRID);j++)for(const b of grid.get(gk(i+2000,j+2000))||[])if(!seen.has(b)){seen.add(b);const o=b*4;li.push([Math.hypot((box[o]+box[o+2])/2-F.x,(box[o+1]+box[o+3])/2+F.z),b])}
 li.sort((a,b)=>a[0]-b[0]);for(const [,b] of li){if(nS>=MAXS)break;for(let e=gather(b),i=0;i<e.length;i+=12)add(e,i)}
 // shops with a real name from the map hang their own board
 if(W)for(const m of W.pool)if(m.visible){const a=m.rotation.y;add([m.position.x+Math.sin(a)*.1,m.position.z+Math.cos(a)*.1,m.position.y,7,2.3,1.9,1.4,1,Math.sin(a),Math.cos(a),1.3,3.4])}
 gS.instanceCount=nS;for(const k of['aP','aC','aD']){const a=gS.attributes[k];a.clearUpdateRanges();a.addUpdateRange(0,nS*4);a.needsUpdate=true}splat.uniforms.uB.value.copy(G.uLmB.value);into(A,sS)};
const E=new Float32Array(12);const vehicles=life=>{let i=0;const x=G.uLmB.value.x,z=G.uLmB.value.z,h=HS;for(const o of life.K){if(!(o.e>=0)||i>MAXV-2)continue;const X=o.px,Z=-o.py;if(Math.abs(X-x)>h+6||Math.abs(Z-z)>h+6)continue;const s=Math.sin(o.a),c=Math.cos(o.a),f=o.f||0,y=o.pz;
  const hl=o.hl||2.1,kl=o.kind===4||o.kind>6?.6:1;E[0]=X+s*hl;E[1]=Z+c*hl;E[2]=y+.95;E[3]=phone?17:22;E[4]=44*f*kl;E[5]=39*f*kl;E[6]=30*f*kl;E[7]=2;E[8]=s;E[9]=c;E[10]=.7;E[11]=.95;put(gV,i++,E);
  const b=o.v<.4?1.9:1;E[0]=X-s*hl;E[1]=Z-c*hl;E[2]=y+.8;E[3]=6;E[4]=5*b*f;E[5]=.2*b*f;E[6]=.09*b*f;E[7]=3;E[8]=-s;E[9]=-c;E[11]=.8;put(gV,i++,E)}
 gV.instanceCount=i;for(const k of['aP','aC','aD']){const a=gV.attributes[k];a.clearUpdateRanges();a.addUpdateRange(0,i*4);a.needsUpdate=true}};
// ---- green tubes on the minarets
const neon=()=>{const D=L.minarets[0],n=D.length/4,p=[];for(const [r,y,h] of[[1.74,.346,.0045],[1.49,.646,.0045],[.99,.822,.004]]){const g=new T.CylinderGeometry(r,r,h,14,1,true).toNonIndexed();g.translate(0,y,0);p.push(g)}const g=world.mergeGeometries(p),m=new T.InstancedMesh(g,new T.MeshBasicMaterial({color:0,side:T.DoubleSide,fog:true}),n),M=new T.Matrix4;let k=0;for(let i=0;i<n;i++){const x=D[i*4]/10,y=D[i*4+1]/10,r=D[i*4+3]/10;if(Math.sin(i*91.7)*.5+.5>.72)continue;M.makeScale(r,D[i*4+2]/10,r).setPosition(x,gy(x,y),-y);m.setMatrixAt(k++,M)}m.count=k;m.frustumCulled=false;m.renderOrder=22;m.visible=false;m.name='neon';S.add(m);return m};let tubes=null;
let nV=0;const night=(F,riding,life,q)=>{const v=U.uNight.value,on=v>.01,D=cam.position.distanceTo(F),plate=Math.max(0,Math.min(1,(F.x+9800)/1500));
 G.uLN.value.x=v;G.uLN.value.y=1-.58*v;G.uLmF.value.setRGB(1,.70,.38).multiplyScalar(.95*plate);if(tubes){tubes.visible=on;tubes.material.color.setRGB(.10,2.6,.75).multiplyScalar(v)}const W=world.night;if(W){W.glow.layers.mask=0;for(const m of W.pool)m.material.emissiveIntensity=v*1.1}
 // the headlight written by the riding code, taken over by the shaped beam above
 const h=U.uHL.value;if(riding&&h.w>0){G.uBmP.value.copy(h);G.uBmD.value.copy(U.uHD.value);h.w=0}else if(!riding||!on)G.uBmP.value.w=0;
 if(!on)return;if(!tubes&&L.minarets)tubes=neon();
 const half=riding?(phone?80:112):Math.max(phone?80:112,Math.min(phone?150:260,D*.9)),b=U.uAOB.value;if(D>1500&&!riding){G.uLmB.value.z=1e-6;G.uLmB.value.x=1e7;CX=1e9;return}
 if(nV++%40===0){mons=S.children.filter(o=>o.isMesh&&o.geometry.attributes.aM);const c=mons.reduce((s,m)=>s+m.id*(m.visible?1:0),0);if(c!==marksN){marksN=c;CX=1e9}}
 const v2=W?W.lamp.instanceMatrix.version:0;if(Math.hypot(F.x-CX,F.z-CZ)>half*.12||Math.abs(half/HS-1)>.2||v2!==lv||ab.x!==b.x||ab.y!==b.y||ab.z!==b.z||!SG&&nV%30===1){lv=v2;ab.set(b.x,b.y,b.z);refill(F,half)}
 if(!phone||nV%2){vehicles(life);into(B,sV)}};
S.userData.sunDir=new T.Vector3(.5,.7,.5).normalize();
return{G,atlas,suns,A,B,setBudget(tier){budget=Math.max(0,Math.min(2,tier|0))},get stats(){return{static:nS,vehicles:gV.instanceCount,r0,rad}},frame(F,riding,stale,dyn,post,life,sunDir,bird,moto){const q=post?post.q:0;S.userData.sunDir.copy(sunDir);night(F,riding,life,q);return shadows(F,riding,stale,dyn,q,U.uNight.value,bird,moto)}}}
