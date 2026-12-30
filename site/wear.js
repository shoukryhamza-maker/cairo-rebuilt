// Worn ground: patched, cracked and dusty roads, tired paint, broken paving, manholes and a little litter.
import {rg,ri} from './lod.js';
import {trashAt,TRASH} from './open.js';
// A small map around the viewer tells every ground pixel which street it belongs to, so wear follows the driving direction.
const HEAD=`uniform sampler2D uWr,uWf;uniform highp sampler2D uWs;uniform vec4 uWo;uniform vec4 uTq;float tqF(vec2 p){return 1.-smoothstep(0.,24.,length(max(abs(p-uTq.xy)-uTq.zw,0.)));}// newly laid ground round Tahrir Square
float Ro=0.,Rs=0.,Rh=0.,Rl=1.,Rk=0.,Rc=-1.,Rj=0.,Rg=.5,Rw=0.,Rn=0.,Rp=0.,Rfo=1.,Rfs=1.;vec2 Rz=vec2(-1.),Rd=vec2(1.,0.),Rx,Ry;
// Ro across, Rs along, Rh half width, Rl lanes, Rk the street's own number, Rj how close to a crossing, Rg how littered
void road(){Rx=dFdx(vP.xz);Ry=dFdy(vP.xz);vec2 g=vP.xz-uWo.xy,e=abs(g*uWo.z-.5);if(max(e.x,e.y)>=.496)return;vec2 q=textureLod(uWf,g*uWo.z,0.).rg;Rj=q.r;Rg=q.g;
 ivec4 c=ivec4(texelFetch(uWf,ivec2(g),0)*255.+.5);int id=c.b+c.a*256;if(id<1)return;ivec2 t=ivec2((id%256)*3,id/256);vec4 a=texelFetch(uWs,t,0),b=texelFetch(uWs,t+ivec2(1,0),0),d=texelFetch(uWs,t+ivec2(2,0),0);
 vec2 r=vP.xz-a.xy,l=vec2(a.w,-a.z);Rd=a.zw;Rs=b.x+dot(r,a.zw);Ro=dot(r,l);Rh=b.y;Rk=b.w;Rl=mod(b.z,8.);Rc=floor(b.z/8.);Rn=d.x;Rz=d.yz;Rp=d.w;Rw=1.-smoothstep(.40,.49,max(e.x,e.y));
 Rfo=abs(dot(Rx,l))+abs(dot(Ry,l))+1e-4;Rfs=abs(dot(Rx,Rd))+abs(dot(Ry,Rd))+1e-4;}
// painted line and filled edge, both filtered so they thin out with distance instead of flickering
float ln(float d,float h,float f){return clamp((h-abs(d))/f+.5,0.,1.)*min(1.,2.*h/f);}
float fil(float d,float f){return clamp(.5-d/f,0.,1.);}
float wallAt(vec2 p){if(uAOB.z<.0026)return 0.;vec2 q=(p-uAOB.xy)*uAOB.z+.5,e=abs(q-.5);return max(e.x,e.y)<.48?textureLod(uAO,q,0.).r:0.;}
`;
// w1 near detail, w2 street-sized blotches, w3 whole-block changes. r crazed cracks, g long cracks, b cloud, a drips and gum
// ground that a wider road is about to cover is skipped, so no pixel is worked out twice
const START=(under,ph)=>'vec2 p=vP.xz;road();'+(under?'if(Rc>'+under+'&&Rw>0.&&abs(Ro)<Rh-.45&&Rs>.5&&Rs<Rn-.5)discard;':'')+'vec2 ff=fwidth(p);float fw=max(ff.x,ff.y),nr=1.-smoothstep(.02,.09,fw),H=0.,rgh=.95;vec4 w1=texture2D(uWr,p/5.3),w2=texture2D(uWr,p.yx/17.3+.31),w3=texture2D(uWr,p/93.+.17);float sandy=smoothstep(-8200.,-9900.,p.x)*mix(.22,1.,smoothstep(650.,1150.,distance(p,vec2(-11650.,6000.)))),wl=wallAt(p);'+(ph?'vec3 du=vec3(.285,.235,.17)*(.72+.56*w1.b);':'vec3 du=vec3(.285,.235,.17)*tx(p/4.,6.);');
const END='{vec2 dh=vec2(dFdx(H),dFdy(H));gD+=clamp(dh,-fw*.45,fw*.45)*nr;}gR=rgh;diffuseColor.rgb=cc;';
const roadFS=(c,ph)=>START(c===1?'1.5':'',ph)+`float fq=tqF(p);float D=${c===2?'.05+.15*smoothstep(.45,1.,w2.b)+.13*smoothstep(.5,1.,w3.b)':'.09+.20*smoothstep(.35,.95,w2.b)+.16*smoothstep(.5,1.,w3.b)'},dirty=${c===2?'.72':'1.'};
vec2 pr=mat2(.79,.613,-.613,.79)*p/4.3+.37;float tb=smoothstep(.40,.60,w2.b*.75+w1.b*.25);vec3 as=diffuseColor.rgb*vec3(1.05,1.,.93)*mix(vec3(1.),max(vec3(.52),mix(tx(p/3.4,4.),tx(pr,4.),tb)),.85)*(.74+.30*w2.b)*(.78+.40*w3.b)*(.93+.14*w1.b);${ph?'bmp(p/3.4,4.,.018*(1.-.7*tb));':'bmp(p/3.4,4.,.018*(1.-tb));bmp(pr,4.,.019*tb);'}gQ=mix(1.,gQ,.6);
float paint=0.,trk=0.,oil=0.,wet=0.,cut=0.,edg=9.,keep=1.;
if(Rc>=0.&&Rw>0.){float J=(1.-Rj)*Rw,o=Ro+Rp*.99,h=Rh-abs(Rp)*.99,lw=2.*h/Rl,u=o+h,li=clamp(floor(u/lw),0.,Rl-1.),lc=u-(li+.5)*lw;edg=Rh-abs(Ro);
 // wheels polish two darker bands into each lane, engines drip between them
 trk=exp(-pow((abs(lc)-.74)/.30,2.))*step(1.5,Rh)*J*(.35+.75*smoothstep(.2,.8,w2.b*.6+w3.b*.4));float mid=exp(-lc*lc/.09)*step(1.5,Rh)*J;oil=mid*(.10+.32*smoothstep(.45,.95,w2.b))+w1.a*nr*(mid*.75+.10);
 if(Rp!=0.){float k=abs(Rp*Ro-(Rh-.98));oil+=exp(-k*k/.35)*(.16+w1.a*.6)*smoothstep(.35,.8,w2.b)*Rw;}
 // skids
 {float sc=floor(Rs/19.),q=h21(vec2(sc+floor(Rk*97.),li+3.));if(q<${c===2?'.34':'.17'}){float q2=fract(q*57.3),L=3.5+9.*q2,t=(Rs-sc*19.-1.-q2*5.)/L,b=lc+(fract(q*131.7)-.5)*.5+(fract(q*311.)-.5)*1.2*t*t;if(t>0.&&t<1.)trk+=ln(abs(b)-.70,.085,Rfo)*smoothstep(0.,.25,t)*smoothstep(1.,.72,t)*(.8+1.1*q2)*(.55+.45*w1.b)*J;}}
 // roads dug up for pipes and cables and never quite put back
 {float G=${c===2?'15.':'12.'},pc=floor(Rs/G),q=h21(vec2(pc,floor(Rk*911.))),q1=fract(q*37.7),q2=fract(q*71.3),q3=fract(q*113.9),sd=9.,tn=.70,wob=(w1.b-.5)*.07;
  if(q<.46)sd=max(abs(Rs-(pc+.32+.36*q1)*G)-(.55+2.2*q2*q2),abs(Ro-(q3-.5)*2.*max(0.,Rh-.9))-(.40+.8*q1));tn=q3<.55?.50+.16*q2:1.40+.35*q2;
  float tc=floor(Rs/43.),k=h21(vec2(tc,floor(Rk*577.)+5.));if(k<.42&&Rc>0.){float a=abs(Rs-(tc+.3+.4*fract(k*43.))*43.-Ro*(fract(k*19.)-.5)*.25)-(.24+.16*fract(k*91.));if(a<sd){sd=a;tn=.55+.95*step(.6,fract(k*61.));}}
  if(Rk<.38&&Rc>0.){float a=max(abs(Ro-(Rk/.38-.5)*Rh*1.1)-.30,abs(fract(Rs/32.)-.5)*32.-(h21(vec2(floor(Rs/32.),floor(Rk*331.)))<.62?7.+18.*Rk:-9.));if(a<sd){sd=a;tn=.60+.85*step(.23,Rk);}}
  sd+=wob;float f=max(Rfo,Rfs);cut=fil(sd,f)*Rw*(1.-fq);as*=mix(1.,tn,cut);float seam=ln(sd,.03,f)*Rw*(1.-fq);as*=1.-.75*seam*(.4+.6*w2.b);D*=1.-.45*cut;H+=(tn<1.?.010:-.012)*(1.-fq)*smoothstep(.04,-.04,sd);}
 ${c===2?`// lane lines, edge lines and crossings, worn thin and partly gone
 {float b=floor(u/lw+.5),d=u-b*lw,in1=step(.5,b)*step(b,Rl-.5),ds=abs(mod(Rs-8.+3.5,7.)-3.5)-1.3,gone=h21(vec2(floor((Rs-8.+3.5)/7.),b+floor(Rk*53.)));
  paint=in1*ln(d,.065,Rfo)*fil(ds,Rfs)*J*mix(1.,.12,step(gone,.34*(1.-fq)));paint=max(paint,ln(edg-.30,.055,Rfo)*.8*J*step(.42,h21(vec2(floor(Rs/9.+w2.b*.6),floor(Rk*77.)))));
  float z=max(fil(abs(Rs-Rz.x-1.5)-1.5,Rfs)*step(0.,Rz.x),fil(abs(Rs-Rz.y-1.5)-1.5,Rfs)*step(0.,Rz.y)),zb=abs(fract(Ro/1.1+.5)-.5)*1.1-.26;float zf=mix(fil(zb,Rfo),.48,smoothstep(.35,.9,Rfo))*step(.25,edg);
  paint=max(paint,z*zf*Rw*(1.-.55*trk));
  float left=smoothstep(.20,.60,w1.b*.42+w2.b*.38+w3.b*.10+.12*fract(Rk*7.));paint*=mix(.80,1.12,fq)*mix(.10,1.,max(left,fq*.93))*(1.-.75*trk*.6)*(1.-.85*cut)*(1.-.7*w1.r*nr);}`:''}
 // dust gathers where wheels do not sweep it away
 float e=max(edg+(w1.b-.5)*.35,0.);D+=(exp(-e/.36)*.75+exp(-e/1.1)*.38*w2.b)*dirty*Rw*(1.-.92*Rj)*(1.-.92*fq)-trk*.12;
 // crumbled rim
 {float r=fil(edg-.10-.42*smoothstep(.58,1.,w2.b)*w1.b,max(Rfo,.02))*Rw*step(.8,Rh)*(1.-Rj);r*=1.-fq;as=mix(as,du*.8*(.7+.5*w1.b),r*.8);H-=.012*smoothstep(.22,-.12,edg-.10-.42*smoothstep(.58,1.,w2.b)*w1.b)*Rw*(1.-Rj);}
}
// crazed tarmac in tired stretches, tar poured into the long cracks
float am=smoothstep(.60,.78,w3.b*.42+w2.b*.58)*(1.-cut)*(1.-.85*fq);as*=1.-am*(.62*w1.r*nr+.10*(1.-nr)+.10);H-=.005*w1.r*am;
float tar=w2.g*(1.-cut)*(1.-.9*fq)*smoothstep(.20,.42,w3.b);as=mix(as,vec3(.019,.019,.020),tar*.78);rgh-=.12*tar;
// potholes, floors full of dust
{vec2 q=p/${c===2?'13.':'8.5'},i=floor(q);float k=h21(i+31.7);if(k<${c===2?'.17':'.24'}*(1.-fq)){vec2 cn=(i+.25+.5*vec2(fract(k*47.),fract(k*89.)))*${c===2?'13.':'8.5'},dq=p-cn;float r=(.16+.34*fract(k*137.))*(1.-.5*sandy),d=length(dq*vec2(1.,1.+.5*fract(k*17.)))-r*(.62+.95*w1.b),a=fil(d,max(fw,.03));keep=1.-a;
 as=mix(as,du*(.62+.45*w1.b)*(.75+.4*smoothstep(0.,-.25,d)),a*.92);as*=1.-.42*exp(-pow(d/.045,2.))*nr;H-=.045*smoothstep(.05,-.12,d);D-=.1*a;}}
as*=1.-min(.55,trk*.17*(.6+.5*w2.b));as*=1.-.55*clamp(oil,0.,.9)*keep;rgh-=.04*trk+.16*clamp(oil,0.,1.);
as=mix(as,vec3(.40,.385,.335)*(.78+.34*w1.b),paint*keep);
// water: air conditioners dripping by the walls, doorsteps hosed down each morning
wet=smoothstep(.06,.24,wl*(.55+.9*w2.b)-.26+.20*w1.b)*smoothstep(.50,.72,w3.b*.35+w2.b*.65)*(1.-sandy)*${c===2?'.6':'1.'};
D+=sandy*(.20+.55*smoothstep(.35,.95,w2.b))+wl*.25*(1.-wet);D=clamp(D*(.72+.56*w1.b),0.,.93);
D*=1.-.62*fq;vec3 cc=mix(as,du*(.82+.3*w1.b),D*(1.-.5*paint));cc*=1.-.50*wet;rgh=mix(mix(rgh,.99,D),.50+.25*w1.b,wet);`+END;
// pavements: every shopfront its own tiles, some cracked, sunk or gone
const paveFS=(prom,ph)=>START('.5',ph)+`float on=step(0.,Rc)*step(.01,Rw),TS=${prom?'1.9':'1.25'};vec2 l=vec2(Rd.y,-Rd.x),uv=(on>.5?vec2(Rs,Ro):p)/TS,dx=(on>.5?vec2(dot(Rx,Rd),dot(Rx,l)):Rx)/TS,dy=(on>.5?vec2(dot(Ry,Rd),dot(Ry,l)):Ry)/TS;
vec3 as=diffuseColor.rgb*textureGrad(uSurf,vec3(uv,5.),dx,dy).rgb/.36;{vec4 t=textureGrad(uNrm,vec3(uv,5.),dx,dy);vec2 s=(t.xy-.50196)*float(textureSize(uNrm,0).x)*.4167;gD+=vec2(dot(s,dx),dot(s,dy))*${prom?'.016':'.020'};gQ*=.62+.76*t.z;gC*=t.w;}
float rw=floor(uv.y*6.),cl=floor(uv.x*3.+.5*mod(rw+1.,2.)),zn=floor((on>.5?Rs+Rk*40.:p.x)/${prom?'31.':'7.3'})+37.*step(0.,Ro)+floor(Rk*301.),zh=h21(vec2(zn,8.)),th=h21(vec2(cl+zn*3.,rw+5.));
vec3 tone=${prom?'vec3(1.)':'zh<.38?vec3(1.):zh<.56?vec3(1.10,.80,.68):zh<.74?vec3(1.12,.99,.76):zh<.86?vec3(.72,.73,.74):mix(vec3(1.12,.98,.74),vec3(.98,.68,.58),step(.5,fract((cl+rw)*.5)))'};
as*=tone*(.80+.34*w2.b)*(.84+.24*w3.b)*(1.+(th-.5)*.26*nr);
float bad=${prom?'.35':'1.'}*smoothstep(.25,.95,w3.b*.4+w2.b*.6),D=.12+.30*smoothstep(.30,.95,w2.b)*${prom?'.6':'1.'}+.12*w3.b,f2=max(length(dx),length(dy))*3.,tn=1.-smoothstep(.10,.40,f2);
// odd replacements, cracked, tilted and missing tiles
as*=mix(1.,.62+.8*fract(th*77.),step(.90,th)*tn);float hole=step(1.-.13*bad,fract(th*31.7))*tn,brk=step(1.-.35*bad,fract(th*13.3));as*=1.-.65*w1.r*brk*nr;{vec2 tl=(vec2(fract(th*5.),fract(th*9.))-.5)*.085*bad*tn*TS;gD+=vec2(dot(tl,dx),dot(tl,dy));}
vec2 te=abs(vec2(fract(uv.x*3.+.5*mod(rw+1.,2.)),fract(uv.y*6.))-.5);vec3 gone=du*(.60+.5*w1.b)*(1.-.45*smoothstep(.34,.5,max(te.x,te.y)));
// gum, drips and trodden dirt
as*=1.-.42*w1.a*nr-.30*smoothstep(.70,.97,w2.b*.6+w1.b*.4);
float gut=0.;if(on>.5&&Rc>0.){float g=abs(Ro)-Rh;
 // a plain stone edge along the road, black with exhaust, dust lying against it
 float ks=fil(abs(g-.09)-.09,Rfo),j=ln(fract(Rs/.9)-.5,.012,Rfs/.9);as=mix(as,vec3(.30,.27,.225)*(.60+.45*w1.b)*(1.-.5*j),ks*.85);hole*=1.-ks;as*=1.-.42*exp(-pow(g/.10,2.));D+=.55*exp(-abs(g-.28)/.22)*(.35+w2.b)*Rw;}
D+=smoothstep(.25,.6,wl)*.22;
float wet=smoothstep(.06,.22,wl*(.55+.9*w2.b)-.28+.22*w1.b)*smoothstep(.45,.66,w3.b*.35+w2.b*.65)*(1.-sandy);
D+=sandy*(.25+.55*smoothstep(.3,.9,w2.b));D=clamp(D*(.70+.60*w1.b),0.,.92)*(1.-.6*wet);
vec3 cc=mix(as,gone,hole);cc=mix(cc,du*(.85+.3*w1.b),D);cc*=1.-.50*wet;rgh=mix(mix(.93,.99,D),.50+.25*w1.b,wet);`+END;

// places that are swept, and markets that are not: latitude, longitude, metres, how much litter
const LAND=[[30.0445,31.2360,150,.35],[30.0467,31.2336,130,.35],[30.0446,31.2255,120,.4],[30.0293,31.2595,330,.25],[30.0318,31.2566,170,.35],[30.0288,31.2495,110,.4],[30.0458,31.2624,80,.6],[30.0496,31.2612,90,.6],[29.9948,31.1200,520,.015],[29.9765,31.1325,900,.35],[30.0476,31.2622,150,1.3],[30.0520,31.2480,220,1.3]].map(([a,o,r,v])=>[(o-31.241)*96410,-(a-30.049)*110850,r,v]);
export function initWear({T,U,FL,shade,S,phone,cam,wp}){
const px=(r,g,b,a)=>{const t=new T.DataTexture(new Uint8Array([r,g,b,a]),1,1);t.needsUpdate=true;return t};
const N=phone?224:448,SH=phone?12:28,fld=new Uint8Array(N*N*4),fT=new T.DataTexture(fld,N,N);fT.minFilter=fT.magFilter=T.LinearFilter;
const sg=new Float32Array(256*3*SH*4),sT=new T.DataTexture(sg,256*3,SH,T.RGBAFormat,T.FloatType);sT.needsUpdate=true;
U.uWr={value:px(0,0,128,0)};U.uWf={value:fT};U.uWs={value:sT};U.uWo={value:new T.Vector4(1e7,1e7,1/N,0)};U.uWl={value:new T.Vector3(0,0,1)};U.uTq={value:new T.Vector4(-575,488,122,222)};
const kinds={major:roadFS(2,phone),minor:roadFS(1,phone),walk:roadFS(0,phone),side:paveFS(false,phone),prom:paveFS(true,phone)};
for(const k in kinds){const f=FL[k],mk=f.make,on=m=>shade(m,'',wp,HEAD,kinds[k]);on(f.mat);f.make=l=>on(mk(l))}
(async()=>{const r=await fetch(phone?'wear_s.webp':'wear.webp');if(!r.ok)throw Error('wear');const b=await createImageBitmap(await r.blob(),{premultiplyAlpha:'none',colorSpaceConversion:'none'}),M=b.width,c=document.createElement('canvas');c.width=M;c.height=M*4;const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(b,0,0);const d=g.getImageData(0,0,M,M*4).data,o=new Uint8Array(M*M*4);for(let k=0;k<4;k++)for(let i=0,q=k*M*M*4;i<M*M;i++)o[i*4+k]=d[q+i*4];c.width=0;
 const t=new T.DataTexture(o,M,M);Object.assign(t,{wrapS:T.RepeatWrapping,wrapT:T.RepeatWrapping,magFilter:T.LinearFilter,minFilter:T.LinearMipmapLinearFilter,generateMipmaps:true,anisotropy:phone?2:4,needsUpdate:true});U.uWr.value=t})().catch(e=>console.error(e));
// ---- which street is this? one square metre per cell, nearest street and how close the next crossing is
let W=null,L=null,E=null,job=null,ljob=null,fx=1e9,fz=1e9,nE=0,lx=1e9,lz=1e9;const best=new Float32Array(N*N),smo=x=>{x=x<0?0:x>1?1:x;return x*x*(3-2*x)},fr=x=>x-Math.floor(x),h1=(a,b)=>{const x=Math.sin(a*127.1+b*311.7)*43758.5453;return x-Math.floor(x)};
const sideOf=k=>Math.sin(k*78.233)*43758.5453%1>0?1:-1,parks=e=>e.c===1&&e.w>=5.5&&!e.br&&e.len>18;
const dirt=(x,z)=>{let v=1;for(const q of LAND){const d=Math.hypot(x-q[0],z-q[1])/q[2];if(d<1.4)v+=(q[3]-v)*smo((1.4-d)/.5)}return v};
const rows=(a,b,c,d,ux,uz,R,ox,oz,f)=>{const j0=Math.max(0,Math.floor(Math.min(b,d)-R-oz)),j1=Math.min(N-1,Math.ceil(Math.max(b,d)+R-oz)),i0=Math.max(0,Math.floor(Math.min(a,c)-R-ox)),i1=Math.min(N-1,Math.ceil(Math.max(a,c)+R-ox));
 for(let j=j0;j<=j1;j++){let p=i0,q=i1;const z=oz+j+.5;if(Math.abs(uz)>.02){const m=a+(z-b)*ux/uz-ox,w=R/Math.abs(uz)+1;p=Math.max(p,Math.floor(m-w));q=Math.min(q,Math.ceil(m+w))}for(let i=p;i<=q;i++)f(j*N+i,ox+i+.5,z)}};
function*field(x,z){const ox=Math.round(x)-N/2,oz=Math.round(z)-N/2,ks=L.near(x,-z,N*.74).filter(k=>{const e=E[k];return!e.br&&e.c<3&&e.len>2});best.fill(1e6);const F=fldB;F.fill(0);yield;
 const ends=new Map(),key=p=>Math.round(p[0]*2)+','+Math.round(p[1]*2),un=(a,b)=>{const l=Math.hypot(b[0]-a[0],b[1]-a[1])||1;return[(b[0]-a[0])/l,(b[1]-a[1])/l]};
 for(const k of ks){const e=E[k];if(e.c<1)continue;const p=e.p,n=p.length;for(const [q,d] of[[p[0],un(p[0],p[1])],[p[n-1],un(p[n-1],p[n-2])]]){const i=key(q);let a=ends.get(i);if(!a)ends.set(i,a=[]);a.push([k,d,e.w/2,e.c])}}yield;
 let id=1,cnt=0;const sE=[-1],sU=[0],sV=[0],segs=[],MX=256*SH-1;
 for(const k of ks){const e=E[k],hw=e.w/2,rk=fr(k*.6180339887+.013),ln=e.c===2?Math.max(2,Math.round(e.w/3.3)):e.w>=6.5&&!parks(e)?2:1,G=dirt(e.p[0][0],-e.p[0][1]),g=Math.min(255,G*(e.c===0?200:e.c===1?160:90)|0);let z0=-1,z1=-1;
  if(e.c===2&&e.len>30){const at=(i,d)=>{let o=0;for(const q of ends.get(key(i))||[])if(q[0]!==k&&Math.abs(q[1][0]*d[1]-q[1][1]*d[0])>.35)o=Math.max(o,q[2]);return o},p=e.p,n=p.length,a=at(p[0],un(p[0],p[1])),b=at(p[n-1],un(p[n-1],p[n-2]));if(a&&h1(k,3)<.72)z0=a+1.2;if(b&&h1(k,4)<.72)z1=e.len-b-4.2}
  for(let i=1;i<e.p.length;i++){const A=e.p[i-1],C=e.p[i],a=A[0],b=-A[1],c=C[0],d=-C[1],l=Math.hypot(c-a,d-b);if(l<.05||id>=MX)continue;const R=hw+(e.c?6:1.6);if(Math.max(a,c)+R<ox||Math.min(a,c)-R>ox+N||Math.max(b,d)+R<oz||Math.min(b,d)-R>oz+N)continue;
   const ux=(c-a)/l,uz=(d-b)/l,o=id*12;sB[o]=a;sB[o+1]=b;sB[o+2]=ux;sB[o+3]=uz;sB[o+4]=e.cum[i-1];sB[o+5]=hw;sB[o+6]=e.c*8+ln;sB[o+7]=rk;sB[o+8]=e.len;sB[o+9]=z0;sB[o+10]=z1;sB[o+11]=parks(e)?sideOf(k):0;sE.push(k);sU.push(ux);sV.push(uz);segs.push([a,b,c,d,ux,uz,l,hw,e.c]);
   const me=id++;rows(a,b,c,d,ux,uz,R,ox,oz,(q,X,Z)=>{const rx=X-a,rz=Z-b,t=Math.max(0,Math.min(l,rx*ux+rz*uz)),D=Math.hypot(rx-ux*t,rz-uz*t)-hw,m=D<.3?D*.1-10*(e.c+1):D;if(D<R-hw&&m<best[q]){best[q]=m;F[q*4+1]=g;F[q*4+2]=me&255;F[q*4+3]=me>>8}});
   if(++cnt%5===0)yield}}
 for(let s=0;s<segs.length;s++){const [a,b,c,d,ux,uz,l,hw,C]=segs[s];if(C<1)continue;const k=sE[s+1];rows(a,b,c,d,ux,uz,hw+3,ox,oz,(q,X,Z)=>{const o=F[q*4+2]+F[q*4+3]*256;if(!o||sE[o]===k||Math.abs(sU[o]*uz-sV[o]*ux)<.35)return;const rx=X-a,rz=Z-b,t=Math.max(0,Math.min(l,rx*ux+rz*uz)),D=Math.hypot(rx-ux*t,rz-uz*t)-hw,v=255*smo(1-D/3)|0;if(v>F[q*4])F[q*4]=v});if(s%8===7)yield}
 yield;
 fld.set(F);sg.set(sB);fT.needsUpdate=sT.needsUpdate=true;U.uWo.value.set(ox,oz,1/N,0)}
const fldB=new Uint8Array(fld.length),sB=new Float32Array(sg.length);
// ---- litter: a few crumpled sheets and a few small round things, each kind one draw call
const NA=ri(phone,203,664),NB=ri(phone,85,268),NM=ri(phone,18,46),RL=ri(phone,38,62);
const mesh=(g,n,vb,fb,fh='')=>{const A={iA:new T.InstancedBufferAttribute(new Float32Array(n*3),3),iM:new T.InstancedBufferAttribute(new Float32Array(n*4),4)};for(const k in A)g.setAttribute(k,A[k]);
 const m=new T.InstancedMesh(g,shade(new T.MeshStandardMaterial({roughness:.85,side:T.DoubleSide}),'attribute vec3 iA;attribute vec4 iM;uniform vec3 uWl;varying vec3 vK,vO;varying vec4 vM;float hv(vec2 q){return fract(sin(dot(q,vec2(12.9898,78.233)))*43758.5453);}\n','vO=position;vM=iM;vK=iA;float fd=1.-smoothstep(uWl.z*.72,uWl.z,distance(instanceMatrix[3].xz,uWl.xy));'+vb+'transformed*=fd;vP=(instanceMatrix*vec4(transformed,1.)).xyz;','varying vec3 vK,vO;varying vec4 vM;\n'+fh,'diffuseColor.rgb=vK;'+fb,''),n);m.frustumCulled=false;m.renderOrder=23;m.receiveShadow=true;m.count=0;m.A=A;S.add(m);return m};
const FN='{vec3 n=normalize(cross(dFdx(vP),dFdy(vP)));gN=dot(n,cameraPosition-vP)<0.?-n:n;}';
// kinds: 0 paper 1 wrapper 2 leaf 3 peel 4 flattened carton 5 plastic bag
const sheets=mesh(new T.PlaneGeometry(1,1,5,5).rotateX(-Math.PI/2),NA,`float t=iM.x,sd=iM.y*91.;vec2 c=position.xz,g=floor(c*5.+3.1);float r1=hv(g+sd),r2=hv(g+sd+7.3),ed=max(abs(c.x),abs(c.y));vec2 sz=t<.5?vec2(.19,.27):t<1.5?vec2(.10,.15):t<2.5?vec2(.045,.085):t<3.5?vec2(.07,.13):t<4.5?vec2(.17,.24):vec2(.27,.33);
 float up=t<.5?.035:t<1.5?.030:t<2.5?.012:t<3.5?.030:t<4.5?.012:.0;c+=(vec2(r1,r2)-.5)*(t>3.5&&t<4.5?.03:.13);if(t>1.5&&t<3.5)c.x*=sqrt(max(.02,1.-pow(abs(c.y)*2.,1.7)));
 transformed.xz=c*sz;transformed.y=.004+up*r1*r2*2.;if(t<.5)transformed.y+=.05*iM.z*pow(max(0.,c.x+c.y),1.6)*2.;if(t>2.5&&t<3.5)transformed.y+=.045*c.x*c.x*4.+.02*c.y*c.y*4.;if(t>3.5&&t<4.5)transformed.y+=.05*max(0.,abs(c.x)-.22)*iM.z*3.;
 if(t>4.5){float b=max(0.,1.-ed*2.);transformed.xz*=.80+.35*r1;transformed.y=.006+.095*sqrt(b)*(.62+.45*r2)*(.6+.6*iM.z);if(iM.w>0.){float a=uTime*.31+iM.y*40.,q=sin(a)+.45*sin(a*2.3+1.),s=.35*sin(a*1.7);transformed.y*=1.+.35*sin(uTime*3.1+position.x*5.+sd);mat2 R=mat2(cos(s),-sin(s),sin(s),cos(s));transformed.xz=R*transformed.xz;transformed.z+=q*iM.w;transformed.y+=.03*(1.+sin(a*5.))*abs(cos(a));}}`,
 'float t=vM.x;diffuseColor.rgb*=.72+.38*ns(vO.xz*4.+vM.y*50.);if(t<.5&&vM.z<.5){vec2 q=vO.xz;float f=1.-smoothstep(.002,.010,fwidth(vP.x)+fwidth(vP.z));diffuseColor.rgb*=1.-.45*f*step(.42,fract(q.y*17.))*step(abs(q.x),.42)*step(abs(q.y),.43)*step(.22,h21(vec2(floor(q.x*22.),floor(q.y*17.))));}if(t>.5&&t<1.5){gR=.38;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.62,.60,.55),step(abs(vO.z+vO.x*.4),.10)+step(.44,abs(vO.z)));}if(t>4.5){gR=.42;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.55,.53,.48),step(.72,vM.z)*step(.55,fract(vO.x*9.))*.55);}diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.30,.25,.18),.22);'+FN+'if(t>4.5){vec2 q=vO.xz*13.+vM.y*70.;gN=normalize(gN+vec3(ns(q)-.5,1.,ns(q.yx+7.)-.5)*vec3(1.6,.7,1.6));}');
// kinds: 0 bottle 1 cup 2 squashed can 3 cigarette end
const rounds=mesh(new T.CylinderGeometry(1,1,1,phone?7:9,5),NB,`float t=iM.x,y=position.y+.5,R,Hh;if(t<.5){R=y<.7?.033:y<.9?mix(.033,.014,(y-.7)/.2):.015;Hh=.23;}else if(t<1.5){R=mix(.026,.038,y);Hh=.095;}else if(t<2.5){R=.031;Hh=.10;}else{R=.004;Hh=.030;}
 float cr=t<2.5?1.-iM.z*(.35+.4*sin(y*9.+iM.y*20.)*sin(atan(position.z,position.x)*2.)):1.;transformed=vec3(position.x*R*cr,(y-.5)*Hh*(t>1.5&&t<2.5?1.-.55*iM.z:1.),position.z*R*cr);if(iM.w>.5)transformed=vec3(transformed.x,transformed.z+R*.93,-transformed.y);else transformed.y+=Hh*.5*(t>1.5&&t<2.5?1.-.55*iM.z:1.);`,
 'float t=vM.x,y=vO.y+.5;if(t<.5){gR=.18;if(y>.9)diffuseColor.rgb=fract(vM.y*7.)<.5?vec3(.10,.22,.42):vec3(.5,.5,.47);else if(y>.34&&y<.62)diffuseColor.rgb=mix(vec3(.52,.50,.44),vec3(.12,.30,.36),fract(vM.y*13.));else diffuseColor.rgb*=.8+.3*abs(vO.x);}else if(t<1.5){if(y>.99)diffuseColor.rgb*=.35;else diffuseColor.rgb*=.8+.2*step(.12,abs(y-.55));}else if(t<2.5){gR=.35;gM=.5;if(abs(y-.5)>.46)diffuseColor.rgb=vec3(.42);}else diffuseColor.rgb=y<.32?vec3(.52,.27,.10):y>.93?vec3(.05):vec3(.62,.60,.55);diffuseColor.rgb=mix(diffuseColor.rgb*(.8+.3*ns(vO.xy*6.+vM.y*30.)),vec3(.30,.25,.18),.2);');
// ---- manhole covers in their square of concrete: made-up castings, plain words only
U.uWm={value:px(90,90,90,255)};{const c=document.createElement('canvas');c.width=512;c.height=256;const g=c.getContext('2d');for(let k=0;k<2;k++){g.save();g.beginPath();g.rect(k*256,0,256,256);g.clip();g.translate(k*256+128,128);g.fillStyle='#a49a88';g.fillRect(-128,-128,256,256);for(let i=0;i<900;i++){const v=110+80*fr(i*.618)|0;g.fillStyle=`rgba(${v},${v*.95|0},${v*.85|0},.35)`;g.fillRect(-128+256*h1(i,k+1),-128+256*h1(i,k+2),1+3*h1(i,5),1+3*h1(i,6))}
  g.strokeStyle='#3c3833';g.lineWidth=2;g.beginPath();g.moveTo(-128,-70);g.lineTo(-104,-60);g.lineTo(-92,-34);g.moveTo(128,60);g.lineTo(100,72);g.lineTo(70,128);g.stroke();
  const ring=(r,f)=>{g.fillStyle=f;g.beginPath();g.arc(0,0,r,0,7);g.fill()};ring(100,'#17140f');ring(96,'#6d655a');ring(86,'#1d1914');ring(83,'#5b544a');g.strokeStyle='#8b8171';g.fillStyle='#8b8171';
  if(k){for(let a=0;a<8;a++){g.save();g.rotate(a*Math.PI/4);g.lineWidth=5;g.strokeRect(-30,-30,60,60);g.fillRect(52,-4,22,8);g.beginPath();g.arc(46,19,5,0,7);g.fill();g.restore()}ring(17,'#1d1914');ring(12,'#8b8171')}
  else{for(let y=-78;y<=78;y+=13)for(let x=-78;x<=78;x+=13)if(Math.hypot(x,y)<78&&Math.abs(y)>20){g.save();g.translate(x,y);g.rotate(((x+y)/13&1)?.785:-.785);g.fillRect(-5,-1.8,10,3.6);g.restore()}g.font='700 30px "Reem Kufi","Noto Naskh Arabic",sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText('صرف صحي',0,2)}
  ring(0,'#000');g.fillStyle='#0c0a08';g.fillRect(-3,-74,6,14);g.fillRect(-3,60,6,14);g.restore()}
 const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;t.flipY=false;U.uWm.value=t}
const holes=mesh(new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),NM,'fd=1.-smoothstep(uDetR*.8,uDetR,distance(instanceMatrix[3].xz,uWl.xy));'.replace(/uDetR/g,phone?'60.':'95.'),
 'vec2 q=vO.xz+.5;vec2 e=.5-abs(vO.xz);float rg=ns(vP.xz*9.)*.05+ns(vP.xz*31.)*.025;if(min(e.x,e.y)<rg)discard;vec3 tc=texture2D(uWm,vec2((q.x+vM.x)*.5,q.y)).rgb;float lu=dot(tc,vec3(.33)),r=length(vO.xz),iron=1.-smoothstep(.385,.395,r),nz=ns(vP.xz*2.3+vM.y*9.);diffuseColor.rgb=mix(tc*vec3(.52,.48,.42)*(.36+.40*nz),mix(tc*vec3(.62,.56,.50),vec3(.20,.115,.06),.35*nz),iron);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.29,.24,.17),(.18+.45*smoothstep(.45,.9,nz))*(1.-.6*smoothstep(.12,.3,lu)*iron));gR=mix(.95,.62,iron);gM=iron*.35;float fh=(1.-smoothstep(.004,.02,fwidth(vP.x)+fwidth(vP.z)))*.02;gD+=vec2(dFdx(lu),dFdy(lu))*fh;','uniform sampler2D uWm;\n');
const M=new T.Matrix4,Q=new T.Quaternion,UP=new T.Vector3(0,1,0),V=new T.Vector3,V2=new T.Vector3(1,1,1),C=new T.Color;
const lift=(x,y)=>{const g=W.gy(x,y);return g>.05?g+.145:g+.004};
const WR=[0xa02a22,0x1d4f8a,0xc0921f,0x2c7a4a,0x9aa0a6,0x7a3a78],PA=[0xcfc9bb,0xb9b29f,0xd8d4c8,0xa79f8c],LF=[0x6b5a2a,0x7a6a36,0x4f4a22,0x5d4526],PE=[0xb5641c,0xa88a2a,0x6b4a1e,0x8c9a3a],CT=[0x8a6a44,0x7a5c3a,0x9a7a52],BG=[0xc9c7c0,0x1c1c1e,0x4a7aa8,0xb9b7ae,0xb86a78,0x2f6a4a],BO=[0x9fb0b0,0x8fa8a0,0x3f6a45,0xa8b4b8],CN=[0x8a2420,0x9a9c9e,0x24507a,0xb08a2a];
const cA=[],posEdge=(e,s)=>{let lo=1,hi=e.cum.length-1;while(lo<hi){const m=lo+hi>>1;e.cum[m]<s?lo=m+1:hi=m}const a=e.p[lo-1],b=e.p[lo],l=e.cum[lo]-e.cum[lo-1]||1,t=(s-e.cum[lo-1])/l;pe[0]=a[0]+(b[0]-a[0])*t;pe[1]=a[1]+(b[1]-a[1])*t;pe[2]=(b[0]-a[0])/l;pe[3]=(b[1]-a[1])/l;return pe},pe=[0,0,0,0];
function*litter(x,z){const y=-z,R=RL,RM=ri(phone,60,95);cA.length=0;const ho=[];let n=0;
 for(const k of L.near(x,y,RM)){const e=E[k];if(e.br||e.c>2||e.len<6)continue;
  if(e.c>0&&e.w>3.2)for(let i=0;i*37<e.len;i++){const q=h1(k*3.1+i,17);if(q>.5)continue;const s=Math.min(e.len-3,i*37+6+q*50),p=posEdge(e,s),o=(h1(k+i,18)-.5)*Math.max(0,e.w-2.2),X=p[0]-p[3]*o,Y=p[1]+p[2]*o,d=Math.hypot(X-x,Y-y);if(d<RM&&s>3)ho.push([d,X,Y,Math.atan2(p[2],-p[3]),q<.25?0:1,h1(k+i,19)])}
  const D=dirt(e.p[0][0],-e.p[0][1]),pr=(e.c===0?.22:e.c===1?.165:.10)*D*TRASH,st=1.35;
  for(let i=1;i*st<e.len-1;i++){if(++n%160===0)yield;const cl=h1(k*1.7+Math.floor(i/6),41);if(cl>.62)continue;const pp=pr*(cl<.13?3.4:1.15);for(let sd=-1;sd<2;sd+=2){const q=h1(k+i*.37,sd*5.3+23);if(q>pp)continue;const p=posEdge(e,i*st+h1(i,k)*1.2);if(q>pp*trashAt(p[0],p[1])/TRASH)continue;if(Math.abs(p[0]-x)>R||Math.abs(p[1]-y)>R)continue;const dx=p[2],dy=p[3],u=h1(k+i,sd+61),hw=e.w/2,m=u<.72?1:2;
    for(let j=0;j<(cl<.13&&u<.5?3:m);j++){const a=h1(i+j*7.7,k+sd),b=h1(i*1.3+j*3.1,k+sd+9),o=sd*(e.c===0?hw*(.98-.45*a*a):b<.74?hw-.10-.5*a*a:hw+.3+1.5*a),X=p[0]-dy*o+dx*(b-.5)*.9,Y=p[1]+dx*o+dy*(b-.5)*.9,d=Math.hypot(X-x,Y-y);if(d<R&&W.inBuilding(X,Y)<0)cA.push([d,X,Y,h1(X,Y),fr(a*17+b*5),Math.atan2(dx,-dy)])}}}}
 // fallen leaves and pods under the street trees
 const tr=W.L.trees0[0];for(let i=0;i<tr.length;i+=3){const X=tr[i]/10,Y=tr[i+1]/10;if(X-x>R||x-X>R||Y-y>R||y-Y>R)continue;for(let j=0;j<4;j++){const a=h1(i,j)*6.283,r=.5+1.9*h1(i,j+9),A=X+Math.cos(a)*r,B=Y+Math.sin(a)*r,d=Math.hypot(A-x,B-y);if(d<R*.7&&W.inBuilding(A,B)<0)cA.push([d,A,B,-1,h1(i,j+20),a])}}yield;
 cA.sort((a,b)=>a[0]-b[0]);yield;let na=0,nb=0,nf=0,last=R;const put=(m,i,X,Y,a,t,s,c,w,hx,up=0)=>{M.compose(V.set(X,lift(X,Y)+up,-Y),Q.setFromAxisAngle(UP,a),V2);m.setMatrixAt(i,M);C.set(hx).multiplyScalar(.75+.4*s);m.A.iA.setXYZ(i,C.r,C.g,C.b);m.A.iM.setXYZW(i,t,s,c,w)};
 for(const [d,X,Y,t0,s,al] of cA){const a=s*6.283,pk=l=>l[Math.floor(fr(s*31.7)*l.length)],c=fr(s*57.1);if(na>=NA||nb>=NB){last=d;break}
  if(t0<0)put(sheets,na++,X,Y,a,2,s,c,0,pk(LF));else if(t0<.21)put(sheets,na++,X,Y,a,0,s,c,0,pk(PA));else if(t0<.38)put(sheets,na++,X,Y,a,1,s,c,0,pk(WR));else if(t0<.46)put(sheets,na++,X,Y,a,3,s,c,0,pk(PE));else if(t0<.52)put(sheets,na++,X,Y,a,4,s,c,0,pk(CT));else if(t0<.60)put(sheets,na++,X,Y,a,2,s,c,0,pk(LF));
  else if(t0<.69){const f=nf<(phone?3:6)&&s<.4&&d>4;if(f)nf++;put(sheets,na++,X,Y,f?al:a,5,s,c,f?.55:0,pk(BG))}else if(t0<.77)put(rounds,nb++,X,Y,a,0,s,c*.4,1,pk(BO));else if(t0<.85)put(rounds,nb++,X,Y,a,1,s,c*.8,s<.7?1:0,0xc8c3b6);else if(t0<.89)put(rounds,nb++,X,Y,a,2,s,.5+c*.5,s<.6?1:0,pk(CN));else if(d<R*.45)put(rounds,nb++,X,Y,a,3,s,0,1,0xffffff)}
 ho.sort((a,b)=>a[0]-b[0]);const nh=Math.min(NM,ho.length);for(let i=0;i<nh;i++){const [,X,Y,a,t,s]=ho[i];put(holes,i,X,Y,a,t,s,0,0,0xffffff,.002)}
 for(const [m,c] of[[sheets,na],[rounds,nb],[holes,nh]]){m.count=c;m.instanceMatrix.needsUpdate=m.A.iA.needsUpdate=m.A.iM.needsUpdate=true}rad=last;return}
let rad=RL,cur=RL;const run=(j,ms)=>{const t=performance.now();for(;;){if(j.next().done)return null;if(performance.now()-t>ms)return j}};
return{start(w,life){W=w;L=life;E=life.dbg.E},stats:()=>({sheets:sheets.count,rounds:rounds.count,holes:holes.count,rad,N}),
 // F is what the viewer looks at. Work is cut into slices well under a millisecond, unless the viewer has just jumped somewhere new
 tick(F){if(!E)return;const x=F.x,z=F.z,far=Math.hypot(x-fx,z-fz);
  if(far>N*.13||E.length!==nE&&!job){const j=far>N*.36||fx>1e8;if(!job||j){job=field(x,z);fx=x;fz=z;nE=E.length}if(j)job=run(job,2.0)}else if(!job&&Math.hypot(x-lx,z-lz)>(phone?6:8)&&!ljob){ljob=litter(x,z);const j=Math.hypot(x-lx,z-lz)>RL*.5;lx=x;lz=z;if(j)ljob=run(ljob,1.5)}
  if(job)job=run(job,.45);else if(ljob)ljob=run(ljob,.45);const v=cam.position.y-F.y<260;sheets.visible=rounds.visible=holes.visible=v;const u=U.uWl.value;cur=Math.min(rad,cur+.25);u.set(x,z,Math.max(6,cur-(phone?7:9)))}}}
