// The picture pipeline: HDR colour + normals + motion, then ambient occlusion and contact shadows, reflections, air,
// temporal anti-aliasing, motion blur, bloom, exposure and film response. Every object passes through all of it.
import * as T from 'three';
const C=T.ShaderChunk;
// ---- every built-in material also writes its normal, its own movement, its roughness and how much of its light is direct
C.clipping_planes_pars_fragment+=`
#ifndef DEPTH_PACKING
layout(location=1) out highp vec4 gBuf;
#ifdef MOVING
varying vec3 vMv;uniform mat4 uMV;
#endif
#endif
`;
C.dithering_fragment+=`
#ifndef DEPTH_PACKING
#ifdef OPAQUE
{vec3 gn=vec3(0.,0.,1.);float gr=1.,gs=0.;
#ifdef STANDARD
gn=normalize(normal);gr=roughnessFactor;float dl=dot(reflectedLight.directDiffuse+reflectedLight.directSpecular,vec3(.3,.6,.1)),il=dot(reflectedLight.indirectDiffuse+reflectedLight.indirectSpecular+totalEmissiveRadiance,vec3(.3,.6,.1));gs=dl/(dl+il+1e-5);
#endif
vec2 gv=vec2(0.);
#ifdef MOVING
{vec4 a=uMV*vec4(-vViewPosition,1.),b=uMV*vec4(-vViewPosition-(viewMatrix*vec4(vMv,0.)).xyz,1.);if(a.w>0.&&b.w>0.)gv=(a.xy/a.w-b.xy/b.w)*.5;}
#endif
gBuf=vec4(gn.xy,gv);gl_FragColor.a=(floor(clamp(gr,0.,1.)*31.+.5)+clamp(gs,0.,.97))/32.;}
#else
gBuf=vec4(0.);
#endif
#endif
`;
export const SKY_OUT='layout(location=1) out highp vec4 gBuf;\n',SKY_END='gBuf=vec4(0.);gl_FragColor.a=1.;';
// blended layers must leave the packed alpha alone
export const keepAlpha=m=>{const add=m.blending===T.AdditiveBlending;m.blending=T.CustomBlending;m.blendSrc=T.SrcAlphaFactor;m.blendDst=add?T.OneFactor:T.OneMinusSrcAlphaFactor;m.blendSrcAlpha=T.ZeroFactor;m.blendDstAlpha=T.OneFactor;m.needsUpdate=true;return m};
const VS='out vec2 uv;void main(){uv=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(uv*2.-1.,0.,1.);}';
const HEAD='precision highp float;precision highp int;in vec2 uv;\n#define sat(x) clamp(x,0.,1.)\nfloat ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}\nfloat lum(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}\n';
const VIEW='uniform highp sampler2D tD;uniform mat4 iP;\nvec3 vpos(vec2 q){vec4 p=iP*vec4(vec3(q,textureLod(tD,q,0.).r)*2.-1.,1.);return p.xyz/p.w;}\n';
const FILM=`
// film response: AgX base, contrast and saturation, then a light grade
vec3 agx(vec3 color){const mat3 A=mat3(vec3(.856627153315983,.137318972929847,.11189821299995),vec3(.0951212405381588,.761241990602591,.0767994186031903),vec3(.0482516061458583,.101439036467562,.811302368396859)),B=mat3(vec3(1.1271005818144368,-.1413297634984383,-.14132976349843826),vec3(-.11060664309660323,1.157823702216272,-.11060664309660294),vec3(-.016493938717834573,-.016493938717834257,1.2519364065950405));
 const mat3 S=mat3(vec3(.6274,.0691,.0164),vec3(.3293,.9195,.0880),vec3(.0433,.0113,.8956)),R=mat3(vec3(1.6605,-.1246,-.0182),vec3(-.5876,1.1329,-.1006),vec3(-.0728,-.0083,1.1187));
 color=S*color;color=A*color;color=max(color,1e-10);color=log2(color);color=(color+12.47393)/(4.026069+12.47393);color=clamp(color,0.,1.);vec3 x2=color*color,x4=x2*x2;color=15.5*x4*x2-40.14*x4*color+31.96*x4-6.868*x2*color+.4298*x2+.1191*color-.00232;color=B*color;color=pow(max(vec3(0.),color),vec3(2.2));return clamp(R*color,0.,1.);}
vec3 film(vec3 h){vec3 c=pow(agx(h),vec3(1./2.2));c=mix(c,c*c*(3.-2.*c),.62);float l=dot(c,vec3(.2126,.7152,.0722));return max(vec3(0.),mix(vec3(l),c,1.34));}
`;
// the same curve on the processor, to find the scene colour that lands on a wanted screen colour
const mul=(M,c)=>[0,1,2].map(i=>M[0][i]*c[0]+M[1][i]*c[1]+M[2][i]*c[2]);
const cpuFilm=h=>{let c=mul([[.856627153315983,.137318972929847,.11189821299995],[.0951212405381588,.761241990602591,.0767994186031903],[.0482516061458583,.101439036467562,.811302368396859]],mul([[.6274,.0691,.0164],[.3293,.9195,.0880],[.0433,.0113,.8956]],h));
 c=c.map(v=>{const x=Math.min(1,Math.max(0,(Math.log2(Math.max(v,1e-10))+12.47393)/16.5)),a=x*x,b=a*a;return 15.5*b*a-40.14*b*x+31.96*b-6.868*a*x+.4298*a+.1191*x-.00232});c=mul([[1.1271005818144368,-.1413297634984383,-.14132976349843826],[-.11060664309660323,1.157823702216272,-.11060664309660294],[-.016493938717834573,-.016493938717834257,1.2519364065950405]],c).map(v=>Math.pow(Math.max(0,v),2.2));
 c=mul([[1.6605,-.1246,-.0182],[-.5876,1.1329,-.1006],[-.0728,-.0083,1.1187]],c).map(v=>Math.pow(Math.min(1,Math.max(0,v)),1/2.2)).map(v=>v+(v*v*(3-2*v)-v)*.62);const l=.2126*c[0]+.7152*c[1]+.0722*c[2];return c.map(v=>Math.max(0,l+(v-l)*1.34))};
export const unfilm=(rgb,ex,out)=>{const t=rgb.map(v=>v<=.0031308?v*12.92:1.055*Math.pow(v,1/2.4)-.055);let x=t.map(v=>Math.max(.002,v*v*.8));for(let i=0;i<60;i++){const y=cpuFilm(x.map(v=>v*ex));x=x.map((v,k)=>Math.min(12,Math.max(1e-4,v*Math.pow(Math.max(.02,t[k])/Math.max(.02,y[k]),1.1))))}return out.setRGB(...x)};

// Windows browsers prepare every surface a second time, with the page standing still, when a picture has two layers. There
// the scene is drawn in one layer; normals come from the depth picture and only the camera's own movement is known.
export const oneLayer=gl=>{const x=gl.getExtension('WEBGL_debug_renderer_info');return/[?&]one\b/.test(location.search)||/Direct3D|D3D/i.test(x?gl.getParameter(x.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER))};
const NRM=`
vec4 gbN(vec2 q){vec2 e=2.5/res;vec3 c=vpos(q),r=vpos(q+vec2(e.x,0.))-c,t=vpos(q+vec2(0.,e.y))-c;vec3 n=normalize(cross(r,t)+vec3(0.,0.,1e-6));return vec4(n.z<0.?-n.xy:n.xy,0.,0.);}
`;
export function initPost(R,S,cam,U,{phone,sunDir}){
const gl=R.getContext();if(!R.capabilities.isWebGL2||!(R.extensions.has('EXT_color_buffer_float')||R.extensions.has('EXT_color_buffer_half_float')))return null;const one=oneLayer(gl);
const qs=new T.Scene(),qc=new T.Camera(),tri=new T.BufferGeometry();tri.setAttribute('position',new T.BufferAttribute(new Float32Array(9),3));const quad=new T.Mesh(tri,null);quad.frustumCulled=false;qs.add(quad);
const made=[],pass=(fs,u,defs={})=>{if(one)fs=fs.replace(/void main\(\)/,m=>(/tG,(uv,0|ivec2\(gl_)/.test(fs)?NRM:'')+m).replace('textureLod(tG,uv,0.)','gbN(uv)').replace('p+=n*z*.0022;','p+=n*z*.0045;').replace('(c-.06)','(c-.12)').replace('p+n*z*.0012','p+n*z*.004').replace('dz>z*.0018+.008','dz>z*.004+.012').replace('texelFetch(tG,ivec2(gl_FragCoord.xy),0)','gbN(uv)').replace(/\+texelFetch\(tG,bp,0\)\.zw|\+textureLod\(tG,q,0\.\)\.zw/g,'');const m=new T.RawShaderMaterial({glslVersion:T.GLSL3,depthTest:false,depthWrite:false,vertexShader:VS,fragmentShader:HEAD+fs,uniforms:u,defines:defs});made.push(m);return m};
const HF=T.HalfFloatType,rt=(o={})=>new T.WebGLRenderTarget(4,4,{type:HF,format:T.RGBAFormat,minFilter:T.LinearFilter,magFilter:T.LinearFilter,depthBuffer:false,generateMipmaps:false,...o});
const G=rt({count:one?1:2,depthBuffer:true,minFilter:T.NearestFilter,magFilter:T.NearestFilter});G.stencilBuffer=true;G.depthTexture=new T.DepthTexture(4,4,T.UnsignedInt248Type,undefined,undefined,undefined,undefined,undefined,undefined,T.DepthStencilFormat);G.textures[0].minFilter=G.textures[0].magFilter=T.LinearFilter;
const ao0=rt({type:T.UnsignedByteType}),ao1=rt({type:T.UnsignedByteType}),comp=rt(),hA=rt(),hB=rt(),mb=rt(),blo=[...Array(6)].map(()=>rt()),blu=[...Array(6)].map(()=>rt()),adA=rt(),adB=rt();adA.setSize(1,1);adB.setSize(1,1);
const u={tD:{value:G.depthTexture},tC:{value:G.textures[0]},tG:{value:G.textures[1]||G.textures[0]},iP:{value:new T.Matrix4},P:{value:new T.Matrix4},res:{value:new T.Vector2},px:{value:new T.Vector2},frame:{value:0},uSunV:{value:new T.Vector3},uDay:{value:1},uR:{value:1.4},uCS:{value:.5},uPV:{value:new T.Matrix4},jit:{value:new T.Vector2},uSunCol:U.uSunCol,uHor:{value:new T.Color},uNight:U.uNight};
// ---- ambient occlusion by looking along rays in the depth picture, and a short march towards the sun
const mAO=pass(VIEW+`uniform sampler2D tG;uniform vec2 px,res;uniform mat4 P;uniform float frame,uR,uCS,uDay;uniform vec3 uSunV;out vec4 o;
void main(){float d0=textureLod(tD,uv,0.).r;if(d0>=1.){o=vec4(1.,1.,0.,1.);return;}vec3 p=vpos(uv);vec4 g=textureLod(tG,uv,0.);vec3 n=vec3(g.xy,sqrt(max(0.,1.-dot(g.xy,g.xy))));float z=-p.z,R=uR*max(1.,z/38.),rp=min(R*P[1][1]*.5/z,.16),j=ign(gl_FragCoord.xy+5.588238*mod(frame,64.)),occ=0.,fade=1.-smoothstep(260.,520.,z);
 p+=n*z*.0022;if(fade>0.&&rp>px.y*1.5)for(int i=0;i<DIRS;i++){float a=(float(i)+j)*3.14159265/float(DIRS)*(DIRS==1?2.:1.);vec2 v=vec2(cos(a)*res.y/res.x,sin(a))*rp;for(int s=-1;s<=1;s+=2){float h=0.;for(int k=1;k<=STEPS;k++){float t=(float(k)-fract(j*7.13+float(k)*.618))/float(STEPS);vec2 q=uv+v*t*t*float(s)+v/rp*px.y*float(s);vec3 w=vpos(q)-p;float l2=dot(w,w),c=dot(w,n)/sqrt(l2+1e-6);h=max(h,(c-.06)*sat(1.-l2/(R*R)));}occ+=h;}}
 float ao=1.-sat(occ/float(DIRS*2)*1.6)*fade;float cs=1.;
 if(uDay>.02&&z<160.){float L=uCS*max(1.,z/14.),nl=dot(n,uSunV);if(nl>0.){vec3 a=p+n*z*.0012,st=uSunV*L/float(CS);float t0=j;for(int k=0;k<CS;k++){vec3 q=a+st*(float(k)+t0);vec4 c=P*vec4(q,1.);vec2 w=c.xy/c.w*.5+.5;if(w.x<0.||w.y<0.||w.x>1.||w.y>1.)break;float dz=vpos(w).z-q.z;if(dz>z*.0018+.008&&dz<.32*max(1.,z/14.)){cs=smoothstep(.45,1.,(float(k)+t0)/float(CS));break;}}cs=mix(1.,cs,uDay*(1.-smoothstep(90.,160.,z)));}}
 o=vec4(ao,cs,0.,1.);}`,u,{DIRS:phone?1:2,STEPS:phone?4:5,CS:phone?7:12});
const mBl=pass(VIEW+`uniform sampler2D tA;uniform vec2 px,dir;out vec4 o;float lz(vec2 q){return -vpos(q).z;}void main(){float z=lz(uv),W=.26;vec2 s=texture(tA,uv).rg*W;for(int i=1;i<=2;i++)for(int k=-1;k<=1;k+=2){vec2 q=uv+dir*px*(float(i)*1.6)*float(k);float w=(i==1?.22:.15)*exp(-abs(lz(q)-z)/(z*.012+.02));s+=texture(tA,q).rg*w;W+=w;}o=vec4(s/W,0.,1.);}`,{...u,tA:{value:null},dir:{value:new T.Vector2}});
// ---- put light together: occlusion on sky light, contact shadow on sun light, screen reflections, air between us and things
const mCo=pass(VIEW+`uniform sampler2D tC,tG,tA;uniform mat4 P;uniform vec2 px,res;uniform vec3 uSunV,uSunCol,uHor,uUpV;uniform float frame,uNight,uAir,uSSR,uEye,uFar;out vec4 o;
void main(){vec4 c=texelFetch(tC,ivec2(gl_FragCoord.xy),0);float d0=texelFetch(tD,ivec2(gl_FragCoord.xy),0).r;vec3 p=vpos(uv),V=normalize(p);float z=-p.z,k=c.a*32.,rough=min(1.,floor(k)/31.),sunl=fract(k)/.97;vec3 col=min(c.rgb,vec3(60.));
 if(d0<1.){vec2 a=texture(tA,uv).rg;float ao=a.r;vec3 al=sat(col*1.6),mb=ao+(1.-ao)*al*.35*ao;col*=mix(mb,vec3(1.),sunl*.82)*mix(1.,a.g,sunl*.86);
#ifdef SSR
  if(uSSR>0.&&rough<.42&&z<900.){vec4 g=texelFetch(tG,ivec2(gl_FragCoord.xy),0);vec3 n=vec3(g.xy,sqrt(max(0.,1.-dot(g.xy,g.xy))));if(dot(n,uUpV)>.86)n=normalize(mix(n,uUpV,.72*smoothstep(20.,120.,z)));vec3 r=reflect(V,n);float F=.04+.96*pow(1.-sat(dot(-V,n)),5.);if(F>.05&&r.z<.35){float j=ign(gl_FragCoord.xy+5.588238*mod(frame,64.)),L=min(z*2.6+9.,1100.),hit=0.;vec3 q=p+n*z*.003;vec2 w=uv;float pt=0.,t=0.;for(int i=0;i<SSR;i++){t=pow((float(i)+j)/float(SSR),1.8);vec3 s=q+r*L*t;vec4 e=P*vec4(s,1.);if(e.w<.1)break;w=e.xy/e.w*.5+.5;if(w.x<0.||w.y<0.||w.x>1.||w.y>1.)break;float dz=vpos(w).z-s.z;if(dz>0.&&dz<L*(t-pt)*1.3+.4+z*.01){float a0=pt,b0=t;for(int m=0;m<5;m++){float h=(a0+b0)*.5;vec3 s2=q+r*L*h;vec4 e2=P*vec4(s2,1.);vec2 w2=e2.xy/e2.w*.5+.5;if(vpos(w2).z>s2.z){b0=h;w=w2;}else a0=h;}hit=1.;break;}pt=t;}
   if(hit>0.&&textureLod(tD,w,0.).r<1.){vec2 e=smoothstep(vec2(0.),vec2(.12),w)*smoothstep(vec2(0.),vec2(.12),1.-w);col=mix(col,min(textureLod(tC,w,0.).rgb,vec3(20.)),F*e.x*e.y*(1.-smoothstep(.22,.42,rough))*.92*uSSR);}}}
#endif
 }
 // sunlight scattered by dust and haze: brighter towards the sun, thicker near the ground
 float dist=min(d0<1.?length(p):1e6,uFar),hy=max(0.,dot(V,uUpV)),sc=max(0.,dot(V,uSunV)),mie=.22+.78*(pow(sc,5.)*.45+pow(sc,28.)*.55);float dens=(1.-exp(-dist*uAir*exp(-max(0.,uEye)*.0012)))*(d0<1.?1.:exp(-hy*13.));col+=uSunCol*mie*dens*(1.-uNight)*.26*(.35+.65*smoothstep(-.02,.25,dot(uSunV,uUpV)));
 o=vec4(col,1.);}`,{...u,tA:{value:null},uUpV:{value:new T.Vector3},uAir:{value:.0002},uSSR:{value:1},uEye:{value:0},uFar:{value:6000}},phone?{}:{SSR:28});
// ---- anti-aliasing over time: last picture moved into place, kept only where it still agrees with this one
const mTA=pass(VIEW+`uniform sampler2D tI,tH,tG;uniform vec2 px,res,jit;uniform mat4 uPV;uniform float uKeep;out vec4 o;
vec3 tm(vec3 c){return c/(1.+lum(c));}vec3 it(vec3 c){return c/max(1e-4,1.-lum(c));}vec3 yc(vec3 c){return vec3(dot(c,vec3(.25,.5,.25)),dot(c,vec3(.5,0.,-.5)),dot(c,vec3(-.25,.5,-.25)));}vec3 cy(vec3 c){float t=c.x-c.z;return vec3(t+c.y,c.x+c.z,t-c.y);}
void main(){ivec2 ip=ivec2(gl_FragCoord.xy);vec3 m=vec3(0.),s=vec3(0.),c=vec3(0.);float dm=2.;ivec2 bp=ip;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ivec2 q=clamp(ip+ivec2(x,y),ivec2(0),ivec2(res)-1);vec3 v=yc(tm(texelFetch(tI,q,0).rgb));m+=v;s+=v*v;if(x==0&&y==0)c=v;float d=texelFetch(tD,q,0).r;if(d<dm){dm=d;bp=q;}}
 m/=9.;s=sqrt(max(vec3(0.),s/9.-m*m));vec2 buv=(vec2(bp)+.5)*px;vec4 vp=iP*vec4(vec3(buv,dm)*2.-1.,1.);vec4 pc=uPV*vec4(vp.xyz/vp.w,1.);vec2 vel=buv-jit-(pc.xy/pc.w*.5+.5)+texelFetch(tG,bp,0).zw;vec2 h=uv-vel;float ok=uKeep*step(0.,h.x)*step(0.,h.y)*step(h.x,1.)*step(h.y,1.)*step(0.,pc.w);
 // sharp five-tap read of the old picture
 vec2 sp=h*res,t1=floor(sp-.5)+.5,f=sp-t1,w0=f*(-.5+f*(1.-.5*f)),w1=1.+f*f*(-2.5+1.5*f),w2=f*(.5+f*(2.-1.5*f)),w3=f*f*(-.5+.5*f),w12=w1+w2,t0=(t1-1.)*px,t3=(t1+2.)*px,t12=(t1+w2/w12)*px;vec3 H=texture(tH,vec2(t12.x,t0.y)).rgb*w12.x*w0.y+texture(tH,vec2(t0.x,t12.y)).rgb*w0.x*w12.y+texture(tH,t12).rgb*w12.x*w12.y+texture(tH,vec2(t3.x,t12.y)).rgb*w3.x*w12.y+texture(tH,vec2(t12.x,t3.y)).rgb*w12.x*w3.y;H/=w12.x*w0.y+w0.x*w12.y+w12.x*w12.y+w3.x*w12.y+w12.x*w3.y;
 H=yc(tm(max(H,vec3(0.))));float mv=length(vel*res),g=mix(1.35,1.,sat(mv*.05));vec3 e=s*g+1e-4,dv=H-m,a=abs(dv/e);float k=max(a.x,max(a.y,a.z));if(k>1.)H=m+dv/k;float b=mix(1.,mix(.075,.16,sat(mv*.04)),ok);o=vec4(it(max(cy(mix(H,c,b)),vec3(0.))),1.);}`,{...u,tI:{value:comp.texture},tH:{value:null},uKeep:{value:0}});
// ---- motion blur along each pixel's own movement; what moves with the camera stays sharp
const mMB=pass(VIEW+`uniform sampler2D tI,tG;uniform vec2 px,res,jit;uniform mat4 uPV;uniform float uSh,frame;out vec4 o;
vec2 vel(vec2 q){float d=textureLod(tD,q,0.).r;vec4 vp=iP*vec4(vec3(q,d)*2.-1.,1.),pc=uPV*vec4(vp.xyz/vp.w,1.);return q-jit-(pc.xy/pc.w*.5+.5)+textureLod(tG,q,0.).zw;}
void main(){vec2 v=vel(uv)*uSh;vec3 c=texture(tI,uv).rgb;float l=length(v*res),M=res.y*.030;if(l<.75){o=vec4(c,1.);return;}if(l>M)v*=M/l;float z=-vpos(uv).z,W=1.,j=ign(gl_FragCoord.xy+5.588238*mod(frame,64.))-.5;vec3 s=c;for(int i=0;i<MB;i++){float t=(float(i)+.5+j)/float(MB)-.5;vec2 q=uv+v*t;if(q.x<0.||q.y<0.||q.x>1.||q.y>1.)continue;float zz=-vpos(q).z,w=zz>z-.02*z-.15?1.:.15;s+=min(texture(tI,q).rgb,vec3(24.))*w;W+=w;}o=vec4(s/W,1.);}`,{...u,tI:{value:null},uSh:{value:.5}},{MB:phone?7:12});
const mDn=pass(`uniform sampler2D tI;uniform vec2 ip;uniform float first;out vec4 o;vec3 t(float x,float y){return min(texture(tI,uv+ip*vec2(x,y)).rgb,vec3(40.));}float kw(vec3 c){return first>0.?1./(1.+lum(c)*.5):1.;}
void main(){vec3 a=t(-2.,2.),b=t(0.,2.),c=t(2.,2.),d=t(-2.,0.),e=t(0.,0.),f=t(2.,0.),g=t(-2.,-2.),h=t(0.,-2.),i=t(2.,-2.),j=t(-1.,1.),k=t(1.,1.),l=t(-1.,-1.),m=t(1.,-1.);vec3 q0=(j+k+l+m)*.25,q1=(a+b+d+e)*.25,q2=(b+c+e+f)*.25,q3=(d+e+g+h)*.25,q4=(e+f+h+i)*.25;float w0=.5*kw(q0),w1=.125*kw(q1),w2=.125*kw(q2),w3=.125*kw(q3),w4=.125*kw(q4);o=vec4((q0*w0+q1*w1+q2*w2+q3*w3+q4*w4)/(w0+w1+w2+w3+w4),1.);}`,{tI:{value:null},ip:{value:new T.Vector2},first:{value:0}});
const mUp=pass(`uniform sampler2D tI,tB;uniform vec2 ip;uniform float k;out vec4 o;void main(){vec3 s=texture(tI,uv).rgb*4.;for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++)if(i!=0||j!=0)s+=texture(tI,uv+ip*vec2(i,j)).rgb*(i==0||j==0?2.:1.);o=vec4(mix(texture(tB,uv).rgb,s/16.,k),1.);}`,{tI:{value:null},tB:{value:null},ip:{value:new T.Vector2},k:{value:.6}});
// ---- the eye adapts a little
const mAd=pass(`uniform sampler2D tI,tO;uniform float k;out vec4 o;void main(){float s=0.;for(int i=0;i<5;i++)for(int j=0;j<5;j++)s+=log(max(.002,lum(textureLod(tI,vec2(float(i)+.5,float(j)+.7)/5.6,0.).rgb)));s=exp(s/25.);float p=texelFetch(tO,ivec2(0),0).r;o=vec4(p>0.?mix(p,s,k):s,0.,0.,1.);}`,{tI:{value:null},tO:{value:null},k:{value:.05}});
const mOut=pass(FILM+`uniform sampler2D tI,tB,tE;uniform highp sampler2D tD;uniform vec2 res,uSun2;uniform float uEx,uBl,frame,uGrain,uRay,uAd,uNight;uniform vec3 uSunCol;out vec4 o;
void main(){vec2 q=1./res;vec3 c=texture(tI,uv).rgb;vec3 a=texture(tI,uv+vec2(q.x,0.)).rgb,b=texture(tI,uv-vec2(q.x,0.)).rgb,d=texture(tI,uv+vec2(0.,q.y)).rgb,e=texture(tI,uv-vec2(0.,q.y)).rgb;
 // contrast-aware sharpening undoes the softness of the time filter
 vec3 mn=min(c,min(min(a,b),min(d,e))),mx=max(c,max(max(a,b),max(d,e)));float w=-sqrt(sat(min(lum(mn),4.-min(4.,lum(mx)))/max(1e-3,lum(mx))))*.145;c=max(vec3(0.),(c+(a+b+d+e)*w)/(1.+4.*w));c=clamp(c,mn*.8,mx*1.2);
 vec3 bl=texture(tB,uv).rgb;c=mix(c,bl,uBl);
#ifdef RAYS
 if(uRay>0.002){vec2 v=(uSun2-uv)/float(RAYS)*.85,p=uv+v*ign(gl_FragCoord.xy+5.588238*mod(frame,64.));float s=0.,k=1.;for(int i=0;i<RAYS;i++){s+=(textureLod(tD,p,0.).r>=1.?1.:0.)*k;k*=.955;p+=v;}float r=length((uSun2-uv)*vec2(res.x/res.y,1.));c+=uSunCol*s/float(RAYS)*uRay*exp(-r*2.6);}
#endif
 float ad=texelFetch(tE,ivec2(0),0).r;float ex=uEx*mix(1.,clamp(pow(.30/max(ad,.02),.38),.80,1.28),uAd);vec2 g=uv-.5;g.x*=mix(1.,res.x/res.y,.5);c*=ex*(1.-dot(g,g)*.42);
 c=film(c);float l=lum(c);c=mix(c*vec3(.985,1.,1.02),c*vec3(1.018,1.002,.975),smoothstep(.15,.75,l));
 c+=(ign(gl_FragCoord.xy+vec2(frame*3.17,frame*1.93))-.5)*(uGrain*(1.-l*.6)+1./255.);o=vec4(c,1.);}`,{tI:{value:null},tB:{value:null},tE:{value:adA.texture},tD:u.tD,res:u.res,uSun2:{value:new T.Vector2},uSunCol:U.uSunCol,uNight:U.uNight,uEx:{value:1.4},uBl:{value:.05},frame:u.frame,uGrain:{value:.014},uRay:{value:0},uAd:{value:1}},phone?{}:{RAYS:18});
const draw=(m,t)=>{quad.material=m;R.setRenderTarget(t);R.render(qs,qc)};
// quality steps: what to leave out first when a device is slow
const Q=[{ao:0,ssr:0,mb:0,ray:0,bl:4},{ao:1,ssr:0,mb:0,ray:0,bl:4},{ao:1,ssr:0,mb:1,ray:0,bl:5},{ao:1,ssr:1,mb:1,ray:1,bl:5}];let q=phone?2:3,W=4,H=4,cut=true,n=0,ping=0;
const VC=new T.Matrix4,Pu=new T.Matrix4,Vr=new T.Matrix4,pV=new T.Matrix4,pP=new T.Matrix4,pPos=new T.Vector3,M=new T.Matrix4,v3=new T.Vector3,v4=new T.Vector4;U.uMV={value:new T.Matrix4};
const hal=(i,b)=>{let f=1,r=0;while(i>0){f/=b;r+=f*(i%b);i=Math.floor(i/b)}return r};
return{warm:W=>W.passes(quad,made.map(m=>[m,m===mOut])),get q(){return q},set q(v){q=Math.max(0,Math.min(phone?2:3,v));cut=true},max:phone?2:3,one,cut(){cut=true},targets:{G,ao1,comp,hA},
 size(w,h){W=w;H=h;G.setSize(w,h);const a=Math.ceil(w/2),b=Math.ceil(h/2);ao0.setSize(a,b);ao1.setSize(a,b);comp.setSize(w,h);hA.setSize(w,h);hB.setSize(w,h);mb.setSize(w,h);for(let i=0;i<6;i++){const x=Math.max(2,w>>i+1),y=Math.max(2,h>>i+1);blo[i].setSize(x,y);blu[i].setSize(x,y)}u.res.value.set(w,h);cut=true},
 render(dt,o){const L=Q[q];n=(n+1)%4096;u.frame.value=n;const k=n%16+1,jx=hal(k,2)-.5,jy=hal(k,3)-.5;cam.clearViewOffset();cam.updateMatrixWorld();if(pPos.distanceToSquared(v3.setFromMatrixPosition(cam.matrixWorld))>900)cut=true;pPos.copy(v3);Pu.copy(cam.projectionMatrix);VC.copy(cam.matrixWorldInverse);
  // this frame's view space into last frame's picture
  M.copy(cam.matrixWorld);if(cut){pV.copy(VC);pP.copy(Pu)}u.uPV.value.copy(pP).multiply(pV.clone().multiply(M));U.uMV.value.copy(u.uPV.value);
  cam.setViewOffset(W,H,jx,jy,W,H);u.jit.value.set(-jx/W,jy/H);u.P.value.copy(cam.projectionMatrix);u.iP.value.copy(cam.projectionMatrixInverse);u.px.value.set(1/W,1/H);
  const tone=R.toneMapping;R.toneMapping=T.NoToneMapping;R.setRenderTarget(G);o.view?.();R.render(S,cam);cam.clearViewOffset();
  Vr.extractRotation(VC);const sv=u.uSunV.value.copy(sunDir).applyMatrix4(Vr).normalize();u.uDay.value=1-U.uNight.value;u.uR.value=o.riding?1.5:Math.min(9,Math.max(1.5,o.dist*.012));u.uCS.value=o.riding?.55:.9;
  if(L.ao){u.px.value.set(2/W,2/H);draw(mAO,ao0);mBl.uniforms.tA.value=ao0.texture;mBl.uniforms.dir.value.set(1,0);draw(mBl,ao1);mBl.uniforms.tA.value=ao1.texture;mBl.uniforms.dir.value.set(0,1);draw(mBl,ao0);u.px.value.set(1/W,1/H)}else if(cut){const c=R.getClearColor(new T.Color),a=R.getClearAlpha();R.setClearColor(0xffffff,1);R.setRenderTarget(ao0);R.clear();R.setClearColor(c,a)}
  mCo.uniforms.tA.value=ao0.texture;mCo.uniforms.uUpV.value.set(0,1,0).applyMatrix4(Vr);mCo.uniforms.uSSR.value=L.ssr;mCo.uniforms.uAir.value=o.air;mCo.uniforms.uEye.value=o.eye;mCo.uniforms.uFar.value=S.fog.far*1.05;draw(mCo,comp);
  const hi=ping?hA:hB,ho=ping?hB:hA;ping=1-ping;mTA.uniforms.tH.value=hi.texture;mTA.uniforms.uKeep.value=cut?0:1;draw(mTA,ho);let I=ho;
  if(L.mb&&!cut&&o.blur>0){mMB.uniforms.tI.value=ho.texture;mMB.uniforms.uSh.value=Math.min(1,o.blur*(1/60)/Math.max(.004,dt));draw(mMB,mb);I=mb}
  let s=I;for(let i=0;i<L.bl;i++){mDn.uniforms.tI.value=s.texture;mDn.uniforms.ip.value.set(1/s.width,1/s.height);mDn.uniforms.first.value=i?0:1;draw(mDn,blo[i]);s=blo[i]}
  for(let i=L.bl-2;i>=0;i--){mUp.uniforms.tI.value=s.texture;mUp.uniforms.tB.value=blo[i].texture;mUp.uniforms.ip.value.set(1/s.width,1/s.height);draw(mUp,blu[i]);s=blu[i]}
  const aI=n&1?adA:adB,aO=n&1?adB:adA;mAd.uniforms.tI.value=blo[L.bl-1].texture;mAd.uniforms.tO.value=aI.texture;mAd.uniforms.k.value=cut?1:Math.min(1,dt*1.3);draw(mAd,aO);
  const O=mOut.uniforms;O.tI.value=I.texture;O.tB.value=s.texture;O.tE.value=aO.texture;O.uEx.value=o.ex;O.uBl.value=.045+U.uNight.value*.05;v4.set(sunDir.x,sunDir.y,sunDir.z,0).applyMatrix4(VC).applyMatrix4(Pu);const vis=v4.w>0?Math.max(0,1-Math.max(Math.abs(v4.x/v4.w),Math.abs(v4.y/v4.w))*.62):0;O.uSun2.value.set(v4.x/v4.w*.5+.5,v4.y/v4.w*.5+.5);O.uRay.value=L.ray*vis*(1-U.uNight.value)*.34;draw(mOut,null);R.toneMapping=tone;
  pV.copy(VC);pP.copy(Pu);cut=false}}}
