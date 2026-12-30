// Street clutter near the viewer: overhead wires, poles, roof dishes and tanks, fruit carts, parked scooters, skips, bins,
// bag piles, kerbs and posters. Nothing here moves: it is worked out once per street and per building, cached, and
// refilled from life.js's detail(). Solid pieces are kept in a small grid that people, cats and the motorcycle test.
import {split,rg,ri} from './lod.js';
import {hi,floors,isShop} from './facade.js';
import {trashAt} from './open.js';
import {KIND,vendorModels,tagMaterial,initVendors} from './vendors.js';
const PI=Math.PI;

// ---- models: merged, with colour, tint slot, roughness, metal and surface kind baked into every vertex.
// Origin on the ground, y up, z forward. Tint slots: 1 = iA, 2 = iB, 3 = iC multiply the baked colour.
// Kinds: 0 paint or plastic, 1 rusting steel, 2 wood, 3 concrete, 4 fruit, 5 striped cloth, 6 plastic bag, 7 lamp, 8 rubber, 9 water tank, 10 cardboard or cloth, 11 brick or plaster
export function models(T,merge,phone){
const V=(x,y,z)=>new T.Vector3(x,y,z),C=new T.Color(),E=new T.Euler();
const kit=()=>{const L=[],M=new T.Matrix4(),o={
 add(g,hex,k=0,r=.7,m=0,t=0){g.deleteAttribute('uv');const n=g.attributes.position.count,c=new Uint8Array(n*4),q=new Uint8Array(n*4);C.set(hex);const s=[C.r,C.g,C.b].map(v=>Math.round(255*Math.sqrt(v)));
  for(let i=0;i<n;i++){c.set([s[0],s[1],s[2],t*50],i*4);q.set([r*255,m*255,k*10,0],i*4)}g.setAttribute('aC',new T.BufferAttribute(c,4,true));g.setAttribute('aQ',new T.BufferAttribute(q,4,true));L.push(g);return o},
 // everything added since `from` moves together
 move(from,x=0,y=0,z=0,rx=0,ry=0,rz=0,s=1){M.compose(V(x,y,z),new T.Quaternion().setFromEuler(E.set(rx,ry,rz)),V(s,s,s));for(let i=from;i<L.length;i++)L[i].applyMatrix4(M);return o},
 get n(){return L.length},done:()=>merge(L)};return o};
const at=(g,x,y,z,rx=0,ry=0,rz=0,sx=1,sy=1,sz=1)=>g.applyMatrix4(new T.Matrix4().compose(V(x,y,z),new T.Quaternion().setFromEuler(new T.Euler(rx,ry,rz)),V(sx,sy,sz)));
const box=(w,h,d,x,y,z,rx,ry,rz)=>at(new T.BoxGeometry(w,h,d),x,y,z,rx,ry,rz);
const ball=(r,a,b,x,y,z,sx=1,sy=1,sz=1)=>at(new T.SphereGeometry(r,a,b),x,y,z,0,0,0,sx,sy,sz);
const cyl=(a,b,h,n,x,y,z,rx=0,rz=0,open=false)=>at(new T.CylinderGeometry(a,b,h,n,1,open),x,y,z,rx,0,rz);
const rod=(a,b,r,n=5,r2=r)=>{const A=V(...a),B=V(...b),d=B.clone().sub(A),l=d.length();const g=new T.CylinderGeometry(r2,r,l,n,1);g.applyMatrix4(new T.Matrix4().compose(A.add(B).multiplyScalar(.5),new T.Quaternion().setFromUnitVectors(V(0,1,0),d.divideScalar(l)),V(1,1,1)));return g};
const tube=(p,r,s=10,n=6)=>new T.TubeGeometry(new T.CatmullRomCurve3(p.map(q=>V(...q))),s,r,n);
const lathe=(p,n)=>new T.LatheGeometry(p.map(q=>new T.Vector2(...q)),n);
let sd=7;const R=(a=0,b=1)=>{sd=(sd*16807)%2147483647;return a+(b-a)*sd/2147483647};
// a shape pushed in and out by smooth lumps, for bags and heaps
const lump=(g,k,f,flat)=>{const p=g.attributes.position,a=R(0,9);for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),m=1+k*(Math.sin(x*f+a)+Math.sin(y*f*1.3+a*2)+Math.sin(z*f*1.1+a*3))/1.6;p.setXYZ(i,x*m,flat!==undefined?Math.max(flat,y*m):y*m,z*m)}g.computeVertexNormals();return g};
const O={};
// small offset dish on a bent pipe set in a lump of mortar
{const k=kit(),el=.21;const bowl=(r,d,n,s)=>{const p=[];for(let i=0;i<=s;i++)p.push([Math.max(.002,r*i/s),d*(i/s)*(i/s)]);return at(lathe(p,n),0,0,0,PI/2,0,0)};
 k.add(at(bowl(.45,.085,12,2),0,0,0,0,0,0,.94,1.03,1),0xcdc9bd,1,.62,.1,1).add(at(new T.TorusGeometry(.45,.011,3,12),0,0,.085,0,0,0,.94,1.03,1),0xb9b5a8,1,.6,.2,1);
 k.add(box(.15,.2,.09,0,-.05,-.05),0x8a8478,1,.7,.5).add(rod([0,-.12,-.06],[0,-.47,.05],.017,4),0x8a8478,1,.7,.4).add(rod([0,-.47,.05],[0,-.30,.56],.014,4),0x8a8478,1,.7,.4);
 k.add(cyl(.032,.026,.12,6,0,-.285,.53,PI/2-.3),0xd8d4c8,0,.5).move(0,0,.92,.06,-el);
 k.add(tube([[0,0,-.08],[0,.5,-.09],[0,.9,-.02]],.024,4,5),0x7d776b,1,.7,.5).add(cyl(.06,.2,.12,7,0,.05,-.08),0x8d8674,3,.95);O.dish=k.done()}
// two-metre mesh dish on a post, with its three-legged feed
{const k=kit(),p=[];for(let i=0;i<=5;i++)p.push([Math.max(.01,1.02*i/5),.34*(i/5)*(i/5)]);k.add(at(lathe(p,22),0,0,0,PI/2,0,0),0xc4bba2,1,.75,.1,1).add(at(new T.TorusGeometry(1.02,.02,4,22),0,0,.34),0xa59c86,1,.7,.2,1);
 for(let i=0;i<3;i++){const a=i*2.094+.5;k.add(rod([Math.cos(a)*.8,Math.sin(a)*.8,.21],[0,0,.86],.013,4),0x77715f,1,.7,.4)}k.add(cyl(.06,.06,.14,8,0,0,.86,PI/2),0x4a463d,1,.6,.2);
 for(let i=0;i<4;i++){const a=i*PI/2+.4;k.add(rod([Math.cos(a)*.62,Math.sin(a)*.62,.10],[0,0,-.12],.014,4),0x77715f,1,.7,.4)}k.add(box(.22,.26,.2,0,0,-.12),0x6d6758,1,.75,.4).move(0,0,1.62,.2,-.62);
 k.add(cyl(.055,.06,1.62,8,0,.78,-.02),0x6e5a48,1,.8,.4).add(box(.5,.07,.5,0,.035,-.02),0x8d8674,3,.95);O.dishL=k.done()}
// roof tank: ribbed plastic or galvanised drum on an angle-iron stand
{const k=kit(),p=[[.02,1.42],[.17,1.42],[.19,1.37],[.38,1.32],[.55,1.2]];for(let i=0;i<4;i++){const y=1.12-i*.28;p.push([.565,y],[.545,y-.06],[.545,y-.2])}p.push([.55,.02],[.52,0],[.01,0]);
 k.add(lathe(p.reverse(),14),0xffffff,9,.5,0,1).add(cyl(.2,.2,.05,10,0,1.44,0),0x8c8a84,9,.6,0,1).move(0,0,.62,0);
 for(const [x,z]of[[1,1],[1,-1],[-1,1],[-1,-1]])k.add(rod([x*.43,0,z*.43],[x*.41,.6,z*.41],.026,4),0x55483c,1,.8,.5);for(const s of[1,-1])k.add(box(.95,.05,.05,0,.59,s*.42),0x55483c,1,.8,.5).add(box(.05,.05,.95,s*.42,.59,0),0x55483c,1,.8,.5).add(rod([-.43,.08,s*.43],[.42,.52,s*.42],.014,4),0x55483c,1,.8,.5);
 k.add(box(.95,.03,.95,0,.61,0),0x6d5a44,2,.9).add(tube([[.5,.72,.1],[.66,.7,.1],[.68,.5,.12],[.68,.02,.15],[1.0,.03,.3]],.02,8,5),0x9a968c,1,.6,.3);O.tank=k.done()}
// market barrow after the painted carts of Al-Khayamiya: long bed, two spoked wheels, turned legs, handles, scales
{const k=kit();k.add(box(2.05,.07,1.06,0,.83,0),0x8b6a45,2,.85,0,2).add(box(2.12,.12,.06,0,.89,.53),0x9a7850,2,.85,0,2).add(box(2.12,.12,.06,0,.89,-.53),0x9a7850,2,.85,0,2).add(box(.06,.12,1.06,1.04,.89,0),0x9a7850,2,.85,0,2);
 k.add(box(1.7,.28,.05,.05,.66,.40),0x9c7a50,2,.85,0,2).add(box(1.7,.28,.05,.05,.66,-.40),0x9c7a50,2,.85,0,2).add(box(.05,.28,.8,.88,.66,0),0x9c7a50,2,.85,0,2).add(cyl(.035,.035,1.24,6,.16,.47,0,PI/2),0x4a3a2c,1,.8,.4);
 for(const s of[1,-1]){const z=s*.60;k.add(at(new T.TorusGeometry(.425,.042,5,22),.16,.47,z,0,0,0,1,1,.85),0xc79a35,2,.75).add(cyl(.085,.085,.16,8,.16,.47,z,PI/2),0x8f2f22,2,.7).add(cyl(.035,.035,.24,6,.16,.47,z+s*.03,PI/2),0x3a3430,1,.6,.5);
  for(let i=0;i<12;i++){const a=i*PI/6,c=Math.cos(a),q=Math.sin(a);k.add(rod([.16+c*.07,.47+q*.07,z],[.16+c*.40,.47+q*.40,z],.017,4,.02),i&1?0xe0d3ae:0xc79a35,2,.75)}
  k.add(rod([1.05,.80,s*.44],[1.5,.78,s*.44],.032,6),0x7a5a38,2,.8);k.add(lathe([[.045,0],[.045,.12],[.065,.16],[.04,.22],[.055,.34],[.04,.5],[.06,.56],[.045,.8]],7).translate(.86,0,s*.42),0xa8763a,2,.8,0,2)}
 // two heaps: a smooth mound underneath, whole fruit on top
 const heap=(x0,x1,h,t,r,n)=>{const cx=(x0+x1)/2,w=(x1-x0)/2,H=(x,z)=>.865+h*Math.pow(Math.max(0,1-Math.pow(Math.abs(x),2.4)),.55)*Math.pow(Math.max(0,1-Math.pow(Math.abs(z),2.4)),.55),g=new T.PlaneGeometry(2,2,8,8).rotateX(-PI/2),p=g.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),z=p.getZ(i);p.setXYZ(i,cx+x*w,H(x,z)-r*.3,z*.48)}g.computeVertexNormals();k.add(g,0x8c8c8c,4,.6,0,t);
  const nx=Math.round(w*2/(r*1.9)),nz=Math.round(.96/(r*1.9));for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){const x=(i+.5+(j&1)*.5)/nx*2-1+R(-.03,.03),z=(j+.5)/nz*2-1+R(-.03,.03);if(Math.abs(x)>.97||Math.abs(z)>.97)continue;const v=R(.72,1.1)*200|0;k.add(at(new T.SphereGeometry(r*R(.9,1.06),6,3,R(0,1),2*PI,0,1.9),cx+x*w,H(x,z)+R(-.01,.006),z*.48,R(-.4,.4),0,R(-.4,.4)),v<<16|v<<8|v,4,.5,0,t)}};
 heap(-1.0,.02,.27,1,.047,0);heap(.06,.72,.16,3,.04,0);
 k.add(box(.2,.12,.18,.89,.95,.05),0xd8d6cc,0,.45,.1).add(rod([.89,1,-.17],[.89,1.09,-.0],.01,4),0x6a6a66,1,.4,.7).add(box(.03,.03,.5,.89,1.10,.05),0x8a8a86,1,.4,.7);for(const s of[1,-1])k.add(at(lathe([[.01,0],[.09,.01],[.125,.05]],10),.89,1.12,.05+s*.23),0xb4b4b0,1,.35,.85);
 k.add(rod([-.45,1.05,.1],[-.42,1.45,.12],.007,3),0x7a5a38,2,.9).add(box(.17,.12,.006,-.42,1.45,.125,0,.2,.05),0xe8e2cc,10,.9);O.cart=k.done()}
// faded market umbrella that stands beside a cart
{const k=kit(),n=8,p=[],ix=[];for(let i=0;i<=n*2;i++){const a=i*PI/n,e=i&1?.955:1;for(let j=0;j<4;j++){const t=j/3;p.push(Math.cos(a)*1.15*t*(j===3?e:1),2.52-.42*Math.pow(t,1.35)+(j===3&&(i&1)?.02:0),Math.sin(a)*1.15*t*(j===3?e:1))}if(i<n*2)for(let j=0;j<3;j++){const q=i*4+j;ix.push(q,q+4,q+1,q+1,q+4,q+5)}}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(p.length/3*2),2));g.setIndex(ix);g.computeVertexNormals();k.add(g,0xffffff,5,.9,0,1);const v=new T.CylinderGeometry(1.13,1.15,.14,16,1,true);k.add(at(v,0,2.05,0),0xe8e8e8,5,.9,0,1);
 k.add(rod([0,0,0],[0,2.55,0],.02,5),0x8a8478,1,.6,.4).add(cyl(.2,.23,.14,9,0,.07,0),0x8d8674,3,.95);for(let i=0;i<8;i++){const a=i*PI/4;k.add(rod([0,2.2,0],[Math.cos(a)*.62,2.31,Math.sin(a)*.62],.006,3),0x8a8478,1,.6,.4)}O.umb=k.done()}
// palm-rib crates, two of them stacked, with something round inside
{const k=kit();const crate=(x,y,z,a,t)=>{const f=k.n;for(const s of[1,-1]){for(let i=0;i<3;i++)k.add(box(.56,.034,.016,0,.035+i*.105,s*.18),0xb79561,2,.85);for(let i=0;i<5;i++)k.add(box(.022,.29,.022,-.26+i*.13,.145,s*.166),0xa9854f,2,.85);for(let i=0;i<3;i++)k.add(box(.016,.034,.36,s*.28,.05+i*.1,0),0xb79561,2,.85)}k.add(box(.54,.02,.34,0,.02,0),0x8d6d42,2,.9);
  for(let i=0;i<5;i++)for(let j=0;j<3;j++){const v=R(.7,1.1)*200|0;k.add(at(new T.SphereGeometry(.06,6,3,0,2*PI,0,1.6),-.21+i*.105+R(-.01,.01),.225+R(-.015,.025),-.11+j*.11+R(-.01,.01)),v<<16|v<<8|v,4,.5,0,t)}k.add(box(.52,.02,.32,0,.21,0),0x777777,4,.7,0,t);k.move(f,x,y,z,0,a,0)};
 crate(0,0,0,.05,1);crate(.03,.30,-.02,-.08,2);crate(.62,0,.04,.2,3);O.crate=k.done()}
// little commuter motorcycle with a delivery box, on its side stand
{const k=kit(),wheel=(z,r,w)=>{k.add(at(new T.TorusGeometry(r-w,w,6,18),0,r,z,0,PI/2,0),0x171614,8,.92).add(at(new T.TorusGeometry(r-w*2.1,.013,4,18),0,r,z,0,PI/2,0),0x9a9a96,1,.4,.8).add(cyl(.05,.05,.13,8,0,r,z,0,PI/2),0x77756f,1,.5,.7);for(let i=0;i<9;i++){const a=i*.698;k.add(rod([(i&1?.03:-.03),r,z],[0,r+Math.sin(a)*(r-w*2),z+Math.cos(a)*(r-w*2)],.0045,3),0x9a9a96,1,.4,.8)}},fend=(z,r,a0,a1,c,t)=>{const p=[];for(let i=0;i<=7;i++){const a=a0+(a1-a0)*i/7;p.push([Math.cos(a)*r,Math.sin(a)*r])}for(let i=0;i<7;i++){const a=(p[i][0]+p[i+1][0])/2,b=(p[i][1]+p[i+1][1])/2;k.add(box(.115,.012,Math.hypot(p[i+1][0]-p[i][0],p[i+1][1]-p[i][1])+.012,0,.29+b,z+a,-Math.atan2(p[i+1][1]-p[i][1],p[i+1][0]-p[i][0])),c,0,.4,.1,t)}};
 wheel(.62,.29,.042);wheel(-.62,.29,.05);fend(.62,.325,.35,2.6,0xdddddd,1);fend(-.62,.345,.5,2.7,0x1c1b1a,0);
 for(const s of[1,-1]){k.add(rod([s*.075,.29,.62],[s*.075,.86,.40],.017,5),0xa8a8a2,1,.35,.8).add(rod([s*.09,.29,-.62],[s*.09,.62,-.50],.022,6),0x2a2a28,1,.5,.5).add(rod([s*.075,.29,-.62],[s*.075,.36,-.12],.015,4),0x222220,1,.6,.4).add(rod([s*.12,.31,-.02],[s*.23,.31,-.02],.014,4),0x222220,8,.8).add(tube([[s*.04,.98,.36],[s*.2,1.03,.32],[s*.36,1.0,.20]],.012,5,4),0x2a2a28,1,.5,.5).add(rod([s*.27,1.02,.27],[s*.38,.995,.18],.019,5),0x161514,8,.9).add(rod([s*.22,1.02,.3],[s*.27,1.19,.27],.005,3),0x2a2a28,1,.5,.5).add(ball(.05,8,5,s*.28,1.22,.26,1.15,.8,.25),0x2a2c2e,0,.12,.6).add(ball(.022,6,4,s*.17,.88,.40),0xd87a18,0,.3)}
 k.add(tube([[0,.86,.38],[0,.62,.22],[0,.36,.16]],.02,6,5),0x1d1c1b,1,.6,.4).add(tube([[0,.84,.34],[0,.74,.0],[0,.70,-.5]],.02,6,5),0x1d1c1b,1,.6,.4).add(rod([0,.36,.16],[0,.36,-.16],.025,5),0x1d1c1b,1,.6,.4);
 k.add(box(.17,.2,.26,0,.40,-.02),0x6b6963,1,.55,.6).add(cyl(.075,.075,.2,9,0,.55,.08,-.5),0x7c7a74,1,.5,.6).add(cyl(.09,.09,.045,9,0,.55,.08,-.5),0x4c4a46,1,.55,.6).add(cyl(.095,.095,.19,10,0,.41,-.02,0,PI/2),0x77756f,1,.45,.7);
 k.add(at(ball(.17,12,8,0,0,0,.68,.6,1.35),0,.80,.12,-.08),0xffffff,0,.25,.2,1).add(at(new T.CapsuleGeometry(.1,.42,3,8),0,.80,-.32,PI/2-.03,0,0,1.15,1,.5),0x1b1a19,8,.75).add(box(.20,.13,.26,0,.68,-.30),0xffffff,0,.35,.1,1);
 k.add(cyl(.085,.075,.09,10,0,.89,.47,PI/2),0x2a2a28,0,.4,.3).add(at(new T.CircleGeometry(.075,10),0,.89,.517),0xd8d8d0,0,.1,.4).add(box(.13,.05,.04,0,.71,-.70),0xa01410,0,.2).add(box(.16,.11,.008,0,.56,-.80,.25),0xc9c7bd,0,.6);
 k.add(tube([[.1,.42,.12],[.13,.25,.02],[.14,.24,-.3]],.017,7,5),0x8f8d88,1,.35,.8).add(rod([.14,.24,-.28],[.15,.33,-.84],.04,7,.034),0x8f8d88,1,.4,.7).add(rod([-.09,.33,-.02],[-.26,.0,.02],.011,4),0x222220,1,.6,.4);
 k.add(box(.34,.025,.42,0,.86,-.72),0x2a2a28,1,.6,.4).add(box(.44,.42,.46,0,1.09,-.74),0xffffff,0,.6,0,2).add(box(.46,.035,.48,0,1.31,-.74),0xdadada,0,.6,0,2).add(box(.05,.05,.02,0,1.27,-.985),0x8f8d88,1,.4,.7);
 k.move(0,.05,0,0,0,0,-.13);O.moto=k.done()}
// step-through scooter with a round steel body
{const k=kit();for(const [z,r]of[[.62,.215],[-.56,.215]]){k.add(at(new T.TorusGeometry(r-.052,.052,7,16),0,r,z,0,PI/2,0),0x171614,8,.92).add(cyl(.115,.115,.07,10,0,r,z,0,PI/2),0x9a9a96,1,.45,.6)}
 const sh=(p,w,t=.012)=>{for(let i=1;i<p.length;i++){const a=p[i-1],b=p[i],l=Math.hypot(b[0]-a[0],b[1]-a[1]);k.add(box((w[i]+w[i-1])/2,t,l+.012,0,(a[1]+b[1])/2,(a[0]+b[0])/2,-Math.atan2(b[1]-a[1],b[0]-a[0])),0xffffff,0,.28,.15,1)}};
 sh([[.36,.90],[.385,.74],[.40,.56],[.37,.40],[.27,.285],[.08,.265],[-.17,.27]],[.30,.42,.47,.45,.40,.38,.36],.022);
 k.add(at(ball(.23,14,9,0,0,0,.80,.92,1.62),0,.50,-.44),0xffffff,0,.28,.15,1);for(const s of[1,-1])k.add(at(ball(.15,10,7,0,0,0,.55,.85,1.55),s*.165,.42,-.50),0xffffff,0,.28,.15,1);
 k.add(at(new T.CapsuleGeometry(.115,.40,3,9),0,.755,-.36,PI/2,0,0,1.1,1,.52),0x2b1d14,8,.6);
 {const p=[];for(let i=0;i<=6;i++){const a=.25+i*.4;p.push([.62+Math.cos(a)*.265,.235+Math.sin(a)*.235])}for(let i=0;i<6;i++){const a=p[i],b=p[i+1];k.add(box(.15,.014,Math.hypot(b[0]-a[0],b[1]-a[1])+.015,0,(a[1]+b[1])/2,(a[0]+b[0])/2,-Math.atan2(b[1]-a[1],b[0]-a[0])),0xffffff,0,.28,.15,1)}}
 k.add(rod([0,.42,.56],[0,.96,.37],.035,7),0xffffff,0,.3,.1,1).add(ball(.10,10,7,0,.99,.36,1.1,.85,1.15),0xffffff,0,.28,.15,1).add(at(new T.CircleGeometry(.06,10),0,1.0,.478),0xdcdcd4,0,.1,.4).add(rod([.06,.215,.62],[.06,.45,.55],.018,5),0x8f8d88,1,.45,.6);
 for(const s of[1,-1])k.add(rod([s*.08,1.0,.35],[s*.33,1.02,.26],.014,5),0x8f8d88,1,.4,.7).add(rod([s*.24,1.015,.29],[s*.35,1.022,.25],.021,6),0x1b1a19,8,.85).add(rod([s*.2,1.02,.30],[s*.26,1.2,.27],.005,3),0x8f8d88,1,.4,.7).add(ball(.052,8,5,s*.27,1.225,.265,1,1,.22),0x2a2c2e,0,.12,.6);
 k.add(box(.09,.05,.03,0,.60,-.80),0xa01410,0,.2).add(box(.17,.12,.008,0,.44,-.835,.15),0xc9c7bd,0,.6).add(rod([.15,.17,-.3],[.17,.2,-.72],.035,7),0x55534e,1,.5,.6).add(rod([-.1,.27,-.05],[-.21,0,-.0],.011,4),0x222220,1,.6,.4).add(box(.24,.02,.26,0,.77,-.74),0x8f8d88,1,.4,.7).add(tube([[.12,.77,-.62],[.13,.86,-.86],[-.13,.86,-.86],[-.12,.77,-.62]],.009,9,4),0x8f8d88,1,.4,.7);
 k.move(0,.04,0,0,0,0,-.12);O.scoot=k.done()}
// one tied rubbish bag; piles and the skip's load are made of these
const sack=(k,x,y,z,r,hex,t=0)=>{const f=k.n,g=lump(ball(r,9,7,0,0,0,1,.86,1),.10,7/r*.35,-r*.62);k.add(g,hex,6,.34,0,t).add(at(new T.ConeGeometry(r*.24,r*.42,6),0,r*.94,0,R(-.3,.3),0,R(-.3,.3)),hex,6,.34,0,t);k.move(f,x,y+r*.62,z,R(-.35,.35),R(0,6),R(-.35,.35))};
const carton=(k,x,y,z,w,h,d,ry,rx=0)=>{const f=k.n;k.add(box(w,.012,d,0,.006,0),0x9a7448,10,.95);for(const s of[1,-1])k.add(box(w,h,.012,0,h/2,s*d/2),0xa87f50,10,.95).add(box(.012,h,d,s*w/2,h/2,0),0x9c764a,10,.95).add(box(w,.01,d*.45,0,h+.0,s*d*.72,s*.5),0xb08a5c,10,.95);k.move(f,x,y,z,rx,ry,0)};
{const k=kit();sack(k,-.42,0,.05,.27,0x17171a);sack(k,.05,0,.16,.24,0x24262a);sack(k,.36,0,-.12,.28,0x141416);sack(k,-.12,0,-.2,.25,0xffffff,1);sack(k,-.18,.27,-.0,.22,0x1b1b1e);sack(k,.2,.29,.0,.20,0xffffff,2);sack(k,.68,0,.1,.17,0xffffff,1);carton(k,-.78,0,-.05,.38,.3,.3,.4);carton(k,.42,.02,.34,.3,.2,.24,.9,.5);k.add(box(.5,.03,.36,-.5,.06,.36,.15,.3,.08),0xa87f50,10,.95);O.bags=k.done()}
// steel skip, dented, rusting and too full
{const k=kit(),a=.78,b=.5,A=.92,B=.62,h=1.12,y0=.2,q=(p,hex=0xffffff)=>{const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p.flat(),3));g.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(8),2));g.setIndex([0,1,2,0,2,3]);g.computeVertexNormals();k.add(g,hex,1,.7,.2,1)};
 q([[-a,y0,b],[a,y0,b],[A,h,B],[-A,h,B]]);q([[a,y0,-b],[-a,y0,-b],[-A,h,-B],[A,h,-B]]);q([[a,y0,b],[a,y0,-b],[A,h,-B],[A,h,B]]);q([[-a,y0,-b],[-a,y0,b],[-A,h,B],[-A,h,-B]]);q([[-a,y0,-b],[a,y0,-b],[a,y0,b],[-a,y0,b]]);
 for(const s of[1,-1]){k.add(box(1.92,.06,.07,0,h,s*(B+.01)),0xe0e0e0,1,.7,.2,1).add(box(.07,.06,1.3,s*(A+.01),h,0),0xe0e0e0,1,.7,.2,1).add(cyl(.035,.035,.22,7,s*(A+.1),.86,0,0,PI/2),0x55483c,1,.7,.5);for(let i=0;i<4;i++){const x=-.62+i*.413;k.add(rod([x*1.0,y0,s*b],[x*1.17,h,s*B],.028,4),0xd0d0d0,1,.7,.2,1)}for(const x of[-.55,.55])k.add(cyl(.095,.095,.06,9,x,.1,s*.36,0,PI/2),0x1b1a19,8,.9).add(box(.05,.12,.11,x+.05,.17,s*.36),0x55483c,1,.7,.5)}
 k.add(at(lump(ball(1,12,6,0,0,0),.10,5),0,.98,0,0,0,0,.84,.24,.55),0x57503f,10,.95);sack(k,-.5,1.03,.1,.27,0x17171a);sack(k,.02,1.06,-.12,.28,0x202226);sack(k,.5,1.02,.12,.26,0xffffff,2);sack(k,.16,1.02,.32,.2,0xe4e2da);sack(k,-.2,1.33,.02,.21,0x18181b);sack(k,.62,1.0,-.25,.2,0x1f4f8a);carton(k,-.62,1.12,-.22,.4,.26,.3,.7,.6);k.add(box(.9,.03,.12,.5,1.32,-.3,.2,.5,.35),0x7a5a38,2,.9);sack(k,1.18,0,.25,.25,0x17171a);sack(k,-1.2,0,.12,.22,0xffffff,2);O.skip=k.done()}
// wheeled plastic bin with its lid propped by the rubbish
{const k=kit();k.add(at(new T.CylinderGeometry(.40,.30,.86,4,1),0,.55,0,0,PI/4,0,1,1,1.12),0xffffff,0,.55,0,1).add(box(.62,.05,.70,0,.98,0),0xd0d0d0,0,.55,0,1).add(box(.60,.05,.70,0,1.17,-.19,.62),0xc4c4c4,0,.55,0,1).add(cyl(.022,.022,.5,6,0,.97,-.40,0,PI/2),0xb0b0b0,0,.55,0,1);for(const s of[1,-1])k.add(cyl(.1,.1,.05,10,s*.27,.1,-.26,0,PI/2),0x1b1a19,8,.9);sack(k,-.08,.98,.1,.2,0x17171a);sack(k,.15,.96,.16,.15,0xe4e2da);sack(k,.46,0,.12,.2,0x1a1a1d);O.bin=k.done()}
// tapered steel pole with crossarm, insulators, meter box and spare cable
{const k=kit();k.add(cyl(.06,.115,7.9,9,0,3.95,0),0x77776f,1,.7,.35).add(box(1.5,.08,.08,0,7.25,.09),0x57534a,1,.75,.4).add(box(1.0,.07,.07,0,6.6,.09),0x57534a,1,.75,.4).add(rod([0,6.95,.09],[.42,7.23,.09],.012,4),0x57534a,1,.75,.4).add(rod([0,6.95,.09],[-.42,7.23,.09],.012,4),0x57534a,1,.75,.4);for(const x of[-.68,-.3,.3,.68])k.add(lathe([[.0,.15],[.03,.14],[.045,.1],[.03,.08],[.05,.05],[.02,.03],[.012,-.03]].reverse(),7).translate(x,7.31,.09),0x5a3524,0,.25);
 k.add(box(.34,.5,.2,0,1.75,.17),0x8d8f88,1,.65,.3).add(box(.3,.45,.01,0,1.75,.275),0x7c7e77,1,.6,.3).add(tube([[.06,1.98,.1],[.1,3.2,.07],[.07,4.8,.06],[.08,6.5,.05]],.022,8,5),0x1c1b1a,8,.8).add(tube([[-.08,2.0,.08],[-.07,3.6,.08],[-.1,5.6,.05],[-.05,7.1,.05]],.015,8,4),0x24221f,8,.8);
 for(let i=0;i<4;i++)k.add(at(new T.TorusGeometry(.19+i*.013,.011,4,14),0,5.35+(i%2)*.03,.10+i*.017,.1*i,0,.3*i),0x1a1918,8,.8);k.add(box(.17,.17,.12,.0,6.1,.12),0x3a3936,0,.6).add(cyl(.17,.2,.1,9,0,.04,0),0x8d8674,3,.95);O.pole=k.done()}
// stair box that opens on to the roof: door, small window, slab
{const k=kit();k.add(box(2.5,2.95,3.3,0,1.475,0),0xffffff,11,.95,0,1).add(box(2.8,.16,3.6,0,3.03,0),0x8d8674,3,.95).add(box(.96,2.06,.03,-.35,1.05,1.655),0x2a2622,0,.8).add(box(.80,1.96,.03,-.32,1.02,1.67,0,-.0),0xffffff,2,.8,0,2).add(box(.55,.45,.03,.8,2.0,1.655),0x16150f,0,.4).add(box(1.1,.07,.10,-.35,2.13,1.69),0x8d8674,3,.95).add(box(.62,.06,.09,.8,1.75,1.69),0x8d8674,3,.95).add(rod([-1.27,.1,.9],[-1.27,2.95,.9],.045,5),0x8a8478,1,.7,.3);O.stair=k.done()}
// what ends up on every roof: boards, sheet iron, pipes, blocks, a dead tyre and a drum
{const k=kit();for(let i=0;i<7;i++)k.add(box(R(1.1,2.1),.03,R(.09,.16),R(-.3,.3),.05+i*.045,R(-.35,.35),R(-.06,.06),R(-.5,.5),R(-.05,.05)),i&1?0x7a6246:0x9a7d58,2,.9);k.add(box(1.5,.02,.8,.5,.42,-.1,.1,.4,-.14),0xa9a59a,1,.8,.3).add(box(1.2,.02,.7,-.7,.2,.5,-.2,1.2,.16),0x8d8577,1,.8,.3);
 for(let i=0;i<4;i++)k.add(rod([-1.1+i*.1,.06+i*.05,-.7],[1.2,.07+i*.09,-.5+i*.1],.022,5),0x7d776b,1,.8,.4);for(let i=0;i<9;i++)k.add(box(.24,.11,.12,R(-1.4,-.7),.055+(i%3)*.10,R(-.6,.3),R(-.3,.3),R(0,3),R(-.3,.3)),0x9a5f40,3,.95);
 k.add(at(new T.TorusGeometry(.24,.075,6,12),1.2,.08,.55,PI/2-.1),0x1b1a19,8,.9).add(cyl(.28,.28,.85,10,-1.35,.43,.65),0xffffff,1,.75,.3,1).add(at(lump(ball(.5,9,5,0,0,0),.12,7,-.1),.2,.05,.75,0,0,0,1.2,.5,.8),0x8f8571,3,.95);O.scrap=k.done()}
// pigeon loft: a slatted timber cabin on legs
{const k=kit();for(const x of[-1,1])for(const z of[-.8,.8])k.add(rod([x,0,z],[x*.97,3.7,z*.97],.055,4),0x6b5238,2,.9);for(const [y,h]of[[1.3,1.2],[2.6,1.05]]){for(let i=0;i<11;i++){const x=-.98+i*.196;k.add(box(.13,h,.025,x,y+h/2,.84),i%3?0xffffff:0xc8c8c8,2,.85,0,i%4===1?2:1).add(box(.13,h,.025,x,y+h/2,-.84),0xd8d8d8,2,.85,0,1)}for(let i=0;i<8;i++){const z=-.74+i*.21;for(const s of[1,-1])k.add(box(.025,h,.14,s*1.03,y+h/2,z),i%3?0xe8e8e8:0xc0c0c0,2,.85,0,i%4===2?2:1)}k.add(box(2.5,.06,2.1,0,y,0),0x7a6246,2,.9)}
 k.add(box(2.4,.05,2.0,0,3.75,0,.06),0x8d8577,1,.8,.3).add(rod([1.3,0,1.1],[1.2,1.35,.95],.025,4),0x6b5238,2,.9).add(rod([.9,0,1.1],[.85,1.35,.95],.025,4),0x6b5238,2,.9);for(let i=1;i<5;i++)k.add(box(.44,.03,.03,1.07,i*.27,1.09-i*.03),0x6b5238,2,.9);O.loft=k.done()}
// a wall somebody started: raw brick in steps, with the leftover bricks
{const k=kit();for(let i=0;i<5;i++)k.add(box(.62,1.5-i*.22+R(-.05,.05),.12,-1.24+i*.61,(1.5-i*.22)/2,0),0xffffff,11,.95,0,1);k.add(box(.12,1.35,1.4,-1.5,.675,.7),0xffffff,11,.95,0,1).add(box(.3,1.75,.3,-1.5,.875,0),0x8d8674,3,.95);for(const [a,c]of[[-.1,-.1],[.1,-.1],[-.1,.1],[.1,.1]])k.add(rod([-1.5+a,1.7,c],[-1.5+a*1.5+R(-.1,.1),2.7+R(-.2,.2),c*1.6],.009,3),0x5a3322,1,.9,.3);for(let i=0;i<10;i++)k.add(box(.24,.10,.12,R(.6,1.4),.05+(i%2)*.1,R(.25,.8),0,R(0,3),0),0x9a5f40,3,.95);O.hwall=k.done()}
// washing line between two posts on the roof
{const k=kit();for(const s of[1,-1])k.add(rod([s*1.9,0,0],[s*1.93,1.85,0],.028,5),0x77715f,1,.8,.3).add(cyl(.13,.15,.12,7,s*1.9,.06,0),0x8d8674,3,.95);k.add(tube([[-1.92,1.8,0],[0,1.66,0],[1.92,1.8,0]],.006,6,3),0x4a463d,8,.8);const cl=[[.55,.75,1],[.42,.62,2],[.8,1.05,0,0xcfcabb],[.4,.5,3],[.5,.8,1],[.38,.7,0,0x24303f]];let x=-1.65;for(const [a,h,t,c]of cl){const g=new T.PlaneGeometry(a,h,3,3),q=g.attributes.position;for(let i=0;i<q.count;i++)q.setZ(i,Math.sin(q.getX(i)*13+h*9)*.03*(1-q.getY(i)/h)+R(-.008,.008));g.computeVertexNormals();k.add(at(g,x+a/2,1.70-h/2,0),c||0xffffff,10,.95,0,t);x+=a+.06}O.wash=k.done()}
// four kerb stones, 1 unit long in all; aP numbers the stone
{const p=[],n=[],a=[],prof=[[-.05,-.02],[.125,0],[.15,.028],[.15,.19],[-.05,.20]];const Q=(A,B,D,E,s)=>{const u=V(...B).sub(V(...A)),v=V(...E).sub(V(...A)),m=u.cross(v).normalize();for(const q of[A,B,D,A,D,E]){p.push(...q);n.push(m.x,m.y,m.z);a.push(s)}};
 for(let s=0;s<4;s++){const x0=-.5+s*.25+.003,w=.244,P=(i,j)=>[x0+w*i/3,prof[j][0],prof[j][1]];for(let i=0;i<3;i++)for(let j=0;j<3;j++){const J=j<2?j:3;const K=j<2?j+1:4;if(j===2){Q([x0+w*i/3,.15,.028],[x0+w*i/3,.15,.19],[x0+w*(i+1)/3,.15,.19],[x0+w*(i+1)/3,.15,.028],s)}else Q(P(i,J),P(i,K),P(i+1,K),P(i+1,J),s)}
  for(let i=0;i<3;i++)Q(P(i,3),P(i,4),P(i+1,4),P(i+1,3),s);for(const [i,f]of[[0,0],[3,1]]){const A=[x0+w*i/3,-.05,-.02],B=[A[0],.15,.028],D=[A[0],.15,.19],F=[A[0],-.05,.2];f?Q(A,B,D,F,s):Q(A,F,D,B,s)}}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('normal',new T.Float32BufferAttribute(n,3));g.setAttribute('aP',new T.Float32BufferAttribute(a,1));O.kerb=g}
// a cable: x runs along it, y and z are the round section
{const g=new T.CylinderGeometry(1,1,1,3,14,true);g.rotateZ(-PI/2).translate(.5,0,0);g.deleteAttribute('uv');O.wire=g;const b=new T.PlaneGeometry(1,1);b.deleteAttribute('uv');O.bill=b}
vendorModels(O,{T,kit,at,box,ball,cyl,rod,tube,lathe,R,sack,carton,phone});
return O}

// ---- surfaces: one program for every prop, one each for cables, kerbs and paper
export function materials(w){const {T,U,shade}=w,std=o=>new T.MeshStandardMaterial(o);
const IN='attribute vec3 iA,iB,iC;attribute vec4 iM;uniform vec3 uDet;varying vec4 vM;varying vec3 vK,vO;\n',FD='float fd=1.-smoothstep(iM.z*.72,iM.z,distance(PP,uDet.xy));',WP='vP=(instanceMatrix*vec4(transformed,1.)).xyz;',VI='varying vec4 vM;varying vec3 vK,vO;\n';
const prop=shade(std({side:T.DoubleSide}),IN+'attribute vec4 aC,aQ;varying vec3 vQ;\n','vO=position;vM=iM;vQ=aQ.xyz;{vec3 b=aC.rgb*aC.rgb;float t=aC.a*5.1;vK=t<.5?b:t<1.5?b*iA:t<2.5?b*iB:b*iC;}'+FD.replace('PP','instanceMatrix[3].xz')+'transformed*=fd;'+WP,VI+'varying vec3 vQ;\n',
`{float k=floor(vQ.z*25.5+.5),sd=vM.x*61.;vec3 c=vK,nw=inverseTransformDirection(normalize(vNormal),viewMatrix);float fw=length(fwidth(vP)),n1=ns(vO.xy*6.+vO.z*5.+sd),n2=ns(vec2(vO.x+vO.z*.7,vO.y)*23.+sd),up=gl_FrontFacing?nw.y:-nw.y,dust=vM.w;gR=vQ.x;gM=vQ.y;
 if(k<.5){c*=.84+.22*n1;float sc=smoothstep(.80,.88,n2*.55+n1*.45);c=mix(c,c*.5+.10,sc*.6);gR=mix(gR,.75,sc);}
 else if(k<1.5){float st=ns(vec2((vO.x+vO.z)*17.+sd,vO.y*2.1)),ru=smoothstep(.80-vM.y*.42,.90-vM.y*.36,n1*.5+n2*.25+st*.25);c=mix(c*(.80+.30*n1),mix(vec3(.21,.085,.03),vec3(.085,.036,.02),n2),ru);c*=1.-.22*smoothstep(.55,.9,st);gR=mix(gR,.94,ru);gM*=1.-ru;}
 else if(k<2.5){float g=ns(vec2(dot(vO,vec3(2.6,2.2,2.4)),dot(vO,vec3(3.,83.,61.)))+sd),g2=ns(vec2(dot(vO,vec3(1.9,2.7,2.1)),dot(vO,vec3(2.,37.,29.)))-sd);c*=mix(1.,.62+.62*g,1.-smoothstep(.02,.09,fw));float w=smoothstep(.50,.74,g2*.5+n1*.5);c=mix(c,vec3(.235,.165,.105)*(.7+.5*g),w*.85);gR=.88;}
 else if(k<3.5){c*=tx2(vP.xz+vP.yy,2.,2.)*(.75+.4*n1);}
 else if(k<4.5){c*=.86+.26*n2;gR=.48;dust*=.35;}
 else if(k<5.5){float sg=floor(fract(atan(vO.z,vO.x)/6.2831853+1.)*8.),s=step(.5,fract(sg*.5));c=mix(c,mix(vec3(.60,.56,.47),c,step(.62,fract(vM.x*7.3))),s);c*=.74+.34*n1;c=mix(c,vec3(dot(c,vec3(.33))),.18);gR=.95;if(!gl_FrontFacing)c*=.62;}
 else if(k<6.5){vec3 q=vO*vec3(11.,8.,11.)+sd;float a=ns(q.xy+q.z),b=ns(vec2(atan(vO.x,vO.z)*3.,vO.y*7.)+sd),h=(abs(a-.5)+abs(b-.5))*.05*(1.-smoothstep(.004,.03,fw));gD+=vec2(dFdx(h),dFdy(h));c*=.75+.5*a;gR=.40+.2*b;gM=0.;dust*=.7;}
 else if(k<8.5){c*=.75+.4*n1;}
 else if(k<9.5){float rb=1.;if(vM.y>.5){c=vec3(.50,.51,.50)*(.72+.42*n1);float ru=smoothstep(.62,.82,ns(vec2((vO.x+vO.z)*9.+sd,vO.y*1.4))*.6+n2*.4);c=mix(c,vec3(.20,.085,.035),ru*.8);gR=mix(.42,.92,ru);gM=.75*(1.-ru);}else c=mix(c,vec3(dot(c,vec3(.33)))*1.1,.12+.25*n1)*(.86+.2*n1);float st=ns(vec2(atan(vO.x,vO.z)*9.,vO.y*.7)+sd);c*=1.-.35*smoothstep(.6,.85,st);}
 else if(k<10.5)c*=.72+.4*n1;
 else if(k>11.5){float q=fract(sd*.137);c=(q<.4?c:q<.7?c.brg:c.gbr)*(.78+.32*n1);c=mix(vec3(dot(c,vec3(.33))),c,.86);}
 else{vec2 q=vec2(vO.x+vO.z,vO.y);vec3 pl=c*tx2(q+sd,0.,3.1),br=sf(q/1.07+sd,1.).rgb*(.72+.4*n1);float bare=vM.y>.5?1.:smoothstep(.60,.68,ns(q*.6+sd)*.7+n2*.3);c=mix(pl,br,bare)*(.78+.3*n1);c*=1.-.3*smoothstep(.55,.9,ns(vec2(q.x*4.+sd,q.y*.4)));gR=.95;}
 float du=clamp(smoothstep(.25,.95,up)*(.35+.5*n1),0.,1.)*dust;c=mix(c,vec3(.335,.285,.21),du);gR=mix(gR,.95,du);gM*=1.-du;diffuseColor.rgb=c;}`,'if(vQ.z>.26&&vQ.z<.29)totalEmissiveRadiance+=vec3(1.,.70,.38)*uNight*5.;');
const wire=shade(std({roughness:.8}),IN,'vM=iM;vO=position;vK=iC;{vec3 d=iB-iA;float t=position.x,k=4.*t*(1.-t);'+FD.replace('PP','(iA.xz+iB.xz)*.5')+`vec3 p=iA+d*t;p.y-=iM.x*k;vec3 tg=normalize(d-vec3(0.,iM.x*4.*(1.-2.*t),0.)),u=normalize(cross(tg,abs(tg.y)>.9?vec3(1.,0.,0.):vec3(0.,1.,0.))),v=cross(u,tg);float wy=fract(iM.w*91.7);p+=u*(sin(uTime*(.6+wy)+wy*40.)*.016+sin(t*9.+wy*50.)*.05)*k*(.4+iM.x);float r=max(iM.y,distance(cameraPosition,p)*.00055)*fd;transformed=p+(u*position.y+v*position.z)*r;vNormal=normalize((viewMatrix*vec4(u*position.y+v*position.z,0.)).xyz);vP=transformed;}`,VI,'diffuseColor.rgb=mix(vK,vec3(.20,.17,.13),.12);');
const kerb=shade(std({}),IN+'attribute float aP;varying float vS;\n','vO=position;vM=iM;vS=aP;{float h=fract(sin(iM.x*91.7+aP*47.31)*4375.5),h2=fract(sin(iM.x*37.1+aP*13.7)*917.3),br=iA.x,e=(position.x+.5-aP*.25)*4.;'+FD.replace('PP','instanceMatrix[3].xz')+`float y=position.y;if(y>0.){float cr=fract(sin(dot(position.xz,vec2(71.3,29.7))+iM.x*53.)*631.7);if(h<br*.34)y*=.10+.34*cr;else if(h<br)y*=1.-smoothstep(.62,.34,h2>.5?e:1.-e)*(.42+.5*cr);y+=(h2-.5)*.022;}transformed.y=y*fd;transformed.z+=(fract(h*17.)-.5)*.035*(1.+br*2.)+(h2-.5)*(e-.5)*.05*br;}vK=iB;`+WP,VI+'varying float vS;\n',
`vec2 q=vec2(vO.x*vM.w,vO.z+vO.y);vec3 nw=inverseTransformDirection(normalize(vNormal),viewMatrix);float n1=ns(vP.xz*3.1+vP.y*4.),n2=ns(vP.xz*13.+vP.y*17.),n3=ns(vP.xz*41.+vP.y*37.);vec3 st=vec3(.29,.265,.228)*tx2(vP.xz+vP.yy*1.7,2.,1.6)*(.62+.42*n1+.26*n2)*(.84+.32*fract(sin(vM.x*37.+vS*5.3)*91.7));
 if(vM.y>.5){float od=mod(vS+floor(fract(vM.x*7.)*2.),2.);vec3 p=od<.5?vec3(.028,.028,.03):vec3(.60,.58,.52);float w=smoothstep(.40,.56,n1*.34+n2*.36+n3*.30+(nw.y>.6?-.03:.04));st=mix(st,p*(.8+.3*n2),w);}
 st=mix(st,vec3(.31,.265,.2),smoothstep(.085,.0,vO.y+.03*n2)*.75+.42*n1*step(.5,nw.y));st*=1.-.5*smoothstep(.006,.0,abs(fract(vO.x*4.+.5)-.5)*.25*vM.w);diffuseColor.rgb=st;gR=.92;`);
U.uPost={value:(()=>{const t=new T.DataTexture(new Uint8Array([190,180,150,255]),1,1);t.needsUpdate=true;return t})()};
const bill=shade(std({side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}),IN,'vO=position;vM=iM;'+FD.replace('PP','instanceMatrix[3].xz')+'transformed*=fd;'+WP,'uniform sampler2D uPost;\n'+VI,
`vec2 u=vO.xy+.5;float sd=vM.x,cl=floor(vM.y),am=fract(vM.y)*1.25;vec2 k=(vec2(mod(cl,4.),floor(cl*.25))+vec2(u.x*.96+.02,.98-u.y*.96))*.25;vec3 c=texture2D(uPost,k).rgb;
 float a=ns(vec2(u.x*4.,u.y*2.2)+sd*31.),b=ns(vec2(u.x*17.,u.y*6.)+sd*17.),d=ns(u*37.+sd*7.),ed=min(min(u.x,1.-u.x),min(u.y,1.-u.y)),n=a*.55+b*.30+d*.15+min(ed*1.6,.16);
 float th=.10+am*.52;if(n<th&&am>.02||ed<.004+.010*b)discard;float pw=1.-smoothstep(.02,.055+.05*b,n-th);if(am<.02)pw=0.;
 float l=dot(c,vec3(.3,.6,.1));c=mix(c,mix(vec3(l),vec3(.62,.60,.52),.4),vM.w);c=mix(c,vec3(.60,.575,.50),pw);float cr=abs(ns(u*vec2(5.,7.)+sd*3.)-.5);c*=(.72+.26*ns(vP.xz*2.+vP.y*3.))*(1.-.22*(1.-smoothstep(.0,.03,cr)));c=mix(c,vec3(.32,.27,.20),.10);diffuseColor.rgb=c;gR=.86;`);
return{prop,wire,kerb,bill,tag:tagMaterial(w,IN,VI,WP)}}

// ---- where things stand
// quarters: 0 Downtown and Garden City, 1 Zamalek, 2 Islamic Cairo, 3 the planned west bank and later districts, 4 informal quarters, 5 the plateau
const fr=x=>x-Math.floor(x),H=(a,b,c)=>fr(Math.sin(a*12.9898+b*78.233+c*37.719)*43758.5453);
export const quarter=(x,y)=>x<-9000?5:x>-1000&&x<620&&y>-1700&&y<1200?0:x>-2500&&x<-1180&&y>-1200&&y<1720?1:x>=620&&x<3300&&y>-3400&&y<1700?2:x<-1800&&x>-3900&&y>-3200?3:H(Math.floor(x/350),Math.floor(y/350),3)<(x<-3900||x>2800?.72:.45)?4:3;
// per quarter: kerbs, painted kerbs, metres between cables over the street, poles, cables along the walls, posters, bikes in empty parking places,
// then the odds for each six-metre stretch of pavement: barrow, crates, skip, bags, bin, bike
const PR=[[.95,.7,26,0,.5,.55,.36,[.08,.05,.03,.12,.11,.17]],[.95,.6,70,0,.18,.2,.24,[.03,.01,.02,.06,.11,.12]],[.45,.3,6,.5,.85,.5,.30,[.16,.10,.05,.18,.04,.17]],[.9,.65,18,.4,.5,.45,.34,[.08,.05,.05,.14,.09,.18]],[.4,.2,6.5,.9,.9,.6,.30,[.13,.08,.07,.23,.04,.19]],[.3,.2,20,.6,.5,.35,.12,[.04,.03,.03,.10,.02,.09]]];
const FRUIT=[[.62,.20,.012],[.52,.030,.016],[.60,.36,.03],[.20,.30,.05],[.075,.02,.085],[.40,.42,.10],[.33,.022,.03],[.46,.27,.10]],PAINT=[[.055,.20,.095],[.42,.30,.20],[.05,.14,.28],[.40,.28,.17],[.34,.07,.04],[.44,.32,.21]],CLOTH=[[.38,.05,.04],[.06,.17,.32],[.07,.24,.13],[.48,.30,.06],[.44,.40,.33]],
 BIKE=[[.25,.018,.018],[.018,.018,.020],[.03,.06,.22],[.30,.29,.27],[.04,.16,.18],[.36,.13,.02]],VESPA=[[.46,.43,.35],[.13,.29,.31],[.30,.03,.025],[.05,.10,.20],[.33,.36,.25],[.03,.03,.035]],BOX=[[.32,.03,.02],[.04,.12,.30],[.42,.41,.38],[.05,.05,.055],[.45,.25,.03],[.06,.22,.12]],STEEL=[[.09,.20,.11],[.20,.10,.05],[.07,.14,.25],[.24,.23,.20]],PLAS=[[.035,.16,.07],[.045,.11,.26],[.10,.10,.10],[.38,.22,.03]],BAG=[[.55,.54,.50],[.05,.13,.32],[.02,.02,.022],[.45,.32,.05],[.33,.36,.36]],TANK=[[.62,.61,.57],[.045,.045,.05],[.36,.36,.35],[.55,.50,.40],[.04,.13,.36]],WIRE=[[.018,.017,.016],[.03,.028,.026],[.11,.105,.095],[.02,.02,.022]],
 WALLS=[[.44,.36,.25],[.40,.37,.32],[.50,.44,.34],[.36,.31,.25]],WASH=[[.34,.05,.06],[.06,.16,.32],[.55,.53,.47],[.50,.33,.08],[.08,.22,.14],[.20,.09,.20]];
// the spots a ride starts from stay clear
const HOME=[[30.04417,31.236043],[30.047954,31.262595],[30.047773,31.238645],[30.044576,31.225461],[30.0607,31.2206],[30.044474,31.231336],[30.029334,31.259318],[30.031003,31.25687],[30.028865,31.249298],[30.046691,31.233625],[30.045834,31.262377],[29.994783,31.121095],[30.049433,31.261247],[29.97325,31.13255],[29.974918,31.138054]].map(([a,o])=>[(o-31.241)*96410,(a-30.049)*110850]);
export function initClutter(w,X){
const {T,S,U,gy,base,BL,box,grid,gk,GRID,inBuilding,walls,onLand,phone,mergeGeometries}=w,{E,at,nearEdges,project,crossRoad,roomAt,laneAt,flow,parks,side}=X;
const O=models(T,mergeGeometries,phone),M=materials(w),G=new T.Group();S.add(G);
fetch(phone?'posters_s.webp':'posters.webp').then(r=>{if(!r.ok)throw Error('posters');return r.blob()}).then(b=>createImageBitmap(b,{colorSpaceConversion:'none'})).then(b=>{const t=new T.Texture(b);Object.assign(t,{flipY:false,colorSpace:T.SRGBColorSpace,anisotropy:4,needsUpdate:true});U.uPost.value=t}).catch(e=>console.error(e));
// shadows shrink away together with whatever throws them
const dep=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking});dep.onBeforeCompile=s=>{s.uniforms.uDet=U.uDet;s.vertexShader='attribute vec4 iM;uniform vec3 uDet;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ntransformed*=1.-smoothstep(iM.z*.72,iM.z,distance(instanceMatrix[3].xz,uDet.xy));')};dep.customProgramCacheKey=()=>'clutter-depth';
// one instanced mesh per kind of thing: [most on a phone, most on a desktop, how much of the detail radius it reaches, casts shadows]
const pools={};for(const [k,a,b,far,cast,m]of[['dish',390,1300,1,0],['dishL',40,170,1,1],['tank',90,320,1,1],['stair',60,230,1,1],['scrap',30,130,1,1],['loft',4,14,1,1],['hwall',18,70,1,1],['wash',14,60,1,1],['cart',12,44,.9,1],['umb',8,40,.9,1],['crate',16,46,.7,1],['moto',28,80,.8,1],['scoot',20,56,.8,1],['bags',40,118,.8,1],['skip',12,26,1,1],['bin',16,43,.9,1],['pole',30,70,1,1],['kerb',260,900,.95,0,M.kerb],['wire',800,2400,1,0,M.wire],['bill',650,1500,.62,0,M.bill],
 // people selling in the open (vendors.js): on a phone few, and only close by
 ['shoes',4,26,.78,1],['rolls',4,22,.80,1],['books',3,20,.76,1],['veg',3,18,.80,1],['stand',4,22,.78,1],['rail',3,20,.82,1],['toys',3,16,.76,1],['balloon',3,12,.90,1],['tea',3,16,.80,1],['corn',3,16,.78,1],['fig',3,14,.82,1],['bread',3,16,.80,1],['scarf',3,18,.84,1],['souv',3,18,.76,1],['tag',24,130,.30,0,M.tag]]){
 const n=ri(phone,a,b),open=k in KIND,g=O[k].clone(),A={};for(const [q,c]of[['iA',3],['iB',3],['iC',3],['iM',4]]){A[q]=new T.InstancedBufferAttribute(new Float32Array(n*c),c);A[q].setUsage(T.DynamicDrawUsage);g.setAttribute(q,A[q])}
 const o=new T.InstancedMesh(g,m||M.prop,n);o.frustumCulled=false;o.renderOrder=23;o.receiveShadow=true;o.castShadow=!!cast&&!phone;if(!m)o.customDepthMaterial=dep;o.count=0;o.instanceMatrix.setUsage(T.DynamicDrawUsage);G.add(o);pools[k]={o,A,n,far:open?far*rg(phone,.58,1):far,L:[]}}
const inR=(x,y,r,f)=>{for(let i=Math.floor((x-r)/GRID);i<=Math.floor((x+r)/GRID);i++)for(let j=Math.floor((y-r)/GRID);j<=Math.floor((y+r)/GRID);j++)for(const b of grid.get(gk(i+2000,j+2000))||[]){const o=b*4;if(x>box[o]-r&&x<box[o+2]+r&&y>box[o+1]-r&&y<box[o+3]+r&&f(b))return true}return false};
const monument=b=>BL[b][5]===9||BL[b][5]===3||BL[b][5]===4,quiet=(x,y,r)=>inR(x,y,r,monument)||!!w.L.paved?.(x,y,r),home=(x,y,r)=>HOME.some(p=>Math.abs(p[0]-x)<r&&Math.abs(p[1]-y)<r);
const pickOf=(a,h)=>a[Math.min(a.length-1,h*a.length|0)],ONE=[1,1,1];
// an item: kind, place, turn, size, three colours, seed, variation, dust, and for solid things half its length and half its width along (ux, uy)
const it=(k,x,y,z,a,s,A,B,C,m0,m1,m3,hl=0,hw=0,ux=1,uy=0)=>({k,x,y,z,a,s,A,B,C,m0,m1,m3,hl,hw,ux,uy,M:null,d:0});
const cable=(out,x0,y0,z0,x1,y1,z1,sag,r,h)=>w.ads&&w.ads.cuts(x0,y0,z0,x1,y1,z1)?0:out.push(it('wire',(x0+x1)/2,(y0+y1)/2,0,0,1,[x0,z0,-y0],[x1,z1,-y1],pickOf(WIRE,h),sag,r,h));
const hitWall=(x,y,nx,ny,far)=>{for(let d=.6;d<=far;d+=.6){const b=inBuilding(x+nx*d,y+ny*d);if(b>=0){let a=d-.6,c=d;for(let i=0;i<5;i++){const m=(a+c)/2;inBuilding(x+nx*m,y+ny*m)>=0?c=m:a=m}return{b,x:x+nx*a,y:y+ny*a,top:base(b)+BL[b][0]/10}}}return null};
const clearAir=(x0,y0,z0,x1,y1,z1,sag)=>{for(let i=1;i<8;i++){const t=i/8,x=x0+(x1-x0)*t,y=y0+(y1-y0)*t,z=z0+(z1-z0)*t-sag*4*t*(1-t),b=inBuilding(x,y);if(b>=0&&base(b)+BL[b][0]/10>z-.3||z<gy(x,y)+4.7)return false}return true};
const SC=new Map(),HC=new Map(),tVer=new Map(),tHit=(d,x,y,m)=>{for(let i=Math.floor((x-m)/500);i<=Math.floor((x+m)/500);i++)for(let j=Math.floor((y-m)/500);j<=Math.floor((y+m)/500);j++)if(d.has((i+1000)*4096+(j+1000)))return true;return false};let nBL=0;
const bike=(out,x,y,a,h,dust)=>{const sc=H(h,1,90)<.42;out.push(it(sc?'scoot':'moto',x,y,gy(x,y),a,1,pickOf(sc?VESPA:BIKE,H(h,2,90)),pickOf(BOX,H(h,3,90)),ONE,H(h,4,90),.15+.5*H(h,5,90),dust,.92,.32,Math.sin(a),-Math.cos(a)))};
// a sheet of paper flat against a wall that looks towards (nx, ny)
const paper=(x,y,z,nx,ny,wd,hg,h,tear)=>{const o=it('bill',x,y,z,0,1,ONE,ONE,ONE,H(h,1,95),(H(h,2,95)*16|0)+Math.min(.79,Math.max(0,tear)),.10+.35*H(h,3,95)),r=(H(h,4,95)-.5)*.10,c=Math.cos(r),s=Math.sin(r),ux=-ny,uy=nx;o.M=[ux*c*wd,s*wd,-uy*c*wd,0, -ux*s*hg,c*hg,uy*s*hg,0, nx,0,-ny,0, x,z,-y,1];return o};
// everything that belongs to one street, worked out from the map alone, so it is the same whichever way you arrive
const street=k=>{let out=SC.get(k);if(out)return out;const e=E[k];SC.set(k,out=[]);if(e.br||e.len<6)return out;
 const q0=at(e,e.len/2),z=quarter(q0[0],q0[1]),P=PR[z],nb=nearEdges(q0[0],q0[1],e.len/2+24,f=>f.c>0&&!f.br).filter(j=>j!==k),br=nearEdges(q0[0],q0[1],e.len/2+24,f=>f.br),h2=e.w/2;
 const under=(x,y,m)=>br.some(j=>project(E[j],x,y).d<E[j].w/2+m),cross=(x,y,m)=>crossRoad(x,y,k,m,nb),spot=(q,o)=>[q[0]-q[4]*o,q[1]+q[3]*o];
 // how far from the middle the traffic reaches on each side
 const need=[.75,.75];if(e.c>0&&e.w>=(e.c>1?4:4.6))for(const d of[1,-1]){const f=flow(e,k);if(f&&f!==d)continue;for(const lane of[.1,.9]){const o=laneAt(e,k,{lane,d})*d;need[0]=Math.max(need[0],o+1.08);need[1]=Math.max(need[1],1.08-o)}}
 if(parks(e))need[side(k)>0?0:1]=h2-.04;
 // ---- kerbs
 if(e.c>0&&(e.c===2||H(k,1,1)<P[0])){const n=Math.max(1,Math.floor(e.len/4)),L=e.len/n,paint=H(k,2,1)<(e.c===2?.85:P[1])?1:0,worn=(z===4||z===2?.52:.30)+.35*H(k,3,1);
  for(const sd of[1,-1])for(let i=0;i<n;i++){const id=i*2+(sd>0);if(H(k,id,4)<.07)continue;const a=at(e,i*L),b=at(e,Math.min(e.len,(i+1)*L)),m=at(e,(i+.5)*L),o=sd*(h2+.02),A=spot(a,o),B=spot(b,o),C=spot(m,o);let ok=true;for(const [p,q]of[[A,a],[C,m],[B,b]]){const f=spot(q,sd*(h2+.75));if(inBuilding(f[0],f[1])>=0||cross(p[0],p[1],.5)||!onLand(p[0],p[1])){ok=false;break}}if(!ok||w.tahrir?.area(C[0],C[1])||quiet(C[0],C[1],2))continue;
   const dx=B[0]-A[0],dy=B[1]-A[1],l=Math.hypot(dx,dy);if(l<1||Math.hypot((A[0]+B[0])/2-C[0],(A[1]+B[1])/2-C[1])>.35)continue;const za=gy(A[0],A[1]),zb=gy(B[0],B[1]),s=-sd,o2=it('kerb',(A[0]+B[0])/2,(A[1]+B[1])/2,0,0,1,[worn*(.5+H(k,i,5)),0,0],ONE,ONE,H(k,id,6),paint,l);
   // the stone's own axes: along the street, up, and away from the road
   o2.M=[s*dx,s*(zb-za),-s*dy,0, 0,1,0,0, -sd*dy/l,0,-sd*dx/l,0, o2.x,(za+zb)/2+.02,-o2.y,1];out.push(o2)}}
 // ---- things on the pavement, one per six-metre stretch and side
 const free=(x,y,ux,uy,hl,hw)=>{for(const [a,b]of[[1,1],[1,-1],[-1,1],[-1,-1],[0,0]])if(inBuilding(x+ux*hl*a-uy*hw*b,y+uy*hl*a+ux*hw*b)>=0)return false;return onLand(x,y)&&!w.tahrir?.bare(x,y)&&!cross(x,y,Math.max(hl,hw)+.35)&&!quiet(x,y,9)&&!home(x,y,7)};
 for(let i=0,n=Math.floor(e.len/6);i<n;i++)for(const sd of[1,-1]){const id=i*2+(sd>0),r=c=>H(k,id,c),tr=trashAt(...at(e,(i+.5)*6)),odds=P[7].map((v,q)=>q>1&&q<5?v*tr:v);let h=r(11),t=0;while(t<6&&h>=odds[t])h-=odds[t++];if(t>5)continue;const s=(i+.5)*6+(r(12)-.5)*1.6;if(e.c>0&&(s<6.5||s>e.len-6.5))continue;
  const q=at(e,s),L=roomAt(e,s,sd)+.22,ux=q[3],uy=q[4],[hl,hw]=[[1.22,.70],[.62,.32],[1.05,.68],[.72,.52],[.36,.38],[.96,.30]][t],off=Math.min(h2+[.92,.62,.84,.72,.62,.55][t],L-hw-.10);if(off-hw<need[sd>0?0:1])continue;
  const [x,y]=spot(q,sd*off);if(!free(x,y,ux,uy,hl,hw+.05))continue;const zz=gy(x,y),aX=Math.atan2(uy*sd,ux*sd),dust=.45+.4*r(20);// aX: front towards the road
  if(t===0){out.push(it('cart',x,y,zz,aX,1,pickOf(FRUIT,r(21)),pickOf(PAINT,r(22)),pickOf(FRUIT,r(23)),r(24),.4,.4,hl,hw,ux,uy));
   if(r(25)<.55){const f=r(26)<.5?1.25:-1.25,X=x-uy*sd*.42+ux*f,Y=y+ux*sd*.42+uy*f;if(inBuilding(X-uy*sd*.6,Y+ux*sd*.6)<0&&inBuilding(X+ux,Y+uy)<0&&inBuilding(X-ux,Y-uy)<0)out.push(it('umb',X,Y,gy(X,Y),r(27)*6,1,pickOf(CLOTH,r(28)),ONE,ONE,r(29),.5,.6,.16,.16,1,0))}
   if(r(30)<.6){const d=r(31)<.5?1.95:-1.95,X=x+ux*d,Y=y+uy*d;if(free(X,Y,ux,uy,.6,.32))out.push(it('crate',X,Y,gy(X,Y),aX+.2*(r(32)-.5),1,pickOf(FRUIT,r(33)),pickOf(FRUIT,r(34)),pickOf(FRUIT,r(35)),r(36),.4,.4,.62,.32,ux,uy))}}
  else if(t===1)out.push(it('crate',x,y,zz,aX,1,pickOf(FRUIT,r(33)),pickOf(FRUIT,r(34)),pickOf(FRUIT,r(35)),r(36),.4,.4,hl,hw,ux,uy));
  else if(t===2){out.push(it('skip',x,y,zz,aX+(r(37)<.5?PI:0)+.12*(r(38)-.5),[1,.92+.2*r(39),1],pickOf(STEEL,r(40)),pickOf(BAG,r(41)),ONE,r(42),.35+.6*r(43),.6,hl,hw,ux,uy));const f=r(44)<.5?1.95:-1.95,X=x+ux*f,Y=y+uy*f;if(free(X,Y,ux,uy,.7,.5))out.push(it('bags',X,Y,gy(X,Y),aX+.4*(r(45)-.5),1.05,pickOf(BAG,r(46)),pickOf(BAG,r(47)),ONE,r(48),.4,.6,.8,.5,ux,uy))}
  else if(t===3)out.push(it('bags',x,y,zz,aX+(r(37)<.5?PI:0)+.3*(r(38)-.5),.78+.3*r(39),pickOf(BAG,r(46)),pickOf(BAG,r(47)),ONE,r(48),.4,.6,hl,hw,ux,uy));
  else if(t===4)out.push(it('bin',x,y,zz,aX+.3*(r(37)-.5),1,pickOf(PLAS,r(40)),ONE,ONE,r(42),.3,dust,hl,hw,ux,uy));
  else bike(out,x,y,Math.atan2(ux,-uy)+(r(37)<.5?PI:0)+.16*(r(38)-.5),id+k*.13,dust)}
 // ---- bikes nosed in to the kerb, in the parking places no car has taken (the same draw life.js uses)
 if(parks(e))for(let s=8;s<e.len-8;s+=5.8){if(fr(Math.sin(s*127.1+k)*43758.5453)<=.5||H(k,s,51)>P[6])continue;const q=at(e,s),sd=side(k),m=3+(H(k,s,52)*3|0);for(let j=0;j<m;j++){const u=(j-(m-1)/2)*.82,o=sd*(h2-.98),x=q[0]+q[3]*u-q[4]*o,y=q[1]+q[4]*u+q[3]*o,nx=-q[4]*sd,ny=q[3]*sd;if(!free(x,y,nx,ny,.95,.33)||cross(x,y,2.2))continue;bike(out,x,y,Math.atan2(nx,-ny)+(H(k,s,53)<.7?0:PI)+.24*(H(k,s+j,54)-.5),k*.13+s+j,.5+.4*H(k,s+j,55))}}
 // ---- poles, and the cables from pole to pole and from pole to house
 const poles=[];if(e.c===1&&!e.wk&&H(k,5,1)<P[3]&&e.len>16){const sd=side(k+.5);for(let s=5;s<e.len-4;s+=27){const q=at(e,s),L=roomAt(e,s,sd)+.22,off=Math.min(h2+.40,L-.2);if(off-.15<need[sd>0?0:1]-.05)continue;const [x,y]=spot(q,sd*off);if(inBuilding(x,y)>=0||w.tahrir?.area(x,y)||cross(x,y,.5)||under(x,y,3)||quiet(x,y,7)||home(x,y,5)||!onLand(x,y))continue;const zz=gy(x,y);poles.push([x,y,zz,q]);
   out.push(it('pole',x,y,zz,Math.atan2(q[3],-q[4]),[1,.92+.12*H(k,s,61),1],ONE,ONE,ONE,H(k,s,62),.3+.4*H(k,s,63),.4,.13,.13,1,0));for(let j=0;j<2;j++)if(H(k,s+j,64)<.7){const f=H(k,s+j,65)<.5?1:-1,zp=1.55+.5*j+.2*H(k,s+j,66);out.push(paper(x+q[3]*f*.112,y+q[4]*f*.112,zz+(f>0?zp+.7:zp),q[3]*f,q[4]*f,.19,.27,k+s+j,.1))}
   for(const sg of[1,-1])for(let j=0;j<2+(z===4||z===2);j++){const v=(H(k,s+j,67)-.5)*1.5,vx=-q[4]*sg+q[3]*v,vy=q[3]*sg+q[4]*v,vl=Math.hypot(vx,vy),g=hitWall(x,y,vx/vl,vy/vl,13);if(!g||monument(g.b)||g.top-zz<5.7)continue;const z1=Math.min(g.top-.4,zz+5.5+H(k,s+j,68)*2.2),z0=zz+(H(k,s+j,69)<.5?6.2:7.3);if(clearAir(x,y,z0,g.x,g.y,z1,.28))cable(out,x,y,z0,g.x,g.y,z1,.12+.16*H(k,s+j,70),.007+.012*H(k,s+j,71),H(k,s+j,72))}}
  for(let i=1;i<poles.length;i++){const a=poles[i-1],b=poles[i],l=Math.hypot(a[0]-b[0],a[1]-b[1]);if(l>40)continue;for(const [o,zz]of[[-.68,7.42],[-.3,7.42],[.3,7.42],[.68,7.42],[.1,6.6],[.05,6.1]]){const j=o*10+zz,sag=.35+.35*H(k,i+j,73),f=p=>[p[0]+p[3][4]*o,p[1]-p[3][3]*o,p[2]+zz],A=f(a),B=f(b);if(clearAir(...A,...B,sag))cable(out,...A,...B,sag,zz<6.5?.022:.009,H(k,i+j,74))}}}
 // ---- cables strung across from house to house
 for(let s=3+H(k,6,1)*6,i=0;s<e.len-1;s+=P[2]*(.6+.8*H(k,i,81)),i++){const q=at(e,s);if(under(q[0],q[1],4)||quiet(q[0],q[1],6))continue;const a=hitWall(q[0],q[1],-q[4],q[3],15);if(!a||monument(a.b)||a.top-q[2]<6)continue;const m=1+(H(k,i,82)*(z===2||z===4?3.6:2.2)|0);
  for(let j=0;j<m;j++){const u=i+j*.37,q2=at(e,Math.max(0,Math.min(e.len,s+(H(k,u,83)-.5)*13))),b=hitWall(q2[0],q2[1],q2[4],-q2[3],15);if(!b||monument(b.b)||b.top-q2[2]<6)continue;const up=5.5+H(k,i,84)*5,za=Math.min(a.top-.35,q[2]+up),zb=Math.min(b.top-.35,q[2]+up+(H(k,u,85)-.5)*2.5),l=Math.hypot(a.x-b.x,a.y-b.y),sag=l*(.015+.035*H(k,u,86));if(zb<q[2]+5.3||!clearAir(a.x,a.y,za,b.x,b.y,zb,sag))continue;cable(out,a.x,a.y,za,b.x,b.y,zb,sag,H(k,u,87)<.22?.024:.007+.009*H(k,u,87),H(k,u,88))}}
 return out};
// everything that belongs to one house: roof, cables along its front, posters
const house=b=>{let out=HC.get(b);if(out)return out;HC.set(b,out=[]);const [h,,nm,,rg,st]=BL[b],Hh=h/10;if(st===3||st===4||st===9||Hh>75||Hh<2.4||nm==='Cairo Tower')return out;
 const o=b*4,x0=box[o],yy0=box[o+1],bw0=box[o+2]-x0,bh0=box[o+3]-yy0,cx=x0+bw0/2,cy=yy0+bh0/2,z=quarter(cx,cy),P=PR[z],y0=base(b),r=rg[0],n=r.length/2,A=b*73%256,area=bw0*bh0,poor=z===2||z===4,pp=h<250?0:.9+(b%5)*.06,h_=(c,i=0)=>H(b,i,c),top=y0+Hh;
 // most dishes look at Nilesat, 7 degrees west: south-west and 36 degrees up. A few follow Arabsat.
 const aim=i=>(h_(101,i)<.78?-1.0:-.17)+(h_(102,i)-.5)*.16,WH=i=>{const g=.50+.34*h_(103,i);return[g,g*.96,g*.86]},dish=(x,y,zz,i,s=1)=>out.push(it('dish',x,y,zz,aim(i),s*(.95+.35*h_(104,i)),WH(i),ONE,ONE,h_(105,i),h_(106,i)<.2?.95:.35*h_(107,i),.55));
 const own=nm&&quiet(cx,cy,1),wl=walls(b)[0],f=floors(st,A,Hh);
 if(st!==1&&!own){// the roof: big things first, each keeping its own circle; the longest wall sets the direction
  let bl=0,ax=1,ay=0;for(let i=0;i<n;i++){const j=(i+1)%n,dx=r[j*2]-r[i*2],dy=r[j*2+1]-r[i*2+1],l=dx*dx+dy*dy;if(l>bl){bl=l;const q=Math.sqrt(l);ax=dx/q;ay=dy/q}}
  const took=[];let id=0;const fits=(x,y,a,c,rd)=>{if(took.some(q=>Math.hypot(q[0]-x,q[1]-y)<q[2]+rd))return false;for(const [p,q]of[[1,1],[1,-1],[-1,1],[-1,-1]])if(inBuilding(x+ax*a*p-ay*c*q,y+ay*a*p+ax*c*q)!==b)return false;return true};
  const lay=(a,c,rd,tr=7)=>{for(let t=0;t<tr;t++){id++;const x=x0+h_(111,id)*bw0,y=yy0+h_(112,id)*bh0;if(fits(x,y,a,c,rd)){took.push([x,y,rd]);return[x,y,Math.atan2(ax,-ay)+(h_(113,id)*4|0)*PI/2]}}return null};
  // local z of a prop turned by atan2(ax, -ay) runs along the longest wall
  const wall=pickOf(WALLS,h_(114)),brick=st===2||h_(115)<.2,al=Math.atan2(ax,-ay);let p;
  if(area>80)for(let i=0,m=Math.min(6,1+(area/420|0));i<m;i++)if(h_(116,i)<.88&&(p=lay(1.85,1.45,2.3,12))){out.push(it('stair',p[0],p[1],top,al+(h_(117,i)<.5?PI:0),1,wall,pickOf([[.20,.12,.07],[.10,.20,.22],[.09,.17,.11]],h_(118,i)),ONE,h_(119,i),brick?1:.2,.6));const zz=top+3.1;if(h_(120,i)<.45)out.push(it('tank',p[0],p[1]+.2,zz,h_(121,i)*6,[1,.95,1],pickOf(TANK,h_(122,i)),ONE,ONE,h_(123,i),h_(124,i)<.35?1:.2,.7));else for(let j=0;j<2;j++)dish(p[0]+(j-.5)*1.1,p[1]+(h_(125,i*2+j)-.5),zz,300+i*2+j)}
  if(st===2&&area>60&&h_(126)<.45&&(p=lay(1.6,1.6,1.9)))out.push(it('hwall',p[0],p[1],top,al+(h_(127)*4|0)*PI/2,[1,.85+.4*h_(128),1],ONE,ONE,ONE,h_(129),1,.5));
  if(area>90&&h_(130)<(poor?.085:.012)&&(p=lay(1.3,1.3,1.9)))out.push(it('loft',p[0],p[1],top,p[2],[1,1+.35*h_(131),1],pickOf(PAINT,h_(132)),pickOf(WASH,h_(133)),ONE,h_(134),.5,.7));
  for(let i=0,m=Math.min(7,Math.round(area/(poor?110:170)+h_(135)*.9));i<m;i++)if(p=lay(1.4,.9,1.35,3))out.push(it('scrap',p[0],p[1],top,p[2],.75+.4*h_(136,i),pickOf(STEEL,h_(137,i)),ONE,ONE,h_(138,i),.4+.5*h_(139,i),.8));
  if(area>70)for(let i=0,m=1+(area>600);i<m;i++)if(h_(140,i)<.38&&(p=lay(2,2,1.5)))out.push(it('wash',p[0],p[1],top,p[2],1,pickOf(WASH,h_(141)),pickOf(WASH,h_(142)),pickOf(WASH,h_(143)),h_(144),.3,.25));
  for(let i=0,m=Math.min(10,Math.round(area/110+h_(145)));i<m;i++)if(p=lay(.8,.8,.95,3))out.push(it('tank',p[0],p[1],top,h_(146,i)*6,[.85+.3*h_(147,i),.8+.35*h_(148,i),.85+.3*h_(147,i)],pickOf(TANK,h_(149,i)),ONE,ONE,h_(150,i),h_(151,i)<.35?1:.2,.7));
  for(let i=0,m=Math.min(8,area/150+(z===2?.8:0)+h_(152)*.7|0);i<m;i++)if(p=lay(1.1,1.1,1.15,3))out.push(it('dishL',p[0],p[1],top,aim(i+20),.72+.42*h_(153,i),WH(i+40),ONE,ONE,h_(154,i),.15+.6*h_(155,i),.75));
  const want=Math.max(2,Math.min(area>500?46:18,area/(poor?16:26)*(.6+.8*h_(156))));for(let i=0,c=0;c<want&&i<want*1.4;i++){if(!(p=lay(.4,.4,.45,3)))continue;c++;dish(p[0],p[1],top,i);if(h_(157,i)<.5&&fits(p[0]+ax*.98,p[1]+ay*.98,.4,.4,.45)){took.push([p[0]+ax*.98,p[1]+ay*.98,.45]);dish(p[0]+ax*.98,p[1]+ay*.98,top,i+100);c++}}}
 for(let i=0;i<n;i++){const m=wl[i*3],kd=wl[i*3+1],hs=wl[i*3+2],j=(i+1)%n,x=r[i*2]/10,y=r[i*2+1]/10,dx=r[j*2]/10-x,dy=r[j*2+1]/10-y,l=Math.hypot(dx,dy);if(!m||kd||l<2.4||own)continue;const ux=dx/l,uy=dy/l,nx=uy,ny=-ux,bw=l/m,drop=(t,zt,zb,q)=>cable(out,x+ux*t+nx*.05,y+uy*t+ny*.05,zt,x+ux*Math.max(.15,Math.min(l-.15,Math.round(t/bw)*bw+(h_(171,q)-.5)*.3))+nx*.07,y+uy*Math.max(.15,Math.min(l-.15,Math.round(t/bw)*bw+(h_(171,q)-.5)*.3))+ny*.07,zb,0,.006,h_(172,q));
  // a row of small dishes along the edge of the roof, cables hanging from them
  if(st!==1&&l>4&&Hh<42&&h_(173,i)<(poor?.55:.3)){const c=1+(h_(174,i)*4|0),t0=1+h_(175,i)*Math.max(0,l-2-c*1.15);for(let q=0;q<c;q++){const t=t0+q*1.15;if(t>l-.8)break;dish(x+ux*t-nx*.16,y+uy*t-ny*.16,top+pp-.03,i*7+q+200,.92);if(h_(176,i*7+q)<.6)drop(t,top+pp-.02,y0+Math.max(3.4,f.G+(Hh-f.G)*h_(177,i*7+q)*.7),i*7+q)}}
  if(st===2&&Hh>6)for(let q=0,c=1+(h_(178,i)*4|0);q<c;q++)drop(l*h_(179,i*7+q),top+pp-.1,y0+f.G-.1+(h_(180,i*7+q)<.4?(Hh-f.G)*.4:0),i*7+q+60);
  // loose bundles tacked along the wall just above the shops
  if(m>1&&f.n>0&&h_(181,i)<P[4]){const c=1+(h_(182,i)*(poor?3.5:2.2)|0);for(let q=0;q<c;q++){let k=0;while(k<m){const id=i*9+q*40+k,sp=Math.min(m-k,2+(h_(183,id)*2|0)),d=.15+.03*q,za=y0+f.G-.04+.14*q+.10*h_(184,id),zb=y0+f.G-.04+.14*q+.10*h_(184,id+sp),t0=Math.max(.1,k*bw),t1=Math.min(l-.1,(k+sp)*bw);cable(out,x+ux*t0+nx*d,y+uy*t0+ny*d,za,x+ux*t1+nx*d,y+uy*t1+ny*d,zb,.08+.26*h_(185,id),q===0&&h_(186,i)<.5?.02:.008,h_(187,id));k+=sp}}}
  // posters on the bays with neither shop nor door, small notices beside the doors
  if(st!==1)for(let k=0;k<m;k++){if(isShop(st,m,hs,k))continue;const id=i*31+k,door=m>1&&k===hs%m,mid=(k+.5)*bw,px=t=>x+ux*t,py=t=>y+uy*t;if(h_(191,id)>P[5]*(door?.7:1)||inBuilding(px(mid)+nx*.6,py(mid)+ny*.6)>=0||gy(px(mid)+nx,py(mid)+ny)-y0>.5)continue;
   if(door){for(let q=0;q<1+(h_(192,id)*3|0);q++){const sd=h_(193,id)<.5?1:-1,t=mid+sd*(bw/2-.30+(h_(194,id*4+q)-.5)*.16),d=.012+.004*q;out.push(paper(px(t)+nx*d,py(t)+ny*d,y0+1.35+q*.33,nx,ny,.24,.34,b+id*4+q,.05+.4*h_(195,id*4+q)))}continue}
   const big=h_(196,id)<.45,W=big?.62:.44,V=W*1.41,c=Math.min(big?3:5,Math.floor((bw-.5)/(W+.03))),rows=big?1+(h_(197,id)<.3):1+(h_(197,id)<.6),same=h_(198,id)<.6,t0=mid-c*(W+.02)/2+(h_(199,id)-.5)*.25,zb=y0+(rows>1?.75:1.15)+.2*h_(200,id);let q=0;
   for(let a=0;a<rows;a++)for(let g=0;g<c;g++){const hh=b+id*50+(q++);if(H(hh,7,95)<.13)continue;const t=t0+(g+.5)*(W+.02)+(H(hh,8,95)-.5)*.05,d=.010+.003*(q%3),p=paper(px(t)+nx*d,py(t)+ny*d,zb+V*(a+.5)+(H(hh,9,95)-.5)*.07,nx,ny,W,V,hh,H(hh,10,95)*.75);if(same)p.m1=(h_(201,id*2+a)*16|0)+fr(p.m1);out.push(p)}
   for(let g=0;g<2;g++)if(h_(202,id*2+g)<.55){const t=mid+(h_(203,id*2+g)-.5)*(bw-1);out.push(paper(px(t)+nx*.026,py(t)+ny*.026,y0+1.2+h_(204,id*2+g)*.8,nx,ny,.30,.42,b+id*50+30+g,.1+.5*h_(205,id*2+g)))}}}
 return out};
// ---- solid pieces, in four-metre cells
const CELL=4,SG=new Map(),HB=new Uint16Array(128),ON=176,OC=new Uint8Array(ON*ON);let ox=1e9,oy=1e9;// OC: a coarse yes/no picture of the solid cells, so most tests end after one look
const solid=o=>{const r=Math.hypot(o.hl,o.hw)+.9;for(let i=Math.floor((o.x-r-ox)/2);i<=Math.floor((o.x+r-ox)/2);i++)for(let j=Math.floor((o.y-r-oy)/2);j<=Math.floor((o.y+r-oy)/2);j++)if(i>=0&&j>=0&&i<ON&&j<ON)OC[i*ON+j]=1;
 for(let i=Math.floor((o.x-r)/CELL);i<=Math.floor((o.x+r)/CELL);i++)for(let j=Math.floor((o.y-r)/CELL);j<=Math.floor((o.y+r)/CELL);j++){const k=i*65536+j,a=SG.get(k);a?a.push(o):SG.set(k,[o])}};
const hit=(x,y,m,z)=>{const i=Math.floor((x-ox)/2),j=Math.floor((y-oy)/2);if(i<0||j<0||i>=ON||j>=ON||!OC[i*ON+j])return null;const a=SG.get(Math.floor(x/CELL)*65536+Math.floor(y/CELL));if(a)for(const o of a){const dx=x-o.x,dy=y-o.y;if(Math.abs(dx*o.ux+dy*o.uy)<o.hl+m&&Math.abs(dx*o.uy-dy*o.ux)<o.hw+m&&(z===undefined||z-o.z<2.4))return o}return null};
// called from life.js whenever the near zone is rebuilt. list: houses by distance, es: streets, posts: [x, y, radius] of trunks and lamps, parked: cars
const vend=initVendors(w,X,{it,quarter,quiet,home,hit,pools}),NIL={far:1,L:[]};
const fill=(x,y,R,{list,es,parked,posts})=>{if(w.blStamp){let dt=null;for(let i=Math.floor((x-R)/500);i<=Math.floor((x+R)/500);i++)for(let j=Math.floor((y-R)/500);j<=Math.floor((y+R)/500);j++){const tk=(i+1000)*4096+(j+1000),sv=w.blStamp(i*500+250,j*500+250,1),pv=tVer.get(tk);if(pv!==sv){tVer.set(tk,sv);if(pv!==undefined)(dt||(dt=new Set())).add(tk)}}if(dt){for(const k of SC.keys()){const p=E[k].p[0];if(tHit(dt,p[0],p[1],Math.max(20,E[k].len*.5+20)))SC.delete(k)}for(const b of HC.keys()){const o=b*4;if(tHit(dt,(box[o]+box[o+2])*.5,(box[o+1]+box[o+3])*.5,20))HC.delete(b)}}}else if(nBL!==BL.length){nBL=BL.length;SC.clear();HC.clear()}
 if(SC.size>6000)SC.clear();if(HC.size>9000)HC.clear();
 SG.clear();OC.fill(0);ox=x-ON;oy=y-ON;for(const k in pools)pools[k].L.length=0;
 const near=posts.filter(p=>Math.abs(p[0]-x)<R&&Math.abs(p[1]-y)<R),put=o=>{if(w.plateau?.inside(o.x,o.y)||w.tahrir?.bare?.(o.x,o.y))return;const p=pools[o.k]||NIL,r0=R*p.far,vx=o.x-x,vy=o.y-y,d2=vx*vx+vy*vy;if(d2>r0*r0)return;if(w.bridges.low(o.x,o.y))return;
  if(o.hl){const r=Math.hypot(o.hl,o.hw);for(const q of near){const dx=q[0]-o.x,dy=q[1]-o.y;if(Math.abs(dx)<r+.3&&Math.abs(dy)<r+.3&&Math.abs(dx*o.ux+dy*o.uy)<o.hl+q[2]+.1&&Math.abs(dx*o.uy-dy*o.ux)<o.hw+q[2]+.1)return}
   for(const c of parked){const dx=c.px-o.x,dy=c.py-o.y;if(Math.abs(dx)<4&&Math.abs(dy)<4&&Math.abs(dx*Math.sin(c.a)-dy*Math.cos(c.a))<(c.hl||2.25)+r*.8&&Math.abs(dx*Math.cos(c.a)+dy*Math.sin(c.a))<(c.hw||.92)+o.hw)return}if(o.k!=='umb'&&o.k!=='pole'&&hit(o.x,o.y,o.hw*.8))return}
  o.d=Math.sqrt(d2);if(p!==NIL)p.L.push(o);if(o.hl)solid(o);return true};
 for(const k of es)for(const o of street(k))put(o);for(const k of nearEdges(x,y,R*.8,e=>e.c===0&&!e.br&&!w.gem?.inside(e.p[0][0],e.p[0][1])))for(const o of street(k))put(o);
 vend.fill(x,y,R,put);
 for(const [,b]of list)if(!w.ready||w.ready(b))for(const o of house(b))put(o);
 // whoever was already standing where something solid has just come into range, far off, steps to its nearest open side
 const aside=(q,a,b,z)=>{const o=q[a]<9e5&&hit(q[a],q[b],.28,z);if(!o)return;const dx=q[a]-o.x,dy=q[b]-o.y,l=dx*o.uy-dy*o.ux,f=dx*o.ux+dy*o.uy,g=l<0?-1:1,h=f<0?-1:1;for(const [s,t]of[[g,0],[-g,0],[0,h],[0,-h]]){const e=s?s*(o.hw+.34)-l:0,i=t?t*(o.hl+.34)-f:0,X=q[a]+o.uy*e+o.ux*i,Y=q[b]-o.ux*e+o.uy*i;if(inBuilding(X,Y)<0&&!hit(X,Y,.28,z)){q[a]=X;q[b]=Y;return}}};
 for(const q of X.P)if(q.e>=0)aside(q,'px','py',q.z);for(const q of X.cats)aside(q,'x','y');
 for(const k in pools){const {o,A,n,far,L}=pools[k];let rf=Math.min(R*far*.78,pools[k].cap||1e9);
  // more than the budget holds: keep the nearest, and let the edge fade in closer so nothing pops
  if(L.length>n){HB.fill(0);const u=128/R;for(const q of L)HB[Math.min(127,q.d*u|0)]++;let j=0,t=0;while(j<128&&t+HB[j]<=n)t+=HB[j++];const lim=j/u;rf=Math.max(12,Math.min(rf,lim-R*.2));let c=0;for(const q of L)if(Math.min(127,q.d*u|0)<j)L[c++]=q;L.length=c}
  const c=L.length,m=o.instanceMatrix.array,u=A.iM.array;for(let i=0;i<c;i++){const q=L[i],j=i*16,v=i*4;if(q.M)m.set(q.M,j);else{const wr=k==='wire',cs=wr?1:Math.cos(q.a),sn=wr?0:Math.sin(q.a),s=q.s,a=s[0]||s,b=s[1]||s,d=s[2]||s;m[j]=cs*a;m[j+1]=0;m[j+2]=-sn*a;m[j+3]=0;m[j+4]=0;m[j+5]=b;m[j+6]=0;m[j+7]=0;m[j+8]=sn*d;m[j+9]=0;m[j+10]=cs*d;m[j+11]=0;m[j+12]=wr?0:q.x;m[j+13]=wr?0:q.z;m[j+14]=wr?0:-q.y;m[j+15]=1}
   A.iA.array.set(q.A,i*3);A.iB.array.set(q.B,i*3);A.iC.array.set(q.C,i*3);u[v]=q.m0;u[v+1]=q.m1;u[v+2]=rf;u[v+3]=q.m3}
  o.count=c;for(const a of[o.instanceMatrix,A.iA,A.iB,A.iC,A.iM]){a.clearUpdateRanges();a.addUpdateRange(0,c*a.itemSize);a.needsUpdate=true}o.visible=c>0;if(o.material===M.prop)split(o,x,-y,ri(phone,34,62),phone?2600:900)}};
// which way out of something solid: [away x, away y, 0], as life.js's solidAt answers
const push=(x,y,r,z)=>{const o=hit(x,y,r,z);if(!o)return null;const dx=x-o.x,dy=y-o.y,f=dx*o.ux+dy*o.uy,l=dx*o.uy-dy*o.ux;return Math.abs(f)/o.hl>Math.abs(l)/o.hw?[o.ux*Math.sign(f),o.uy*Math.sign(f),0]:[o.uy*Math.sign(l),-o.ux*Math.sign(l),0]};
return{fill,vend,hit:(x,y,m,z)=>!!hit(x,y,m,z),push,show:v=>{G.visible=v},pools,street,house}}
