// The main attractions: modelled one by one on their real footprints. A light version of each is always there; the detailed one loads as you come near.
const inflate=async b64=>{const s=atob(b64),a=new Uint8Array(s.length);for(let i=0;i<a.length;i++)a[i]=s.charCodeAt(i);return new Uint8Array(await new Response(new Blob([a]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())};
export async function initLandmarks(w){const {T,S,U,cam,phone,shade,get,rest,mons}=w;
const decode=async q=>{const b=await inflate(q.d),n=q.nv,t=q.nt*3,p=new Float32Array(n*3),c=new Uint8Array(n*4),m=new Uint8Array(n*4),nr=new Int8Array(n*4);let o=0;
 for(let k=0;k<3;k++){let v=0;for(let i=0;i<n;i++){v=(v+(b[o+i]|b[o+n+i]<<8))<<16>>16;p[i*3+k]=v*q.s}o+=n*2}
 for(let k=0;k<8;k++){let v=0;for(let i=0;i<n;i++){v=v+b[o+i]&255;if(k<3)nr[i*4+k]=v<<24>>24;else if(k===3)m[i*4]=v;else if(k<7)c[i*4+k-4]=v;else c[i*4+3]=v}o+=n}
 const ix=n>65535?new Uint32Array(t):new Uint16Array(t);let v=0;for(let i=0;i<t;i++){v=v+(b[o+i]|b[o+t+i]<<8|b[o+2*t+i]<<16|b[o+3*t+i]<<24)|0;ix[i]=v}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(p,3));g.setAttribute('normal',new T.BufferAttribute(nr,4,true));g.setAttribute('aC',new T.BufferAttribute(c,4,true));g.setAttribute('aM',new T.BufferAttribute(m,4));g.setIndex(new T.BufferAttribute(ix,1));g.computeBoundingSphere();return g};
// ---- one material for everything; each part carries its own number
const VH='attribute vec4 aC,aM;varying vec4 vC;varying float vM,vY;varying vec3 vW,vL;\n',FH='varying vec4 vC;varying float vM,vY;varying vec3 vW,vL;float gE=0.,gF=1.;vec3 gEc=vec3(0.);\nfloat sn3(vec3 p){float i=floor(p.y),f=p.y-i;f=f*f*(3.-2.*f);return mix(ns(p.xz+i*17.31),ns(p.xz+(i+1.)*17.31),f);}\n';
const FB=`int m=int(vM+.5);bool uq=m>31;if(uq)m-=32;vec3 wn=normalize(vW),fnw=gl_FrontFacing?wn:-wn;vec3 an=abs(wn);bool fl=an.y>.72;vec3 dw=fwidth(vW);bool cv=dw.x+dw.y+dw.z>2e-5;vec2 hd=normalize(wn.xz+vec2(1e-5,0.));vec2 q=fl?vL.xz:cv?vec2(an.x>an.z?vL.z:vL.x,vP.y):vec2(dot(vL.xz,vec2(-hd.y,hd.x)),vP.y);float fw=length(fwidth(q)),ff=1.-smoothstep(.02,.16,fw),f2=1.-smoothstep(.10,.7,fw);
 float n1=ns(q*.35),n2=ns(q*2.3),n3=ns(vP.xz*.07+vP.y*.03),st=ns(vec2(q.x*1.7,q.y*.13));vec3 c;gR=.9;gM=0.;
 if(m==0||m==10||m==18||m==2){float ch=m==10?.62:.52;vec2 b=vec2(q.x/1.05+.5*mod(floor(q.y/ch),2.),q.y/ch);if(fl)b=q/1.0;vec2 bf=fract(b),e=min(bf,1.-bf)*vec2(1.05,ch);float id=h21(floor(b)),j=1.-smoothstep(.0,.022+fw*.7,min(e.x,e.y));
  if(m==0){c=mix(vec3(.46,.36,.245),vec3(.655,.555,.415),mix(id,.5,cv?.85:1.-f2));c*=mix(vec3(1.),tx2(q,3.,2.6),.5)*(.80+.24*n1+.14*st);bmp(q/2.6,3.,.03);c*=1.-.62*j*ff*(cv?.12:1.);gD+=vec2(0.);}
  else if(m==10){float r=mod(floor(q.y/ch),2.);if(fl)r=0.;c=mix(vec3(.60,.50,.36),vec3(.36,.17,.115),r*mix(1.,.0,0.));c=mix(vec3(.50,.36,.255),c,smoothstep(1.6,.35,fwidth(q.y)/ch*1.6));c*=(.85+.22*id)*mix(vec3(1.),tx2(q,3.,2.6),.6)*(1.-.3*j*ff);bmp(q/2.6,3.,.035);}
  else{float ve=ns(q*vec2(.9,1.6)+ns(q*1.3)*2.2),v2=1.-smoothstep(.0,.07,abs(ve-.5));c=mix(vec3(.62,.545,.42),vec3(.72,.66,.55),ns(q*vec2(.7,2.4)+id*9.));if(m==2)c=vec3(.70,.66,.59)*(.93+.1*id);c*=1.-.20*v2*f2;c*=.90+.14*n1+.05*(id-.5)*f2;gR=m==2?.32:.42;c*=1.-.22*j*ff;}
 }else if(m==1){c=vec3(.565,.475,.345)*mix(vec3(1.),tx2(q,0.,3.4),.7)*(.78+.26*n1+.16*st);bmp(q/3.4,0.,.014);float pt=smoothstep(.62,.68,ns(q*.45+7.)*.8+n2*.2);c=mix(c,c*vec3(.80,.77,.72),pt);}
 else if(m==3){c=vec3(.36,.375,.385)*(.82+.24*n1+.10*n2);c=mix(c,vec3(.40,.36,.29),smoothstep(.45,.95,wn.y)*.35*n3);gR=.46+.2*n2;gM=.55;gS=1.;}
 else if(m==4){vec2 g=abs(fract(q/vec2(.30,.34))-.5);float bar=step(.43,max(g.x,g.y));bar=mix(.26,bar,ff);c=mix(vec3(.030,.032,.036),vec3(.17,.135,.095),bar);gR=mix(.10,.7,bar);gM=mix(.4,.0,bar);gE=.55*(1.-bar)*step(.35,h21(floor(vP.xz/3.)+floor(vP.y/4.)));gEc=vec3(1.,.62,.28);gF=0.;}
 else if(m==5){c=vec3(.80,.55,.20);gR=.28;gM=.95;}
 else if(m==6){vec2 g=abs(fract(q/.16)-.5);float bar=mix(1.,step(.24,max(g.x,g.y)),ff);c=vec3(.115,.066,.038)*(.7+.5*ns(q*vec2(9.,1.2)))*mix(.35,1.,bar);gR=.62;}
 else if(m==7){c=mix(vec3(.11,.085,.055),vec3(.10,.15,.12),smoothstep(.5,.85,n2*.6+n1*.4)*.6);gR=.42;gM=.72;}
 else if(m==8){vec2 b=vec2(q.x/.09,q.y/.13);float id=h21(floor(b));c=vec3(.60,.515,.395)*(.90+.16*mix(id,.5,1.-smoothstep(.2,.02,fw)*1.))*(.86+.18*st);gR=.62;}
 else if(m==9){c=vec3(.53,.255,.185)*mix(vec3(1.),tx2(q,0.,3.4),.6)*(.86+.18*n1+.10*st);bmp(q/3.4,0.,.03);}
 else if(m==11){vec2 b=fract(vec2(q.x/.22+.5*mod(floor(q.y/.22),2.),q.y/.22));c=mix(vec3(.045,.20,.155),vec3(.07,.30,.22),n2)*(1.-.3*step(.88,max(b.x,b.y))*ff);gR=.22;gM=.05;}
 else if(m==12){vec2 b=q/1.35,bf=fract(b),e=min(bf,1.-bf);float id=h21(floor(b)),j=1.-smoothstep(0.,.018+fw*.5,min(e.x,e.y));c=vec3(.60,.55,.465)*(.88+.2*mix(id,.5,1.-f2))*(.88+.2*n1)*mix(vec3(1.),tx2(q,3.,2.8),.35);c*=1.-.3*j*ff;gR=.72+.2*n2;c*=vec3(1.05,1.,.92);}
 else if(m==13){c=mix(vec3(.33,.215,.175),vec3(.45,.315,.26),ns(q*14.)*ff+.5*(1.-ff))*(.85+.2*n1)*(1.-.3*step(.72,ns(q*23.))*ff);gR=.45;}
 else if(m==14){c=min(vC.rgb*2.32,vec3(1.))*.8;gE=.25+2.4*uNight;gEc=vC.rgb*2.3;gF=0.;gR=.4;}
 else if(m==15){c=vec3(.36,.19,.125)*tx2(q,1.,2.4);bmp(q/2.4,1.,.05);}
 else if(m==16){c=vec3(.95)*(.82+.22*ns(q*31.)*ff+.12*n2);gR=.97;}
 else if(m==17){float bd=ns(vec2(vP.y*2.4+n1*.8,3.)),b2=ns(vec2(vP.y*7.+n2,8.));c=mix(vec3(.46,.345,.21),vec3(.64,.51,.345),bd*.7+b2*.3)*(.74+.3*n1+.14*n2)*mix(vec3(1.),tx2(q,2.,2.6),.6);bmp(q/2.6,2.,.035);gR=1.;}
 else if(m==20){vec2 b=vec2(q.x/.09,q.y/.13);c=vec3(.60,.515,.395)*(.90+.16*mix(h21(floor(b)),.5,1.-ff))*(.86+.18*st);gR=.62;float bn=sin(vP.y*.105-uTime*.22)*.5+.5;gE=uNight*(.10+.42*smoothstep(.35,.75,bn));gEc=mix(vec3(1.,.74,.42),vec3(.78,.88,1.),smoothstep(.2,.8,sin(vP.y*.02+uTime*.05)*.5+.5));gF=.25;}
 else if(m==21){c=vec3(.90+.14*n1+.05*n2);gR=.6;}
 else if(m==22){vec2 g=abs(fract(q/vec2(1.5,1.9))-.5);float bar=mix(.08,step(.473,max(g.x,g.y)),ff);c=mix(vec3(.018,.040,.068),vec3(.11,.105,.10),bar);gR=mix(.05,.5,bar);gM=.35*(1.-bar);gE=.42*(1.-bar)*(.35+.65*h21(floor(vP.xz/2.5)+floor(vP.y/3.6)));gEc=vec3(.72,1.,.82);gF=0.;}
 else if(m==23){c=vec3(.92)*(1.-.16*ff*(.5+.5*sin(q.x*20.)))*(.86+.2*n1);gR=.48;gM=.2;}
 else if(m==24){c=vec3(1.)*mix(.86,.55+.5*step(.10,fract(q.x/.5)),ff);gR=.5;}
 else if(m==21){float bd=ns(vec2(vP.y*1.6+n1*.9,3.)),b2=ns(vec2(vP.y*5.+n2,8.));c=mix(vec3(.43,.325,.225),vec3(.575,.455,.325),bd*.45+n2*.3+b2*.25)*(.80+.24*n1+.12*st)*mix(vec3(1.),tx2(q,2.,2.2),.45);bmp(q/2.2,2.,.03);gR=1.;}
 else if(m==20){float rw=floor(q.y/.58),bh=.58,bw=.95+.7*h21(vec2(rw,3.));vec2 b=vec2(q.x/bw+h21(vec2(rw,8.))*7.,q.y/bh);if(fl){b=q/vec2(1.3,.9);bw=1.3;bh=.9;}vec2 bf=fract(b),e=min(bf,1.-bf)*vec2(bw,bh);float id=h21(floor(b)+.5),j=1.-smoothstep(.0,.05+.05*n2+fw*.6,min(e.x,e.y));c=mix(vec3(.43,.335,.225),vec3(.64,.525,.375),mix(id,.5,1.-f2));c=mix(c,vec3(.56,.40,.23),step(.84,fract(id*7.3))*.45*f2);c*=(.72+.30*n1+.16*n2+.12*st)*mix(vec3(1.),tx2(q+id*5.*ff,2.,2.3),.55);bmp(q/2.+id*5.,2.,.03);c*=1.-.55*j*max(ff,.35*f2);if(!fl)c*=.80+.28*smoothstep(0.,.5,bf.y);gR=1.;}
 else if(m==29||m==30){ // the Opera House: 29 smooth dome, 30 large stone panels; tint = lamp glow at night, brightness, sandstone warmth above 110
  float gl=vC.r*2.32,br=vC.g*2.32,j=0.,id=.5;if(m==30){vec2 b=vec2(q.x/2.7+.5*mod(floor(q.y/1.35),2.),q.y/1.35);if(fl)b=q/1.35;vec2 e=min(fract(b),1.-fract(b))*vec2(fl?1.35:2.7,1.35);id=h21(floor(b)+.5);j=1.-smoothstep(.0,.020+fw*.8,min(e.x,e.y));}
  c=vec3(.735,.640,.500)*mix(vec3(1.),vec3(1.,.80,.575),clamp(vC.b*2.32-1.03,0.,1.))*br*mix(vec3(1.),tx2(q,0.,3.8),.35)*(.86+.16*n1+.05*n2)*(.965+.07*mix(id,.5,1.-f2))*(1.-.34*j*max(ff,.4*f2));c*=1.-.13*smoothstep(.55,.9,st)*(1.-an.y);gR=.88;gE=gl*.95;gEc=c*vec3(1.75,.70,.10);gF=.42;}
 else if(m==31){vec2 g=vec2(q.x+q.y,q.x-q.y)/.36,a=abs(fract(g)-.5),b2=abs(fract(g+.5)-.5);float o=max(step(max(a.x,a.y),.27),step(length(b2),.13));o=mix(.36,o,ff);c=mix(vec3(.60,.50,.36)*(.85+.2*n1),vec3(.035,.030,.026),o);gR=.9;gE=.25*o;gEc=vec3(1.,.62,.28);gF=.7;} else if(m>24){ // the Great Sphinx: 25 face, 26 pleated headcloth, 27 bedded rock, 28 repair masonry
  vec3 p=vL;float fp=length(fwidth(p)),f3=1.-smoothstep(.015,.10,fp),f4=1.-smoothstep(.06,.40,fp),a=sn3(p*vec3(1.6,2.6,1.6)),b=sn3(p*5.3+4.),g=sn3(p*17.),h=.024*b*f4+.007*g*f3,wd=ns(vec2(dot(p.xz,vec2(1.,.7))*3.1,p.y*.35));
  c=vec3(.60,.505,.385)*(.80+.17*a+.13*mix(b,.5,1.-f4)+.12*mix(g,.5,1.-f3));gR=.96;
  if(m==25||m==26){float pt=smoothstep(.60,.84,sn3(p*vec3(9.,11.,9.)+7.))*smoothstep(.35,.6,a);h-=.013*pt*f3;c*=1.-.22*pt*f4;c*=mix(vec3(.80,.74,.68),vec3(1.09,1.08,1.06),smoothstep(.15,.75,wd));}
  if(m==26){float x=p.x,y=p.y,k,ph;if(y>18.56&&x>10.95){ph=atan(p.z,x-9.4)*16.;k=.75*smoothstep(18.56,18.8,y);}
   else if(wn.x>.55){ph=(y+.05*sin(p.z*1.3)+.03*abs(p.z))/.205;k=.80*smoothstep(18.9,18.3,y)*smoothstep(.15,.55,a);}
   else{ph=(y+.23*(10.5-x))/.185;float yb=y+.05*sin(x*1.4)+.10*(b-.5);k=max(max(smoothstep(15.5,15.62,yb)*smoothstep(16.62,16.5,yb),smoothstep(16.98,17.08,yb)*smoothstep(17.60,17.48,yb)),smoothstep(18.66,18.74,yb)*smoothstep(19.12,19.02,yb));h+=.05*(1.-k)*b*f4;c*=mix(.86,1.06,k);k=.03+.80*k*smoothstep(.12,.42,a);}
   float w=fwidth(ph),d=abs(fract(ph)-.5),gr=(1.-smoothstep(.02,.10+w,d))*k*(1.-smoothstep(.25,.7,w));h-=.022*gr;c*=1.-.34*gr-.05*k*smoothstep(.25,.7,w);}
  else if(m==27){float t=p.y+p.x*.022+.30*a,l1=ns(vec2(t*3.3,5.)),l2=ns(vec2(t*11.,9.)+a*2.);c*=.84+.18*l1+.13*mix(l2,.5,1.-f4);h+=.016*l2*f4;float pt=smoothstep(.52,.86,sn3(p*vec3(3.4,5.2,3.4)));h-=.045*pt*f4;c*=1.-.17*pt*f4;}
  else if(m==28){float ch=.34,rw=floor(p.y/ch),u=an.y>.75?p.z:an.x>an.z?p.z:p.x,v=an.y>.75?p.x+.2:p.y;if(an.y>.75){ch=.62;rw=floor(v/ch);}float bw=.62+.62*h21(vec2(rw,3.));vec2 k=vec2(u/bw+h21(vec2(rw,8.))*7.,v/ch),e=min(fract(k),1.-fract(k))*vec2(bw,ch);float id=h21(floor(k)+.5),j=(1.-smoothstep(.006,.030+fp,min(e.x,e.y)))*(1.-smoothstep(.08,.35,fp));c*=mix(1.,.80+.36*id,f4);c=mix(c,c*vec3(1.05,.88,.66),step(.80,fract(id*7.3))*.7*f4);c*=.86+.22*sn3(p*.45+3.);h-=.022*j;h+=.012*id*f4;c*=1.-.42*j;}
  gD+=clamp(vec2(dFdx(h),dFdy(h)),-.06,.06);}
 else{c=mix(vec3(.07,.11,.03),vec3(.17,.21,.07),n1)*(.7+.6*ns(q*19.));gR=1.;gF=.3;}
 if(m!=14&&m!=29&&m!=30)c*=vC.rgb*2.32;
 if(m<=2||m==9||m==10||m==17||m==18||m==20){float d=smoothstep(2.6,0.,vY)*(.35+.65*n2);c=mix(c,vec3(.34,.27,.18)*.9,d*.38);c*=1.-.16*smoothstep(.55,.9,st)*(1.-an.y);if(fl&&fnw.y>0.)c=mix(c,vec3(.44,.36,.25),.38*n3+.12);}
 if(vP.x<-9700.&&vP.x>-13000.&&abs(vP.z-8200.)<1300.)gF*=mix(1.,.05,smoothstep(42.,74.,length(vP.xz-vec2(-9962.,8175.))));
 float ao=vC.a;c*=mix(.42,1.,ao);diffuseColor.rgb=c;gS=min(gS,ao);`,
FE=`{float up=clamp(1.-abs(wn.y)*.8,0.,1.);totalEmissiveRadiance+=gEc*gE*(m==14?1.:uNight*.8);if(m==5||m==6||m==7||m==16)gF*=.22;float pool=cv?1.:.55+.45*smoothstep(.1,.9,.5+.5*sin(q.x*1.05));totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.70,.40)*uNight*gF*(uq?.07:1.)*vC.a*(.045+up*(.72*pool*exp(-max(vY,0.)/17.)+(m==8?.34:.12)));}`;
const mat=shade(new T.MeshStandardMaterial({roughness:.9}),VH,'vC=aC;vM=aM.x;vY=position.y;vL=position;vW=normalize(mat3(modelMatrix)*normal);'+w.wp,FH,FB.replaceAll('m==','m=='),FE);
const far=await get('lm_far.json'),LM=[];
for(const q of far){if(q.id==='tahrir'&&w.tahrir)continue;if(q.id==='tower')continue;if(q.id==='gem')continue;if(q.id==='blocks'||q.id==='sphinx')continue;const g=await decode(q.far),f=new T.Mesh(g,mat);f.position.set(...q.far.o);f.castShadow=f.receiveShadow=true;f.renderOrder=21;f.userData.name=q.name;S.add(f);mons.push(f);LM.push({q,f,n:null,st:0,r:q.r});await rest()}
const mesh=(g,o,name)=>{const m=new T.Mesh(g,mat);m.position.set(...o);m.castShadow=m.receiveShadow=true;m.renderOrder=21;m.userData.name=name;S.add(m);mons.push(m);return m};
const load=async l=>{l.st=1;try{const q=await get(`${l.q.id.startsWith('gz_')?'':'lm_'}${l.q.id}${phone&&l.q.p?'_p':''}.json`),g=await decode(q);l.n=mesh(g,q.o,l.q.name);l.n.userData.info=l.q.info;l.n.visible=false;l.st=2;w.dirty()}catch(e){console.error(e);l.st=0;l.no=performance.now()+8000}};
let busy=0;const NR=phone?260:620,frame=()=>{const p=cam.position;let best=null;for(const l of LM){const d=Math.hypot(p.x-l.f.position.x,p.z-l.f.position.z,Math.max(0,p.y-60)*.8)-l.r;l.d=d;if(l.st===0&&d<NR*1.5&&!(performance.now()<l.no)&&(!best||d<best.d))best=l;if(l.st===2&&d>NR*(phone?3:6)){S.remove(l.n);l.n.geometry.dispose();mons.splice(mons.indexOf(l.n),1);l.n=null;l.st=0}const nr=!!l.n&&d<NR;if(l.n)l.n.visible=nr;l.f.visible=!nr}
 if(best&&!busy){busy=1;load(best).finally(()=>busy=0)}};
return{frame,mat,decode,mesh,LM,ready:()=>!busy&&LM.every(l=>l.st===2||l.d>NR)}}
