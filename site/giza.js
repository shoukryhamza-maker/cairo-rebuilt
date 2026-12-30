// The road to the pyramids: loaded after the city is running. Units are metres.
import {loadPlateau,buildPyramids,buildRoads,furnish,describe,initProps,AREA,inRing} from './plateau.js';
export async function loadGiza(w){
const {cam,T,S,U,get,rest,shade,phone,mergeGeometries,mons}=w;
const [PL,east,ground,g2,s2,b2]=await Promise.all([loadPlateau(w),get('east_terrain.json'),get('giza_terrain.json'),get('giza_layers.json'),get('giza_streets.json'),get('giza_buildings.json')]);
const L=Object.fromEntries(g2.map(r=>[r[0],r.slice(1)]));
if(w.gem)await w.gem.prep(ground,s2,b2,L);
// ---- height of the ground, on the same triangles the desert mesh uses
const [tx,ty,TR,TW,TH]=ground[0],HT=Int16Array.from(ground[1]);
const [ex,ey,ER,EW,EH]=east[0],ET=Int16Array.from(east[1]),cell=(H,W,i,j,u,v)=>{const k=j*W+i,A=H[k],D=H[k+W+1];return(u>v?A+(H[k+1]-A)*u+(D-H[k+1])*v:A+(H[k+W]-A)*v+(D-H[k+W])*u)/10};
const [px0,py0,PR,PNX,PNY]=PL.D.g,px1=px0+PNX*PR,py1=py0+PNY*PR,ex1=ex+ER*(EW-1),ey1=ey+ER*(EH-1);
const exact=(x,y)=>{if(PL.has(x,y))return PL.at(x,y);if(x>ex&&y<ey1){const a=(x-ex)/ER,b=(y-ey)/ER;if(a>=0&&b>=0&&a<EW-1&&b<EH-1)return cell(ET,EW,a|0,b|0,a-(a|0),b-(b|0));return 0}const a=(x-tx)/TR,b=(y-ty)/TR;if(a<0||b<0||a>=TW-1||b>=TH-1)return 0;const i=a|0,j=b|0,u=a-i,v=b-j,k=j*TW+i,A=HT[k],D=HT[k+TW+1];return(u>v?A+(HT[k+1]-A)*u+(D-HT[k+1])*v:A+(HT[k+TW]-A)*v+(D-HT[k+TW])*u)/10};
const sm01=t=>t<=0?0:t>=1?1:t*t*(3-2*t),bl=(H,W,Hr,x0,y0,R,x,y)=>{const a=(x-x0)/R,b=(y-y0)/R;if(a<0||b<0||a>=W-1||b>=Hr-1)return 0;const i=a|0,j=b|0,u=a-i,v=b-j,k=j*W+i;return((H[k]*(1-u)+H[k+1]*u)*(1-v)+(H[k+W]*(1-u)+H[k+W+1]*u)*v)/10};
const gyRaw=(x,y)=>{const hT=bl(HT,TW,TH,tx,ty,TR,x,y),dE=Math.min(x-ex,ex1-x,y-ey,ey1-y),wE=sm01(dE/12),h0=wE>0?hT+(bl(ET,EW,EH,ex,ey,ER,x,y)-hT)*wE:hT,dP=Math.min(x-px0,px1-x,y-py0,py1-y),wP=sm01(dP/12);return wP>0?h0+(PL.at(x,y)-h0)*wP:h0};
const gySmooth=(x,y)=>(gyRaw(x+1.5,y)+gyRaw(x-1.5,y)+gyRaw(x,y+1.5)+gyRaw(x,y-1.5))*.25;
w.setGround(exact,gySmooth);
const gy=w.gy;
for(const k of['outer','land','nile','green','pond','prom','rail'])if(L[k][0].length)w.flatFor(k,L[k]);
w.bank(L.bank[0]);w.addLand(L.bank[0]);await rest();
// ---- desert
{const xs=ground[2],ys=ground[3],h=ground[4],W=xs.length,H=ys.length,p=new Float32Array(W*H*3),ix=[];
 for(let j=0;j<H;j++)for(let i=0;i<W;i++){const k=j*W+i,z=h[k]/10;p[k*3]=xs[i];p[k*3+1]=z<.06?-.5:z;p[k*3+2]=-ys[j]}
 for(let j=0;j<H-1;j++)for(let i=0;i<W-1;i++){const a=j*W+i,b=a+1,c=a+W,d=c+1;if(Math.max(h[a],h[b],h[c],h[d])<1||PL.covers(xs[i],ys[j],xs[i+1],ys[j+1]))continue;ix.push(a,b,d,a,d,c)}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(p,3));g.setIndex(ix);g.computeVertexNormals();
 const DM=PL.mat,m=new T.Mesh(g,DM);
 for(const [[x0,y0,R_,Wn,Hn],hh] of[[east[0],east[1]],[east[2],east[3]]]){const p=new Float32Array(Wn*Hn*3),ix=[];for(let j=0;j<Hn;j++)for(let i=0;i<Wn;i++){const k=j*Wn+i,z=hh[k]/10;p[k*3]=x0+i*R_;p[k*3+1]=z<.06?-.5:z;p[k*3+2]=-(y0+j*R_)}for(let j=0;j<Hn-1;j++)for(let i=0;i<Wn-1;i++){const a=j*Wn+i,b=a+1,c=a+Wn,d=c+1;if(Math.max(hh[a],hh[b],hh[c],hh[d])<1)continue;ix.push(a,b,d,a,d,c)}const q=new T.BufferGeometry();q.setAttribute('position',new T.BufferAttribute(p,3));q.setIndex(ix);q.computeVertexNormals();const n=new T.Mesh(q,DM);n.renderOrder=14;n.receiveShadow=true;n.castShadow=!phone;S.add(n);mons.push(n);n.userData.ground=1}
 m.renderOrder=14;m.receiveShadow=true;m.castShadow=!phone;S.add(m);w.fogged(m);mons.push(m);m.userData.ground=1;await PL.build()}
// ---- streets as ribbons: flat ones join the painted layers, hill ones lie on the desert
let PM=null;const ribbons=async(s2,CELL)=>{const sets={side:new Map(),minor:new Map(),major:new Map(),walk:new Map()},hill={minor:new Map(),walk:new Map(),major:new Map(),path:new Map()};
 const strip=(map,pts,wd,z)=>{const n=pts.length;if(n<2)return;const m=pts[n>>1],k=Math.floor(m[0]/CELL)+','+Math.floor(m[1]/CELL);let o=map.get(k);if(!o)map.set(k,o={p:[],i:[]});const b=o.p.length/3,hw=wd/2;
  for(let i=0;i<n;i++){const a=pts[Math.max(0,i-1)],c=pts[Math.min(n-1,i+1)],q=pts[i];let dx=c[0]-a[0],dy=c[1]-a[1],l=Math.hypot(dx,dy)||1;dx/=l;dy/=l;let mt=1;if(i&&i<n-1){const ex=q[0]-a[0],ey=q[1]-a[1],el=Math.hypot(ex,ey)||1;mt=Math.min(1.6,1/Math.max(.5,Math.abs((ex*dx+ey*dy)/el)))}
   const e=i===0?-hw*.8:i===n-1?hw*.8:0,X=q[0]+dx*e,Y=q[1]+dy*e;for(const s of[1,-1]){const x=X-dy*hw*mt*s,y=Y+dx*hw*mt*s;o.p.push(x,z?gy(x,y)+z:0,-y)}if(i<n-1){const v=b+i*2;o.i.push(v,v+1,v+3,v,v+3,v+2)}}};
 let c=0;for(const [cl,wd,,br,f,wk,hid] of s2){if(br||hid)continue;const pts=[];for(let i=0;i<f.length;i+=2)pts.push([f[i]/10,f[i+1]/10]);const W=wd/10,k=cl<1?'side':wk?'walk':cl>1?'major':'minor';let top=0;for(const q of pts)top=Math.max(top,gy(q[0],q[1]));
  if(cl)strip(sets.side,pts,W+4.8);strip(sets[k],pts,W);
  if(top>.05&&!(cl<1&&pts[0][0]<-9700)){const d=[pts[0]];for(let i=1;i<pts.length;i++){const a=pts[i-1],b=pts[i],n=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/7);for(let j=1;j<=n;j++)d.push([a[0]+(b[0]-a[0])*j/n,a[1]+(b[1]-a[1])*j/n])}strip(hill[wk||cl<1?'path':k],d,W,.13)}
  if(++c%4000===0)await rest()}
 const geo=o=>{const g=new T.BufferGeometry(),p=new Float32Array(o.p),n=new Float32Array(p.length);for(let i=1;i<n.length;i+=3)n[i]=1;g.setAttribute('position',new T.BufferAttribute(p,3));g.setAttribute('normal',new T.BufferAttribute(n,3));g.setIndex(o.i);g.computeBoundingSphere();return g};
 for(const k in sets){for(const o of sets[k].values())w.near(w.flatGeo(k,geo(o)),k==='major'||k==='side'?(phone?9000:20000):phone?4200:7500);await rest()}
 PM=PM||shade(new T.MeshStandardMaterial({color:0x9c8765,roughness:1,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3}),'',w.wp,'','diffuseColor.rgb*=tx2(vP.xz,6.,3.)*(.8+ns(vP.xz*.3)*.25);bmp(vP.xz/3.,6.,.001);');
 for(const k in hill)for(const o of hill[k].values()){const g=geo(o);let m;if(k==='path'){m=new T.Mesh(g,PM);m.receiveShadow=true;S.add(m)}else{m=w.flatGeo(k,g,true)}m.renderOrder=15;w.near(m,5200)}};await ribbons(s2,900);
w.bridges(L.bridges[0]);w.domes(L.domes[0],L.minarets[0]);await rest();
// ---- pyramids
const PY=buildPyramids(w,PL,L.pyramids[0]),PYR=PY.PYR;for(const [nm,x,y,side,h,,an] of L.pyramids[0]){const cs=Math.cos(an),sn=Math.sin(an),r=[];for(const [a,b] of[[1,1],[-1,1],[-1,-1],[1,-1]])r.push(Math.round((x+(a*cs-b*sn)*side/2)*10),Math.round((y+(a*sn+b*cs)*side/2)*10));w.addSolid([Math.round(h*10),'w',nm,0,[r],9])}await rest();
w.onFrame(PY.frame);const RD=buildRoads(w,PL);await furnish(w,PL);describe(w,PL,RD);initProps(w,PL,RD).then(p=>{w.onFrame(p.frame);w.changed()}).catch(e=>console.error(e));
await rest();w.trees(L.trees0[0],'');await rest();
w.life.addGiza(s2,L);w.addBuildings(b2.filter(b=>!(b[4][0].length&&PL.has(b[4][0][0]/10,b[4][0][1]/10)&&inRing(AREA,b[4][0][0]/10,b[4][0][1]/10)&&(b[5]===4||/Boat/i.test(b[2])))));
// ---- the rest of the city, nearest parts first
const more=async note=>{const [lay,st,list]=await Promise.all([get('fill_layers.json'),get('fill_streets.json'),get('fill_index.json')]),F=Object.fromEntries(lay.map(r=>[r[0],r.slice(1)]));await rest();
 for(const k of['land','field','nile','green','pond','prom','rail'])if(F[k][0].length){w.flatFor(k,F[k]);await rest()}
 w.bank(F.bank[0]);w.addLand(F.bank[0]);await ribbons(st,1800);w.bridges(F.bridges[0]);w.domes(F.domes[0],F.minarets[0]);await rest();w.trees(F.trees0[0],'');await rest();w.life.addGiza(st,F);
 const SR='mfwgtex',left=[...list];let wait=null;const near=()=>left.splice(left.reduce((b,c,i)=>Math.hypot(c[1]-cam.position.x,-c[2]-cam.position.z)<Math.hypot(left[b][1]-cam.position.x,-left[b][2]-cam.position.z)?i:b,0),1)[0];
 while(left.length||wait){const cur=wait||get(near()[0]);wait=left.length?get(near()[0]):null;const {n,v}=await cur;let i=0,out=[];while(i<v.length){const h=v[i++],s=SR[v[i++]],nm=n[v[i++]],f=v[i++],R=v[i++],rg=[];for(let r=0;r<R;r++){const c=v[i++],p=new Array(c*2);let x=0,y=0;for(let k=0;k<c;k++){p[k*2]=x+=v[i++];p[k*2+1]=y+=v[i++]}rg.push(p)}out.push([h,s,nm,f&1,rg,f>>1]);if(out.length>=2500){w.addBuildings(out);out=[];await rest()}}w.addBuildings(out);note();await rest()}};
w.gem?.build();return{PYR,rest:more}}
