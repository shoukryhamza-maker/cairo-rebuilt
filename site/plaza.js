// Where people can be: a half-metre map of the ground in 32 m tiles, drawn from the footprints, streets, water, bridges and
// trees the first time someone comes near, and kept. From it come the open places: squares, forecourts, promenades, lawns.
export const WALL=1,ROAD=2,WET=4,RAMP=8,PAVE=16,GRASS=32,PATH=64,NOPE=128,NWALL=256,NWET=512,NBR=1024,KERB=2048,BLOCK=WALL|ROAD|WET|RAMP|NOPE;
const TS=32,C=.5,MG=8,N=TS/C+MG*2,CO=8;// each tile carries a 4 m rim of its neighbours; CO half-metres make one coarse cell
const HS=(a,b)=>{const x=Math.sin(a*127.1+b*311.7)*43758.5453;return x-Math.floor(x)};
export function initGround(w,X){
 const {gy,BL,grid,gk,GRID,inBuilding,onLand,L}=w,{E,nearEdges,project,okV,laneAt,flow,parks,side,trees,inSite}=X,tiles=new Map(),lay=[];
 // map layers as triangles: rivers and ponds, paved promenades, lawns, fields and railways
 const add=(l,bit)=>{if(!l||!l[0]||!l[0].length)return;const [p,ix]=l,n=ix.length/3,b=new Float32Array(n*4);for(let i=0;i<n;i++){const a=ix[i*3]*2,c=ix[i*3+1]*2,d=ix[i*3+2]*2;b[i*4]=Math.min(p[a],p[c],p[d])/10;b[i*4+1]=Math.min(p[a+1],p[c+1],p[d+1])/10;b[i*4+2]=Math.max(p[a],p[c],p[d])/10;b[i*4+3]=Math.max(p[a+1],p[c+1],p[d+1])/10}lay.push({p,ix,b,n,bit})};
 const land=g=>{for(const [k,b] of[['nile',WET],['pond',WET],['prom',PAVE],['green',GRASS],['field',NOPE],['rail',NOPE]])add(g[k],b);tiles.clear()};land(L);
 // how far from the middle the traffic of a street reaches, left and right: beyond this one is out of its way
 const reach=(e,k)=>{if(e.nd)return e.nd;const h=e.w/2-.1,nd=[0,0];if(!okV(e))return[0,0];for(const d of[1,-1]){const f=flow(e,k);if(f&&f!==d)continue;for(const lane of[.1,.9]){const o=laneAt(e,k,{lane,d})*d,hw=e.w>=9.5?1.32:1.02;nd[0]=Math.max(nd[0],o+hw);nd[1]=Math.max(nd[1],hw-o)}}if(parks(e))nd[side(k)>0?0:1]=h;nd[0]=Math.min(h,nd[0]+.1);nd[1]=Math.min(h,nd[1]+.1);
  // where there is a pavement the whole roadway belongs to the cars; without one people keep to the wall, clear of the lanes
  if(!e.br){const f=[1,-1].map(sd=>{let n=0,c=0;for(let s=1;s<e.len;s+=3){c++;if(X.roomAt(e,s,sd)>=h+.2)n++}return n>=c*.35});if(f[0]||f[1])nd[0]=nd[1]=h}
  return e.nd=nd};
 const off=(e,x,y)=>{let bd=1e9,l=0;for(let i=1;i<e.p.length;i++){const A=e.p[i-1],B=e.p[i],dx=B[0]-A[0],dy=B[1]-A[1],q=dx*dx+dy*dy||1,t=Math.max(0,Math.min(1,((x-A[0])*dx+(y-A[1])*dy)/q)),X=x-A[0]-dx*t,Y=y-A[1]-dy*t,d=X*X+Y*Y;if(d<bd){bd=d;l=dx*Y-dy*X>=0?1:-1}}return[Math.sqrt(bd),l]};
 const build=(ti,tj)=>{const x0=ti*TS-MG*C,y0=tj*TS-MG*C,x1=x0+N*C,y1=y0+N*C,b=new Uint16Array(N*N),t={b,es:[],br:[],tr:[],open:[],x:(ti+.5)*TS,y:(tj+.5)*TS},cl=v=>v<0?0:v>N?N:v;
  // houses, by scan lines through every ring at once, so courtyards stay open
  const seen=new Set(),xs=[];for(let i=Math.floor(x0/GRID);i<=Math.floor(x1/GRID);i++)for(let j=Math.floor(y0/GRID);j<=Math.floor(y1/GRID);j++)for(const q of grid.get(gk(i+2000,j+2000))||[])seen.add(q);
  for(const q of seen)for(let r=0;r<N;r++){const Y=(y0+(r+.5)*C)*10;xs.length=0;for(const g of BL[q][4])for(let i=0,j=g.length-2;i<g.length;j=i,i+=2)if((g[i+1]>Y)!==(g[j+1]>Y))xs.push((g[j]-g[i])*(Y-g[i+1])/(g[j+1]-g[i+1])+g[i]);if(!xs.length)continue;xs.sort((a,c)=>a-c);for(let i=0;i+1<xs.length;i+=2)for(let c=cl(Math.round((xs[i]/10-x0)/C)),e=cl(Math.round((xs[i+1]/10-x0)/C));c<e;c++)b[r*N+c]|=WALL}
  for(const l of lay)for(let i=0;i<l.n;i++){const o=i*4,B=l.b;if(B[o]>x1||B[o+2]<x0||B[o+1]>y1||B[o+3]<y0)continue;const p=l.p,v=[0,1,2].map(k=>l.ix[i*3+k]*2);for(let r=cl(Math.floor((B[o+1]-y0)/C));r<cl(Math.ceil((B[o+3]-y0)/C)+1);r++){const Y=(y0+(r+.5)*C)*10;let a=1e9,c=-1e9;for(let k=0;k<3;k++){const u=v[k],z=v[(k+1)%3];if((p[u+1]>Y)!==(p[z+1]>Y)){const X=((p[z]-p[u])*(Y-p[u+1])/(p[z+1]-p[u+1])+p[u])/10;a=Math.min(a,X);c=Math.max(c,X)}}for(let q=cl(Math.round((a-x0)/C)),e=cl(Math.round((c-x0)/C));q<e;q++)b[r*N+q]|=l.bit}}
  const cx=t.x,cy=t.y;let level=inSite(cx,cy)?1:0;
  for(const k of nearEdges(cx,cy,TS*.75+12,()=>true)){const e=E[k];if(e.br){t.br.push(k);if(okV(e))for(let i=1;i<e.p.length;i++){const A=e.p[i-1],B=e.p[i],dx=B[0]-A[0],dy=B[1]-A[1],q=Math.hypot(dx,dy)||1,m=e.w/2;// where a bridge road runs level with the ground it is a road like any other
    if(Math.min(A[2]-gy(A[0],A[1]),B[2]-gy(B[0],B[1]))<1.3)for(let r=cl(Math.floor((Math.min(A[1],B[1])-m-y0)/C)),r1=cl(Math.ceil((Math.max(A[1],B[1])+m-y0)/C));r<r1;r++)for(let c=cl(Math.floor((Math.min(A[0],B[0])-m-x0)/C)),c1=cl(Math.ceil((Math.max(A[0],B[0])+m-x0)/C));c<c1;c++){const X=x0+(c+.5)*C-A[0],Y=y0+(r+.5)*C-A[1],s=(X*dx+Y*dy)/q;if(s>=-.3&&s<=q+.3&&Math.abs(dx*Y-dy*X)/q<m&&A[2]+(B[2]-A[2])*s/q-gy(X+A[0],Y+A[1])<1.3)b[r*N+c]|=ROAD}}continue}const rc=reach(e,k),v=okV(e),h=e.w/2,m=(e.c===0?h:h+1.9);let any=false;
   for(let i=1;i<e.p.length;i++){const A=e.p[i-1],B=e.p[i],dx=B[0]-A[0],dy=B[1]-A[1],q=Math.hypot(dx,dy)||1,ux=dx/q,uy=dy/q;for(let r=cl(Math.floor((Math.min(A[1],B[1])-m-y0)/C)),r1=cl(Math.ceil((Math.max(A[1],B[1])+m-y0)/C));r<r1;r++)for(let c=cl(Math.floor((Math.min(A[0],B[0])-m-x0)/C)),c1=cl(Math.ceil((Math.max(A[0],B[0])+m-x0)/C));c<c1;c++){const X=x0+(c+.5)*C-A[0],Y=y0+(r+.5)*C-A[1],s=X*ux+Y*uy;let l=ux*Y-uy*X,d=Math.abs(l);if(s<0)d=Math.hypot(d,s);else if(s>q)d=Math.hypot(d,s-q);if(d>m)continue;any=true;let z=PATH;if(v){const g=d-rc[l>=0?0:1];z|=g<-.36?ROAD:g<.36?KERB:0}b[r*N+c]|=z}}if(any&&v)t.es.push(k)}
  // bridges, their ramps and piers, as whatever hit() says they are
  if(t.br.length)for(let r=0;r<N;r++)for(let c=0;c<N;c++){const X=x0+(c+.5)*C,Y=y0+(r+.5)*C;for(const k of t.br)if(off(E[k],X,Y)[0]<E[k].w/2+3){b[r*N+c]|=NBR;if(w.bridges?.hit(X,Y,gy(X,Y)+.1,.3))b[r*N+c]|=RAMP;break}}
  // the flanks of steep ground are no place to stroll
  let lo=1e9,hi=-1e9;for(const [a,c] of[[0,0],[1,0],[0,1],[1,1],[.5,.5]]){const z=gy(x0+a*N*C,y0+c*N*C);lo=Math.min(lo,z);hi=Math.max(hi,z)}
  if(hi-lo>1)for(let r=0;r<N;r+=2)for(let c=0;c<N;c+=2){const X=x0+(c+1)*C,Y=y0+(r+1)*C;if(Math.max(Math.abs(gy(X+1,Y)-gy(X-1,Y)),Math.abs(gy(X,Y+1)-gy(X,Y-1)))>.9)for(const q of[0,1,N,N+1])b[r*N+c+q]|=NOPE}
  for(const [a,on] of trees)if(on())for(let i=0;i<a.length;i+=3){const X=a[i]/10,Y=a[i+1]/10;if(X>x0&&X<x1&&Y>y0&&Y<y1)t.tr.push(X,Y)}
  for(let r=0;r<N;r++)for(let c=0;c<N;c++){const v=b[r*N+c];if(v&(WALL|WET)){if(v&WET)t.wet=1;const z=(v&WALL?NWALL:0)|(v&WET?NWET:0);for(let a=Math.max(0,r-1);a<=Math.min(N-1,r+1);a++)for(let d=Math.max(0,c-1);d<=Math.min(N-1,c+1);d++)b[a*N+d]|=z}}
  // coarse cells that are clear, and clear all round: open ground
  const n=N/CO,cf=new Uint8Array(n*n);for(let r=0;r<n;r++)for(let c=0;c<n;c++){let q=0,g=0,p=0,s=0;for(let a=0;a<CO;a++)for(let d=0;d<CO;d++){const v=b[(r*CO+a)*N+c*CO+d];if(v&BLOCK)q++;if(v&GRASS)g++;if(v&PAVE)p++;if(v&PATH)s++}cf[r*n+c]=q>3?0:1|(g>32?2:0)|(p>32?4:0)|(s>14?8:0)}
  for(let r=1;r<n-1;r++)for(let c=1;c<n-1;c++){const v=cf[r*n+c];if(!v)continue;let k=0;for(let a=-1;a<2;a++)for(let d=-1;d<2;d++)if(cf[(r+a)*n+c+d])k++;if(k<8)continue;const X=x0+(c+.5)*CO*C,Y=y0+(r+.5)*CO*C;t.open.push([X,Y,v,(v&4?1.5:v&2?.55:1)*(v&8?1.25:1)])}
  // yards that no street comes near are not public
  t.all=t.open;if(t.open.length&&!level){const ks=nearEdges(cx,cy,70,e=>!e.br&&e.c<3);t.open=t.open.filter(o=>o[2]&12||ks.some(k=>project(E[k],o[0],o[1]).d<34))}
  // people gather in some corners and leave others empty
  for(const o of t.all){const u=o[0]/19,v=o[1]/19,i=Math.floor(u),j=Math.floor(v),f=u-i,g=v-j,a=f*f*(3-2*f),c=g*g*(3-2*g),h=(p,q)=>HS(p*3.1+7,q*5.3+1),k=(h(i,j)*(1-a)+h(i+1,j)*a)*(1-c)+(h(i,j+1)*(1-a)+h(i+1,j+1)*a)*c;o[3]*=.12+3.2*k*k*k}
  return t};
 const key=(i,j)=>(i+4000)*8192+j+4000,peek=(x,y)=>tiles.get(key(Math.floor(x/TS),Math.floor(y/TS))),main=(i,j)=>Math.abs(i*TS)<2330&&Math.abs(j*TS)<1600,make=(i,j)=>{const k=key(i,j);let t=tiles.get(k);const st=w.blStamp?w.blStamp((i+.5)*TS,(j+.5)*TS,TS):BL.length;if(!t||t.nb!==st&&!main(i,j)){if(tiles.size>1500)for(const q of tiles.keys()){tiles.delete(q);if(tiles.size<1200)break}tiles.set(k,t=build(i,j));t.id=k;t.nb=st}return t};
 const bits=(x,y,t=peek(x,y))=>t?t.b[(Math.floor(y/C)-Math.floor(y/TS)*TS/C+MG)*N+Math.floor(x/C)-Math.floor(x/TS)*TS/C+MG]:-1;
 // is a point on a carriageway? the map answers, and next to the kerb the street itself does
 const road=(x,y)=>{const t=peek(x,y);if(!t)return false;const v=bits(x,y,t);if(v&ROAD)return true;if(!(v&KERB))return false;for(const k of t.es){const e=E[k],o=off(e,x,y);if(o[0]<e.nd[o[1]>0?0:1])return true}return false};
 // half a metre into the water, whatever the raster says about its edge
 const deep=(x,y)=>bits(x-.5,y)&WET&&bits(x+.5,y)&WET&&bits(x,y-.5)&WET&&bits(x,y+.5)&WET,wall=(x,y)=>{const v=bits(x,y);return v<0?inBuilding(x,y)>=0||!onLand(x,y):!!(v&NWALL&&inBuilding(x,y)>=0||v&NWET&&(v&WET&&deep(x,y)||!onLand(x,y)))};
 // may one walk straight from here to there? 0 no, 1 yes, 2 yes but across a street; a and b say where on the way the street is
 const via={a:0,b:0},line=(x0,y0,x1,y1)=>{const dx=x1-x0,dy=y1-y0,l=Math.hypot(dx,dy),n=Math.ceil(l/.45),nx=-dy/l*.3,ny=dx/l*.3;let r=0;via.a=2;via.b=-1;for(let i=1;i<=n;i++){const f=i/n,x=x0+dx*f,y=y0+dy*f;for(const s of[-1,1]){const v=bits(x+nx*s,y+ny*s);if(v<0||v&(WALL|WET|RAMP|NOPE))return 0}if(road(x,y)){r=1;if(f<via.a)via.a=f;via.b=f}}return r?2:1};
 return{land,make,peek,bits,road,wall,line,via,reach,off,tiles,TS,fresh:()=>tiles.clear()}}
