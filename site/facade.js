// How Cairo's ordinary buildings look. The wall shader and the real 3D parts near the viewer share these rules,
// so a balcony painted on a distant wall is the same balcony you ride under.
// types: 0 old plaster house, 1 glass office, 2 unfinished red brick, 3 stone, 4 ruin, 5 Belle Epoque, 6 1960s concrete
export const hi=(a,b,c)=>{let h=Math.imul(a+7,73856093)^Math.imul(b+3,19349663)^Math.imul(c+1,83492791);h^=h>>>13;h=Math.imul(h,1540483477);h^=h>>>15;return(h&1023)/1024};
// width of a bay, height of the ground floor, height of a floor
export const fpar=(ty,A)=>ty===5?[2.9+.2*(A&3),4.9,3.9]:ty===6?[3.2+.25*(A>>2&3),3.9,3.05]:ty===2?[2.9+.25*(A>>2&3),3.6,2.95]:ty===0?[2.6+.2*(A&3),3.5,3.1]:ty===1?[2.1,3.3,3.2]:ty===3?[4.2,5.2,5.2]:[2.9,3.2,3.2];
export const floors=(ty,A,H)=>{const[bay,g,f0]=fpar(ty,A),n=Math.floor(Math.max(0,(H-g)/f0)+.5);return{bay,n,fl:n?(H-g)/n:f0,G:n?g:Math.max(H,.1)}};
export const balcony=(ty,A,B,m,hs,k,f,n)=>{if(f<1||f>n||m<2||k<0||k>=m)return false;
 if(ty===5){const v=B&3,c=m-1>>1,mid=k===c||m%2===0&&k===c+1;return v===0?mid&&f<n:v===1?k%2===hs%2&&f%2===1:v===2?f===n&&n>2||mid&&f===1:(k===0||k===m-1&&m>2)&&f<n}
 if(ty===6){const v=A&3;return v===0?k%3!==hs%3:v===1?k%2===hs%2:v===2?k%3===1:k*2<m}
 if(ty===2)return k%2===hs%2&&hi(k,0,hs)>.22&&!(B%3===0&&f===n);
 if(ty===0)return k%3===hs%3&&hi(k,f,hs)>.3;return false};
// window opening in metres inside its bay: centre, width, sill, head
export const opening=(ty,A,B,bay,fl,bl)=>{const c=bay/2;if(ty===5)return[c,1.15+.1*(A>>2&3),bl?.12:.78,Math.min(fl-.72,3.15)];
 if(ty===6)return bl?[c,1.9,.1,2.3]:(A&3)===0?[c,bay-.36,1,2.35]:[c,(A&3)===1?1.75:1.5,.95,2.3];
 if(ty===2)return[c,bl?1.05:1.05+.12*(B>>4&3),bl?.1:.95,2.2];return[c,bl?1:.95+.1*(B>>4&3),bl?.1:.9,2.35]};
export const hasAC=(ty,hs,k,f)=>hi(k,f+40,hs)<(ty===5?(f===1?.5:.15):ty===6?.60:ty===2?.06:.17);
export const closedIn=(ty,A,B,hs,k,f)=>hi(k,f+20,hs)<(ty===6?.10+.55*hi(A,B,3):.12);
export const shutter=(ty,hs,k,f)=>{const h=hi(k,f+11,hs);return ty===5?(h<.55?1:h<.78?2:h<.88?3:0):ty===6?0:h<.40?1:h<.64?2:0};
export const isShop=(ty,m,hs,k)=>(m<2||k!==hs%m)&&hi(k,90,hs)<(ty===5?.93:ty===6?.66:.52);
export const signOf=(ty,hs,k)=>hi(k,91,hs)<.88?(ty===5?Math.floor(hi(k,92,hs)*24):24+Math.floor(hi(k,92,hs)*40)):-1;
// where each type stands: neighborhoods are read from the city's history, not from a survey of each house
const inP=(p,x,y)=>{let c=false;for(let i=0,j=p.length-1;i<p.length;j=i++)if((p[i][1]>y)!==(p[j][1]>y)&&x<(p[j][0]-p[i][0])*(y-p[i][1])/(p[j][1]-p[i][1])+p[i][0])c=!c;return c};
const DT=[[-640,640],[150,930],[170,1110],[370,1180],[560,900],[575,-260],[400,-440],[-270,-470],[-640,-270]],AB=[[-470,-430],[610,-430],[620,-1000],[480,-1660],[-600,-1660],[-600,-900]],FG=[[560,1700],[1500,1700],[1500,1000],[900,560],[560,880]];
export const typeOf=(x,y,h,area,st,named,b)=>{if(st===9||st===3||st===4)return st;if(x>1938&&x<2094&&y>-206&&y<-88)return 0;const r=hi(b&1023,b>>10,5);if(st===1&&(h>34||named&&h>22))return 1;
 if(inP(DT,x,y))return area<60?(r<.5?5:0):h>38?6:r<.80?5:r<.97?6:st===1?1:6;
 if(Math.hypot(x+867,y+1333)<350)return r<.56?5:6;
 if(x>-2500&&x<-1180&&y>-1200&&y<1720&&!(x<-1900&&y<333))return h<34&&r<(y>800?.36:.30)?5:6;
 if(inP(AB,x,y))return area>130&&h>9&&r<.30?5:h>10&&r<.68?6:r<.80?0:2;
 if(inP(FG,x,y))return area>120&&h>9&&r<.32?5:h>10&&r<.62?6:r<.8?2:0;
 if(x<-1800)return st===2?2:h>10||area>260?6:r<.45?6:r<.75?2:0;
 return st===2?2:h>11&&area>150&&r<.7?6:r<.62?0:2};
export const GL_FAC=`float gE=0.;
float hi(int a,int b,int c){highp uint h=uint(a+7)*73856093u^uint(b+3)*19349663u^uint(c+1)*83492791u;h^=h>>13;h*=1540483477u;h^=h>>15;return float(h&1023u)/1024.;}
bool balcony(int ty,int A,int B,int m,int hs,int k,int f,int n){if(f<1||f>n||m<2||k<0||k>=m)return false;
 if(ty==5){int v=B&3,c=(m-1)>>1;bool mid=k==c||m%2==0&&k==c+1;return v==0?mid&&f<n:v==1?k%2==hs%2&&f%2==1:v==2?f==n&&n>2||mid&&f==1:(k==0||k==m-1&&m>2)&&f<n;}
 if(ty==6){int v=A&3;return v==0?k%3!=hs%3:v==1?k%2==hs%2:v==2?k%3==1:k*2<m;}
 if(ty==2)return k%2==hs%2&&hi(k,0,hs)>.22&&!(B%3==0&&f==n);
 if(ty==0)return k%3==hs%3&&hi(k,f,hs)>.3;return false;}
float bnd(float a,float b,float x,float w){return smoothstep(a-w,a+w,x)*(1.-smoothstep(b-w,b+w,x));}
vec3 shutC(float r,int A){int c=A>>4&3;vec3 k=c==0?vec3(.030,.098,.062):c==1?vec3(.095,.046,.022):c==2?vec3(.145,.12,.092):vec3(.25,.215,.165);return k*(.7+.6*r);}
`;
// vertex side: width of a bay, for the far-away boxes
export const GL_BAY=`float bayW(int ty,int A){return ty==5?2.9+.2*float(A&3):ty==6?3.2+.25*float(A>>2&3):ty==2?2.9+.25*float(A>>2&3):ty==0?2.6+.2*float(A&3):ty==1?2.1:ty==3?4.2:2.9;}
`;
export const WALL=[GL_FAC+GL_BAY+`varying vec4 vC,vD;varying float vU,vH;float gW,gL;
`,`
 gW=0.;gL=0.;gE=0.;float RN=floor(vC.z*255.+.5),rn=RN/255.,st=floor(vC.w*7.0833+.5),r2=fract(rn*17.31+.11),r3=fract(rn*41.7+.37);vec3 col;
 if(vC.x<.25){vec2 m=vec2(vU,vP.y);float fw=max(fwidth(m.x),fwidth(m.y)),far=smoothstep(.10,.55,fw);
  int ty=int(st),A=int(RN),B=int(vD.w*255.+.5),nm=int(vD.x*255.+.5),kd=int(vD.y*255.+.5),hs=int(vD.z*255.+.5);
  vec3 Nw=inverseTransformDirection(normalize(vNormal),viewMatrix);Nw=normalize(vec3(Nw.x,0.,Nw.z)+1e-5);vec3 Tw=vec3(Nw.z,0.,-Nw.x),Vw=inverseTransformDirection(normalize(vViewPosition),viewMatrix);float vn=max(dot(Vw,Nw),.10);vec2 par=-vec2(dot(Vw,Tw),Vw.y)/vn*(1.-far);float su=dot(uSun,Nw);vec2 sn=vec2(dot(uSun,Tw),uSun.y)/max(su,.06);
  // floors are spaced to fit each building's own height
  float bay=bayW(ty,A),g0=ty==5?4.9:ty==6?3.9:ty==2?3.6:ty==0?3.5:ty==1?3.3:ty==3?5.2:3.2,f0=ty==5?3.9:ty==6?3.05:ty==2?2.95:ty==0?3.1:ty==3?5.2:3.2,nf=floor(max(0.,(vH-g0)/f0)+.5),fl=nf>0.?(vH-g0)/nf:f0,G=nf>0.?g0:max(vH,.1);
  bool gr=m.y<G;float fi=gr?0.:1.+floor((m.y-G)/fl);vec2 cs=vec2(bay,gr?G:fl),id=vec2(floor(m.x/bay),fi),p=vec2(m.x-id.x*bay,gr?m.y:m.y-G-(fi-1.)*fl);int kx=int(id.x),fx=int(fi),nx=int(nf);
  float r=h21(id+floor(rn*97.)+float(hs)),r4=h21(id.yx+floor(rn*53.)+7.+float(hs)*3.);
  float mac=ns(m*vec2(.35,.22)+rn*90.),med=ns(m*1.7+rn*40.);vec3 pl=tx2(m+rn*31.,0.,3.1),cc=tx2(m+rn*23.,2.,4.2),rc;
  float wall=step(m.y,vH),aw=max(fw,.004),aa=max(fwidth(m.x)/bay,fwidth(m.y)/fl),fade=1.-smoothstep(.28,.85,aa),cx=bay*.5,D=.23,ar=0.,sil=0.;vec2 lo=vec2(cx-.5,.9),hj=vec2(cx+.5,2.35);int md=0;float rl=0.;
  bool front=kd==0&&nm>0,bl=front&&balcony(ty,A,B,nm,hs,kx,fx,nx),bu=front&&balcony(ty,A,B,nm,hs,kx,fx+1,nx);float has=step(0.,m.x)*wall*(gr?0.:1.),px=min(p.x,bay-p.x),grime=1.;float ss=hi(kx,fx+11,hs);
  if(ty==5){ // ---- Belle Epoque: rendered masonry, tall shuttered French windows, cornices
   float k=floor(r2*6.);vec3 pt=k<1.?vec3(.345,.30,.255):k<2.?vec3(.425,.375,.30):k<3.?vec3(.47,.335,.185):k<4.?vec3(.48,.39,.255):k<5.?vec3(.52,.475,.39):vec3(.285,.25,.21);pt*=.92+.16*r3;grime=(B&12)==0?.35:1.15;
   rc=pt*mix(vec3(1.),pl,.7);if(far<.65)bmp(m/3.1+rn*31.,0.,.0045);float w5=1.15+.1*float(A>>2&3);int v=A&3;
   if(gr||fi==1.&&(B&16)!=0){float rw=floor(m.y/.46);vec2 z=vec2(fract(m.x/1.1+.5*mod(rw,2.))*1.1,fract(m.y/.46)*.46);float j=min(min(z.y,.46-z.y),min(z.x,1.1-z.x));rc*=1.-.40*(1.-smoothstep(.010,.034+fw,j))*(1.-.7*far);}
   lo=vec2(cx-w5*.5,bl?.12:.78);hj=vec2(cx+w5*.5,min(fl-.72,3.15));D=.28;if(!gr&&(v==2&&fx==nx||v==0&&fx==1))ar=w5*.5;
   if(front&&!gr&&wall>.5){vec2 dd=max(lo-p,p-hj);float e=max(dd.x,dd.y);if(ar>0.&&p.y>hj.y-ar)e=length(p-vec2(cx,hj.y-ar))-ar;
    rc*=1.+.20*(1.-smoothstep(.15,.15+aw,e))*fade;rc*=1.-.34*bnd(.16,.21,e,aw)*fade;
    float ax=abs(p.x-cx),hx=1.-smoothstep(w5*.5+.26,w5*.5+.26+aw,ax),hy=hj.y+.24;
    if(ar==0.){rc*=1.+.26*hx*bnd(hy,hy+.15,p.y,aw)*fade;rc*=1.-.42*hx*smoothstep(hy-.24,hy,p.y)*step(p.y,hy)*fade;
     if((fx==1||fx==2&&v==3)&&(B&3)!=2){float t=(p.y-hy-.15)+ax*.46-(w5*.23+.12);float q=step(hy+.15,p.y);rc*=1.+q*fade*(.26*bnd(-.12,0.,t,aw)-.16*(1.-smoothstep(-.14,-.12,t)));}
     else if((A&32)!=0){float o=length((p-vec2(cx,hy+.40))*vec2(.62,1.));rc*=1.+fade*(.22*bnd(.10,.17,o,aw)-.18*(1.-smoothstep(.08,.10,o)));}}
    else{rc*=1.+.24*step(abs(p.x-cx),.13)*bnd(hj.y-.02,hj.y+.34,p.y,aw)*fade;}
    if(!bl){float ay=bnd(.16,.60,p.y,aw)*bnd(lo.x,hj.x,p.x,aw),iy=bnd(.23,.53,p.y,aw)*bnd(lo.x+.07,hj.x-.07,p.x,aw);rc*=1.+fade*(.16*ay-.24*iy);sil=1.;}}
   if((A&64)!=0&&!gr){rc*=1.+.15*(1.-smoothstep(.24,.24+aw,px))-.30*bnd(.245,.285,px,aw)*fade;rc*=1.+.12*step(px,.32)*bnd(fl-.42,fl-.12,p.y,aw)*fade;}
   if((A&128)!=0&&nm>0){float qx=kx==0?p.x:kx==nm-1?bay-p.x:9.,rw=floor(m.y/.44),wq=mod(rw,2.)<.5?.64:.40,z=fract(m.y/.44)*.44;rc*=1.+.15*step(qx,wq)-.32*step(qx,wq)*(1.-smoothstep(.012,.03+fw,min(z,wq-qx)))*(1.-far);}
   for(int i=0;i<2;i++){float yb=m.y-(i==0?G:G+(nf-1.)*fl),h=i==0?.34:.24;if(nf<1.)break;rc*=1.+.24*bnd(0.,h,yb,aw)-.40*bnd(-.26,0.,yb,aw)*smoothstep(-.26,0.,yb);}
   float yt=vH-m.y;if(wall>.5){rc*=1.+.26*(1.-smoothstep(.28,.28+aw,yt));rc*=mix(1.,mix(.58,1.12,smoothstep(.40,.48,abs(fract(m.x/.36)-.5)*2.)),bnd(.28,.60,yt,aw)*(1.-.7*far));rc*=1.-.42*(1.-smoothstep(.60,1.35,yt))*step(.60,yt);}
   if(ss<.55)md=1;
   if(front&&!gr&&ss>=.55&&ss<.88&&wall>.5){float fx2=ss<.78?1.:step(p.x,cx),hw=w5*.5;float fm=max(bnd(lo.x-hw-.02,lo.x-.03,p.x,aw),bnd(hj.x+.03,hj.x+hw+.02,p.x,aw))*fx2*bnd(max(lo.y,.14),hj.y-ar,p.y,aw)*fade;if(fm>0.){vec3 s=shutC(r4,A);float z=fract(p.y/.062),ff=1.-smoothstep(.012,.05,fw);s*=mix(.82,.5+.72*z,ff);rc=mix(rc,s*(.75+.5*med),fm);gR=mix(-1.,.7,step(.5,fm));}}
  }else if(ty==6){ // ---- 1960s blocks: slab lines, ribbon windows, sun-breakers, mosaic panels
   int v=A&3;float k=floor(r2*6.);vec3 pt=k<1.?vec3(.375,.31,.235):k<2.?vec3(.33,.28,.225):k<3.?vec3(.415,.35,.265):k<4.?vec3(.36,.29,.205):k<5.?vec3(.52,.49,.43):vec3(.395,.315,.22);pt*=.88+.24*r3;vec3 ac=(B&3)==0?vec3(.19,.30,.33):(B&3)==1?vec3(.23,.30,.22):(B&3)==2?vec3(.40,.215,.135):vec3(.44,.37,.24);
   vec3 con=vec3(.425,.40,.36)*cc;rc=pt*mix(pl,cc,.45);if(far<.65)bmp(m/3.1+rn*31.,0.,.010);float w6=v==0?bay-.36:v==1?1.75:1.5;D=.16;lo=vec2(cx-w6*.5,v==0?1.:.95);hj=vec2(cx+w6*.5,v==0?2.35:2.3);
   if(bl){lo=vec2(cx-.95,.1);hj=vec2(cx+.95,2.3);}
   if(front&&!gr&&wall>.5){
    if(v==0){rc*=p.y<.98?1.13:.80;rc*=1.-.30*bnd(.94,1.,p.y,aw)*fade;}
    else if(v==1){float fr=max(1.-smoothstep(.17,.17+aw,px),1.-smoothstep(.30,.30+aw,p.y));rc=mix(rc*mix(vec3(1.),ac*2.6,.35),con*1.12,fr);rc*=1.-.32*(bnd(.17,.25,px,aw)+bnd(fl-.16,fl,p.y,aw))*fade*(1.-fr);}
    else if(v==2){rc=mix(rc,con*1.05,1.-smoothstep(.26,.26+aw,p.y));if(nm>2&&kx==hs%nm&&!bl){vec2 z=abs(fract(vec2(m.x,m.y)/.34)-.5)*2.;float ho=(1.-smoothstep(.55,.62+fw*3.,max(z.x,z.y)))*bnd(.35,bay-.35,p.x,aw);rc=con*mix(1.05,.22,ho*(1.-.45*far));has=0.;}}
    else{float mz=bnd(.28,bay-.28,p.x,aw)*bnd(.18,.92,p.y,aw);vec2 mi=floor(m/.055);vec3 mo=ac*(.62+.76*h21(mi))*mix(1.,.55,step(.86,max(fract(m.x/.055),fract(m.y/.055))));mo=mix(mo,ac,smoothstep(.015,.06,fw));rc=mix(rc,mo*1.15,mz);gR=mz>.5?.35:-1.;}
    if(v==2&&!bl&&has>0.){float z=fract(m.x/.42);rc*=1.;if((B&32)!=0){float fn=bnd(lo.x-.1,hj.x+.1,p.x,aw)*step(.5,1.)*bnd(2.34,fl-.02,p.y,aw);rc*=1.-.35*fn*step(.5,z)*fade;}}}
   md=2;rl=ss<.22?1.:ss<.5?.25+ss*.9:ss<.62?.12:0.;
  }else if(ty==2){ // ---- unfinished red brick in a bare concrete frame, floors finished one at a time
   vec2 q=m/1.07+rn*9.;vec3 br=sf(q,1.).rgb*(.76+.5*mac)*mix(vec3(.86,.90,.90),vec3(1.0,.82,.70),h21(vec2(fi*.37,rn*9.)));float pf=hi(0,fx,B),fr=max(1.-smoothstep(.15,.16+fw,px),1.-smoothstep(.32,.33+fw,p.y));if(vH-m.y<.0)fr=0.;
   float mo=smoothstep(.52,.72,ns(m*vec2(.8,2.1)+rn*33.));br=mix(br,vec3(.36,.335,.295)*(.7+.5*med),mo*.55);vec3 con=vec3(.315,.275,.225)*cc*(.80+.32*med);rc=mix(br,con,fr);if(far<.65)bmp(q,1.,.02*(1.-fr));
   if(front&&wall>.5){bool cem=pf<.22||gr&&hi(1,0,B)<.55;vec3 pn=vec3(.40,.37,.325);if(!gr&&pf>=.22&&pf<.42||gr&&hi(2,0,B)<.3){float z=hi(3,fx,B);pn=z<.2?vec3(.30,.40,.33):z<.4?vec3(.47,.155,.045):z<.6?vec3(.29,.36,.42):z<.8?vec3(.47,.36,.18):vec3(.45,.40,.32);cem=true;}
    if(cem){float ed=smoothstep(.05,.12,ns(m*2.6+rn*17.)*.35+min(p.y,cs.y-p.y)*.9);rc=mix(rc,pn*pl*(.82+.3*med),ed);}
    rc*=1.-.30*bnd(.32,.40,p.y,aw)*(1.-(cem?1.:0.))*fade;if(!cem){vec2 z=vec2(abs(fract(m.x/.95)-.5)*.95,abs(p.y-cs.y+.30));rc*=1.-.8*(1.-smoothstep(.035,.045+aw,max(z.x,z.y)))*(1.-smoothstep(.02,.08,fw));}}
   float w2=1.05+.12*float(B>>4&3);if(bl)w2=1.05;lo=vec2(cx-w2*.5,bl?.1:.95);hj=vec2(cx+w2*.5,2.2);D=.17;
   if(front&&!gr&&has>0.){rc=mix(rc,con*1.1,bnd(lo.x-.18,hj.x+.18,p.x,aw)*bnd(2.2,2.38,p.y,aw)*fade);sil=.6;}
   md=ss<.40?1:0;float ho=hi(kx,fx+60,hs);if(ho<.07&&!bl)md=3;else if(ho<.13)md=4;
   if(B%3==0&&fx==nx&&nx>1){md=4;lo=vec2(.17,p.x<0.?0.:.33+1.2*step(.5,hi(kx,61,hs))*step(.4,hi(kx,62,hs)));hj=vec2(bay-.17,fl-.02);D=.24;sil=0.;}
   if(front&&!gr&&ss>=.40&&ss<.64&&md==0&&wall>.5){float hw=w2*.5;float fm=max(bnd(lo.x-hw,lo.x-.02,p.x,aw),bnd(hj.x+.02,hj.x+hw,p.x,aw))*bnd(max(lo.y,.14),hj.y,p.y,aw)*fade;rc=mix(rc,shutC(r4,A)*mix(.82,.5+.72*fract(p.y/.062),1.-smoothstep(.012,.05,fw)),fm);}
  }else if(ty==0){ // ---- old plaster houses
   float k=floor(r2*7.);vec3 pt=k<1.?vec3(.44,.335,.215):k<2.?vec3(.36,.305,.235):k<3.?vec3(.455,.315,.17):k<4.?vec3(.41,.285,.205):k<5.?vec3(.50,.42,.305):k<6.?vec3(.315,.28,.235):vec3(.465,.365,.235);pt*=.86+.28*r3;rc=pt*pl;if(far<.65)bmp(m/3.1+rn*31.,0.,.012);
   float ps=smoothstep(.655,.70,ns(m*.31+rn*50.)*.72+med*.28)*step(.35,rn);if(ps>0.){vec2 q=m/1.07+rn*9.;rc=mix(rc,(B&1)==0?vec3(.30,.27,.23)*cc:sf(q,1.).rgb*.85,ps*.9);}
   float w0=bl?1.:.95+.1*float(B>>4&3);lo=vec2(cx-w0*.5,bl?.1:.9);hj=vec2(cx+w0*.5,2.35);if((A&96)==0&&!gr)ar=w0*.5;if(front&&!gr&&wall>.5){vec2 dd=max(lo-p,p-hj);float e=max(dd.x,dd.y);if(ar>0.&&p.y>hj.y-ar)e=length(p-vec2(cx,hj.y-ar))-ar;rc*=1.+.13*(1.-smoothstep(.09,.095+aw,e))*fade*step(.4,r3);sil=.7;}
   rc*=1.+.10*bnd(vH-.22,vH,m.y,aw)-.25*bnd(vH-.42,vH-.22,m.y,aw);md=ss<.40?1:0;
   if(front&&!gr&&ss>=.40&&ss<.64&&wall>.5){float hw=w0*.5;float fm=max(bnd(lo.x-hw,lo.x-.02,p.x,aw),bnd(hj.x+.02,hj.x+hw,p.x,aw))*bnd(max(lo.y,.14),hj.y-ar,p.y,aw)*fade;rc=mix(rc,shutC(r4,A)*mix(.82,.5+.72*fract(p.y/.062),1.-smoothstep(.012,.05,fw)),fm);}
  }else if(ty==1){vec3 pt=mix(vec3(.43,.41,.38),vec3(.56,.52,.46),r3);rc=pt*pl;if(far<.65)bmp(m/3.1+rn*31.,0.,.012);lo=vec2(.10,.86);hj=vec2(2.0,2.9);D=.10;if(gr)has=step(0.,m.x)*wall;rc*=1.-(1.-smoothstep(.10,.12+fw,p.y))*.16*fade*wall;}
  else if(ty==3){vec2 q=m/2.3+rn*5.;rc=mix(vec3(.52,.425,.30),vec3(.47,.385,.29),r3)*tx(q,3.);if(far<.65)bmp(q,3.,.03);float aq=step(.5,fract(m.y/1.314));rc*=mix(vec3(1.),vec3(.78,.55,.45),aq*step(.5,rn)*.85);has=step(0.,m.x)*wall*step(.45,r)*(kd==2?0.:1.);lo=vec2(1.6,1.35);hj=vec2(2.6,3.95);ar=.5;D=.3;if(vH<4.6)has=0.;}
  else{vec2 q=m/2.9+rn*5.;rc=vec3(.50,.40,.27)*tx(q,3.)*(.8+.3*mac);if(far<.65)bmp(q,3.,.05);has=0.;}
  bool ours=ty==0||ty==2||ty>4;
  // party walls stay blank; light shafts get small bathroom windows and drainpipes
  if(ours&&kd==2){if(hi(kx,fx,hs)>.05)has=0.;else{lo=vec2(cx-.3,1.4);hj=vec2(cx+.3,2.1);md=0;}if(ty>4)rc=mix(rc,vec3(.355,.33,.29)*cc,.35+.35*smoothstep(.4,.6,ns(m*.24+rn*70.)));}
  if(ours&&kd==1&&!gr){if(hi(kx,3,hs)<.4){lo=vec2(cx-.32,1.35);hj=vec2(cx+.32,2.1);md=0;ar=0.;}else if(md!=4&&md!=3){lo.x=max(lo.x,cx-.6);hj.x=min(hj.x,cx+.6);lo.y=.95;}}
  if(ours&&kd>0&&m.x>0.&&wall>.5&&hi(kx,70,hs)<.34){float pd=abs(p.x-.35),bp=abs(p.y-.5);vec3 pc=vec3(.30,.285,.26)*(.8+.4*med);float a=1.-smoothstep(.055,.06+aw,pd);rc=mix(rc,pc*(1.25-pd*9.),a*fade);if(!gr&&p.x>.35&&p.x<cx)rc=mix(rc,pc*(1.2-bp*9.),(1.-smoothstep(.04,.045+aw,bp))*fade);rc*=1.-.25*bnd(.06,.16,p.x-.35,aw)*fade;}
  rc*=.80+.34*mac;
  // soot and water streaks run down from ledges, dust gathers low
  float sk=smoothstep(.52,.92,ns(vec2(m.x*1.9,m.y*.13)+rn*11.)*.7+ns(vec2(m.x*7.,m.y*.35)+rn*19.)*.3);if(ty!=3&&ty!=4)rc*=1.-.46*sk*(1.-.6*far)*grime*(m.y>vH?.35:mix(.28,1.,1.-smoothstep(.15,1.25,cs.y-p.y)));rc=mix(rc,vec3(.36,.31,.24)*(.7+.4*med),smoothstep(2.6,0.,m.y+med*1.3)*.5);
  if(sil>0.&&has>0.&&!bl){float ix=bnd(lo.x-.12,hj.x+.12,p.x,aw);rc*=1.+.20*ix*bnd(lo.y-.10,lo.y,p.y,aw)*fade*sil;rc*=1.-.36*ix*smoothstep(lo.y-.95,lo.y-.1,p.y)*step(p.y,lo.y-.1)*fade*(.35+.65*sk)*grime;}
  // cooling units drip: a dark stain under each one, and a box you can still see from far away
  float acl=ty==5?.15:ty==6?.60:ty==2?.06:.17;vec2 uD=vP.xz-uDet.xy;float pd=smoothstep(uDet.z*.62,uDet.z*.95,length(uD));
  if(ours&&front&&!gr&&wall>.5&&m.x>0.){if(fade>.02)for(int i=0;i<2;i++){int f2=fx+i;if(f2>nx||hi(kx,f2+40,hs)>=(ty==5&&f2==1?.5:acl)||balcony(ty,A,B,nm,hs,kx,f2,nx))continue;float wd=hj.x-lo.x;bool un=wd>1.9;float x0=un?cx+.4:cx+wd*.5+.56,y0=float(i)*fl+(un?.32:ty==5?1.1:1.05),dy=y0-p.y;
     if(dy>0.)rc*=1.-.42*exp(-dy*.8)*(1.-smoothstep(.05,.30,abs(p.x-x0+.1*sin(dy*3.+rn*9.))))*fade;if(i==0){float a=bnd(x0-.41,x0+.41,p.x,aw)*bnd(y0-.02,y0+.55,p.y,aw)*pd*fade;rc=mix(rc,vec3(.40,.39,.37)*mix(1.,.45,1.-smoothstep(.16,.2,length(p-vec2(x0-.13,y0+.27)))),a);}}
   if(ty!=5&&hi(kx,71,hs)<.8){float c=.18+.26*pow(abs(p.x/bay-.5)*2.,2.)*float(1+(hs&1));if(fx==1)rc=mix(rc,vec3(.05),(1.-smoothstep(.010,.014+fw*.7,abs(p.y-c)))*.8*(1.-smoothstep(.01,.05,fw)));}}
  col=rc;float grd=step(0.,m.x)*(gr?1.:0.)*wall;bool ent=ours&&front&&nm>1&&kx==hs%nm,shop=ours&&grd>.5&&front&&!ent&&hi(kx,90,hs)<(ty==5?.93:ty==6?.66:.52);
  float sh=min(G-.62,ty==5?3.55:2.72);
  if(ent&&grd>.5&&G>2.6){float w=ty==5?1.7:1.35,h=min(G-.5,ty==5?3.5:2.45),ra=ty==5?w*.5:0.;vec2 a=vec2(cx-w*.5,.04);vec2 hp=p+par*.3;float e=max(abs(p.x-cx)-w*.5,p.y-h);if(ra>0.&&p.y>h-ra)e=length(p-vec2(cx,h-ra))-ra;float ins=(1.-smoothstep(0.,aw,e))*fade;rc*=1.+.2*(1.-smoothstep(.18,.18+aw,e))*fade;col=rc;
   float gx=abs(hp.x-cx);vec3 dc=ty==5?vec3(.13,.075,.04):(B&1)==0?vec3(.075,.10,.12):vec3(.20,.13,.08);vec2 z=vec2(fract(gx/(w*.25)),fract(hp.y/.8));float pnl=bnd(.16,.84,z.x,.03)*bnd(.10,.90,z.y,.03);vec3 s=dc*(.8+.5*med)*mix(1.25,.85,pnl);float gls=step(1.5,hp.y)*pnl;float bars=step(.5,abs(fract(hp.x/.11+.08*sin(hp.y*14.))-.5)*2.);s=mix(s,mix(vec3(.018,.02,.022),dc*.5,bars*(1.-far)),gls);s*=1.-.7*(1.-smoothstep(.008,.02,gx));if(abs(hp.x-cx)>w*.5)s=rc*.45;col=mix(col,s,ins);if(ins>.5){gR=.5;gD*=.2;}gW=ins*gls*.6;gL=1.;}
  else if(shop&&far<1.){vec2 l0=vec2(ty==5?.30:.16,.06),h0=vec2(cs.x-l0.x,sh);float si=hi(kx,93,hs),ins=smoothstep(l0.x-aw,l0.x+aw,p.x)*(1.-smoothstep(h0.x-aw,h0.x+aw,p.x))*smoothstep(l0.y-aw,l0.y+aw,p.y)*(1.-smoothstep(h0.y-aw,h0.y+aw,p.y));vec3 sc;
   if(nf>0.&&si>(ty==5?.42:.60)){if(far<.45){float D=2.6;vec2 e=p+par*D;float tz=1.;vec2 dv=par*D;if(e.x<l0.x)tz=min(tz,(l0.x-p.x)/dv.x);if(e.x>h0.x)tz=min(tz,(h0.x-p.x)/dv.x);if(e.y<l0.y)tz=min(tz,(l0.y-p.y)/dv.y);if(e.y>h0.y)tz=min(tz,(h0.y-p.y)/dv.y);tz=clamp(tz,0.,1.);vec2 hp=p+dv*tz;float zz=tz*D;bool side=e.x<l0.x&&hp.x<l0.x+.02||e.x>h0.x&&hp.x>h0.x-.02,flr=hp.y<l0.y+.03,top=hp.y>h0.y-.03;vec2 sq=side?vec2(zz,hp.y):hp,sc2=vec2(.115,.31);vec2 ci=floor(sq/sc2),cf=fract(sq/sc2);float hu=h21(ci+si*91.);vec3 gd=.5+.5*cos(6.28*(hu+vec3(0.,.33,.67)));gd=mix(vec3(.46,.38,.28),gd,.34)*(.22+.78*h21(ci+3.))*(.75+.5*h21(floor(sq*vec2(40.,26.))));float it=step(.06,cf.x)*step(cf.x,.95)*step(.08,cf.y)*step(cf.y,.38+.5*hu)*step(.12,h21(ci+17.));sc=flr?vec3(.30,.27,.23)*(.8+.2*step(.5,fract(hp.x*2.))):top?vec3(.42,.38,.32):mix(vec3(.055,.045,.035),gd*.42,it*(1.-smoothstep(.04,.2,fw)));sc*=mix(.60,.16,smoothstep(0.,1.,tz))*(.7+.6*hp.y/2.7);gL=1.;gW=.55;gS=.5;
     if(ty==5){float mu=max(1.-smoothstep(.03,.03+aw,min(abs(p.x-cx),min(p.x-l0.x,h0.x-p.x))),1.-smoothstep(.03,.03+aw,abs(p.y-2.45)));mu=max(mu,step(p.y,.5));vec3 mc=(B&64)!=0?vec3(.12,.07,.04):vec3(.055,.06,.06);sc=mix(sc,mc*(.8+.5*med),mu);gW*=1.-mu;gR=mix(.06,.5,mu);}}else{sc=mix(vec3(.07,.06,.05),rc*.38,.4);gL=1.;gW=.55;gS=.5;}}
   else{float D=.14;vec2 hp=p+par*D;float in2=step(l0.x,hp.x)*step(hp.x,h0.x)*step(hp.y,h0.y);float cz=hi(kx,94,hs);vec3 cl=cz>.72?vec3(.17,.235,.25):cz>.5?vec3(.34,.33,.31):cz>.32?vec3(.15,.21,.165):cz>.16?vec3(.26,.17,.12):vec3(.12,.19,.33);float rb=fract(hp.y*8.5),ff=1.-smoothstep(.03,.12,fw);sc=cl*(.72+.5*med)*(1.+(.30*sin(rb*6.28)-.35*step(.88,rb))*ff);sc*=1.-.5*smoothstep(.55,.85,ns(hp*vec2(1.1,2.3)+si*40.))*vec3(.5,.8,1.);sc=mix(sc,vec3(.36,.31,.24),smoothstep(.9,0.,hp.y)*.4);sc=mix(rc*.42,sc,in2);gR=.8;}
   col=mix(col,sc,ins);gW*=ins;gD*=1.-ins;if(ins<.5)gR=-1.;}
  // the shop's sign, the same one that hangs there in 3D when you are close
  if(shop&&nf>0.&&hi(kx,91,hs)<.88){float y0=sh+.08,y1=G-(ty==5?.38:.06);float sg=hi(kx,92,hs),ix=ty==5?floor(sg*24.):24.+floor(sg*40.);vec2 u=vec2((p.x-.14)/(bay-.28),(p.y-y0)/(y1-y0));float in3=bnd(0.,1.,u.x,aw/bay)*bnd(0.,1.,u.y,aw/(y1-y0));if(in3>0.){vec2 k=vec2(.25,.0625),b=vec2(mod(ix,4.),floor(ix/4.)),g2=vec2(k.x/(bay-.28),k.y/(y1-y0));vec3 t=textureGrad(uSign,(b+vec2(clamp(u.x,.01,.99),clamp(1.-u.y,.03,.97)))*k,dFdx(m)*g2,-dFdy(m)*g2).rgb;col=mix(col,t*.80*(.8+.3*med),in3);gR=mix(gR,.45,step(.5,in3));gE=in3;gD*=1.-in3;gW*=1.-in3;}}
  if(has>0.&&!gr||has>0.&&ty==1){vec2 lo2=lo,hi2=hj;vec2 hp=p+par*D,gp=(hp-lo2)/(hi2-lo2);float ins=smoothstep(lo2.x-aw,lo2.x+aw,p.x)*(1.-smoothstep(hi2.x-aw,hi2.x+aw,p.x))*smoothstep(lo2.y-aw,lo2.y+aw,p.y)*(1.-smoothstep(hi2.y-aw,hi2.y+aw,p.y));if(ar>0.&&p.y>hj.y-ar)ins*=1.-smoothstep(ar-aw,ar+aw,length(p-vec2(cx,hj.y-ar)));
   vec3 rv=rc*(hp.y>hi2.y?.42:hp.y<lo2.y?1.05:.70),gl;float on=step(lo2.x,hp.x)*step(hp.x,hi2.x)*step(lo2.y,hp.y)*step(hp.y,hi2.y);if(ar>0.&&hp.y>hj.y-ar&&length(hp-vec2(cx,hj.y-ar))>ar)on=0.;
   vec2 sp=hp+D*sn;float lit=su>0.?smoothstep(-.03,.03,min(min(sp.x-lo2.x,hi2.x-sp.x),hi2.y-sp.y)):1.;lit=mix(lit,1.,far);
   vec2 ed=min(hp-lo2,hi2-hp);float ff=1.-smoothstep(.012,.05,fw),wd=hi2.x-lo2.x;bool solid=false;
   if(md==1){vec3 s=shutC(r4,A)*(.75+.5*med);float mid=abs(gp.x-.5)*wd;float rail=max(step(min(ed.x,ed.y),.07),step(mid,.06));rail=max(rail,step(abs(hp.y-lo2.y-.95),.05));gl=s*mix(mix(.80,.48+.75*fract(hp.y/.062),ff),1.05,rail*ff);gl*=1.-.7*step(mid,.008)*ff;gR=.7;solid=true;}
   else if(md==3){vec2 q=hp/1.07+rn*3.;gl=sf(q,1.).rgb*(.75+.4*med);solid=true;gR=.95;}
   else if(md==4){float z=clamp((hp.y-lo2.y)/(hi2.y-lo2.y),0.,1.);gl=vec3(.035,.032,.028)*(1.+1.5*(1.-z))+vec3(.03,.026,.02)*step(.5,fract(hp.x*.7+rn))*(1.-z);solid=true;gR=.95;}
   else{float cu=step(.45,r4),dr=smoothstep(.0,.6,gp.y);vec3 cuc=mix(vec3(.17,.15,.125),h21(id+rn*7.)>.5?vec3(.16,.09,.075):vec3(.10,.13,.12),step(.7,r));vec3 inn=vec3(.020,.019,.018)+cu*cuc*(.55+.45*sin(hp.x*46.+r*9.)*(1.-far))*step(.32+.5*fract(r4*7.),abs(gp.x-.5)*2.);
     vec3 fc=ty==6?(r3>.4||hi(kx,fx+80,hs)<.4?vec3(.42,.42,.41):vec3(.20,.145,.10)):ty==5?shutC(.5,A)*1.15:r3>.5?vec3(.44,.42,.38):vec3(.17,.105,.065);float fm=ty==1?.035:.055,mid=ty==6&&wd>1.7?abs(fract(gp.x*3.)-.5)*wd/3.:abs(gp.x-.5)*wd;if(ty==6&&wd>1.7)mid=min(abs(gp.x-.333),abs(gp.x-.667))*wd;float fr=max(step(min(ed.x,ed.y),fm),step(mid,.03));if(ty==1)fr=max(fr,step(abs(gp.y-.22)*(hi2.y-lo2.y),.03));if(ty==5)fr=max(fr,step(abs(hp.y-hi2.y+max(ar,.55)),.035));fr*=1.-smoothstep(.02,.09,fw);
     gl=mix(inn*(.75+.6*dr),fc,fr);gW=(1.-fr);gR=mix(.05,.5,fr);gM=mix(.42,0.,fr);gl=mix(gl,vec3(.055,.06,.065)+.05*r4,(1.-fr)*.5);gL=step(.60,h21(id+rn*11.+float(hs)));
     if(md==2){float yr=hi2.y-.02-rl*(hi2.y-lo2.y),bxh=step(hi2.y-.2,hp.y);float cz=hi(kx,fx+81,hs);vec3 rcol=cz<.55?((A&16)!=0?vec3(.40,.36,.29):vec3(.22,.27,.23)):cz<.75?vec3(.23,.14,.09):cz<.9?vec3(.47,.46,.43):vec3(.20,.27,.33);if(hp.y>yr||bxh>.5){gl=rcol*(.75+.4*med)*mix(.9,.72+.42*fract(hp.y/.05),ff)*(bxh>.5?1.12:1.);gW=0.;gR=.6;gM=0.;if(rl>.9)solid=true;}}}
   gl*=mix(.42,1.,lit);gD*=1.-ins*fade;vec3 wn=mix(rv,gl,on);gW*=on*ins*fade+(1.-fade)*0.;if(ins*on<.5){gR=-1.;gM=-1.;}
   col=mix(col,mix(rc*.62,wn,fade),ins*mix(.62,1.,fade));if(fade<1.&&!solid){float z=(1.-fade)*ins;gR=mix(gR<0.?.9:gR,.35,z);}}
  // far balconies are painted on; close ones are real
  if(front&&!gr&&wall>.5&&pd>0.&&ours){float bx=bnd(.30,bay-.30,p.x,aw);if(bl){bool so=ty==6||ty==2||ty==5&&fx==1&&(A&1)==1;float en=ty==6&&hi(kx,fx+20,hs)<.10+.55*hi(A,B,3)?1.:0.;vec3 bc=ty==5||ty==0?rc:mix(rc,vec3(.45,.42,.36),.35);if(en>.5&&p.y>1.&&p.y<fl-.1)col=mix(col,mix(vec3(.10,.115,.125),vec3(.40),step(.88,fract(p.x*1.6))),bx*pd*fade);if(p.y<1.02)col=mix(col,so?bc*1.12:mix(col*.62,vec3(.05),.45*step(.55,fract(p.x/.12))*(1.-far)+.2),bx*pd);col=mix(col,rc*1.15,bx*pd*step(p.y,.12));if(p.y<1.02){gW*=1.-bx*pd;if(so)gR=.9;}}if(bu)col*=1.-.42*bx*pd*smoothstep(fl-1.1,fl,p.y);}
  if(m.y>vH){col=ty==2?mix(sf(m/1.07+rn*9.,1.).rgb*.85,vec3(.37,.345,.31)*cc,1.-smoothstep(.14,.15+fw,px)):rc;if(ty==5){float z=abs(fract(m.x/.26)-.5)*2.,yy=(m.y-vH);float w=.42+.32*sin(clamp((yy-.16)/.52,0.,1.)*3.14);col=rc*mix(1.05,.30,step(w,z)*bnd(.16,.68,yy,.01)*(1.-far*.6));}col*=(1.-.35*smoothstep(.12,.0,m.y-vH));col*=1.+.10*step(vH+.78,m.y);}
  else if(ty<3)col*=1.-.20*smoothstep(.35,0.,vH-m.y)*step(3.,vH);
 }else{vec2 q=vP.xz;float n=ns(q*.13+rn*50.),n2=ns(q*.9+rn*20.),n3=ns(q*4.);vec3 ct=vec3(.285,.255,.21)*tx2(q+rn*30.,7.,4.6),sd=vec3(.36,.295,.205)*tx2(q+rn*30.,6.,5.);float d=smoothstep(.38,.72,n*.6+n2*.3+n3*.1+(r2-.5)*.35);vec3 rf=mix(ct,sd,d*.8);bmp(q/4.6+rn*30.,7.,.02);rf*=.78+.36*n2;rf*=1.-.30*smoothstep(.70,.86,ns(q*.45+70.)*.7+n3*.3);
  if(st==4.)rf=vec3(.50,.40,.27)*tx2(q,3.,2.9);
  col=rf;}
 vec3 tc=vC.y>.8?vec3(.78,.05,.28):vC.y>.3?vec3(.90,.62,.22):vec3(.50,.52,.55);col=mix(col,tc*(vC.x<.25?.75:1.),uTruth);if(uTruth>.5){gR=.9;gM=0.;gD=vec2(0.);gE=0.;}
 diffuseColor.rgb=col;`,'totalEmissiveRadiance+=vec3(1.,.60,.27)*(.30+.75*ns(vec2(vU*1.7,vP.y*1.9)))*gW*gL*uNight*.55*(1.-uTruth);if(gL>.5&&gS<.9)totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.82,.58)*(.36+uNight*.45)*(1.-uTruth);totalEmissiveRadiance+=diffuseColor.rgb*gE*uNight*1.1;'];
