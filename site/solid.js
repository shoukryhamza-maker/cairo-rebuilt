// Solid bodies: how deep two turned boxes overlap (0 when apart), and how a vehicle sits on sloping ground.
const HL=2.2,HW=.88;
export const depth=(ax,ay,aa,al,aw,bx,by,ba,bl=HL,bw=HW)=>{const dx=bx-ax,dy=by-ay;if(dx*dx+dy*dy>(al+aw+bl+bw)**2)return 0;const s=Math.sin(aa),c=-Math.cos(aa),S=Math.sin(ba),C=-Math.cos(ba),f=Math.abs(s*S+c*C),x=Math.abs(s*C-c*S);
 let d=al+bl*f+bw*x-Math.abs(dx*s+dy*c);if(d<=0)return 0;let e=aw+bl*x+bw*f-Math.abs(dx*c-dy*s);if(e<=0)return 0;d=Math.min(d,e);e=bl+al*f+aw*x-Math.abs(dx*S+dy*C);if(e<=0)return 0;d=Math.min(d,e);e=bw+al*x+aw*f-Math.abs(dx*C-dy*S);return e<=0?0:Math.min(d,e)};
// deepest overlap of vehicle o, placed at x,y,a, with the other vehicles around it (moving or parked)
export const crash=(near,H,o,x,y,a,m=0)=>{let k=0;near(H,x,y,6,p=>{if(p!==o&&Math.abs((p.pz??o.pz)-o.pz)<3){const d=depth(x,y,a,o.hl+m,o.hw+m,p.px,p.py,p.a,p.hl,p.hw);if(d>k)k=d}return false});return k};
const _bOut={pen:0,nx:0,ny:0,b:-1},_rOut={pen:0,nx:0,ny:0};
// exact circle vs rounded oriented box (heading a: forward=(sin a,-cos a), left=(-cos a,-sin a))
export const roundedOBBSDF=(x,y,r,cx,cy,a,hl,hw,rc=.24,out)=>{const s=Math.sin(a),c=-Math.cos(a),dx=x-cx,dy=y-cy,f=dx*s+dy*c,l=dx*c-dy*s;
 const sf=f<0?-1:1,sl=l<0?-1:1,af=f*sf,al=l*sl,rc0=rc>0?rc:0,cr=rc0<hl?(rc0<hw?rc0:hw):hl<hw?hl:hw,qf=af-(hl-cr),ql=al-(hw-cr);let pen,nf,nl;
 if(qf>0||ql>0){const of=qf>0?qf:0,ol=ql>0?ql:0,d=Math.hypot(of,ol);pen=r-(d-cr);if(pen<=0)return null;nf=of/d*sf;nl=ol/d*sl}
 else{pen=r-((qf>ql?qf:ql)-cr);if(pen<=0)return null;if(qf>ql){nf=sf;nl=0}else{nf=0;nl=sl}}
 const o=out||_rOut;o.pen=pen;o.nx=nf*s+nl*c;o.ny=nf*c-nl*s;return o};
// exact circle vs building polygons (outer + holes, even-odd rule); decimetres inside BL[b][4], metres outside
export const buildingSDF=(x,y,r,data,out)=>{const {BL,box,grid,gk,GRID}=data,i0=Math.floor((x-r)/GRID)+2000,i1=Math.floor((x+r)/GRID)+2000,j0=Math.floor((y-r)/GRID)+2000,j1=Math.floor((y+r)/GRID)+2000;
 const px=x*10,py=y*10,r10=r*10,r10_2=r10*r10;let bp=0,bnx=0,bny=0,bb=-1;
 for(let ci=i0;ci<=i1;ci++)for(let cj=j0;cj<=j1;cj++){const a=grid.get(gk(ci,cj));if(!a)continue;
  for(let q=0;q<a.length;q++){const b=a[q],o=b*4;if(x+r<box[o]||x-r>box[o+2]||y+r<box[o+1]||y-r>box[o+3])continue;
   const rings=BL[b][4];let inO=false,inH=false,md2=1e30,cdx=0,cdy=0,cex=0,cey=0,cel=0;
   for(let k=0;k<rings.length;k++){const rg=rings[k],n=rg.length;if(n<6)continue;let inside=false;
    for(let i=0,j=n-2;i<n;j=i,i+=2){const ax=rg[j],ay=rg[j+1],bx=rg[i],by=rg[i+1];
     if((ay>py)!==(by>py)&&px<(bx-ax)*(py-ay)/(by-ay)+ax)inside=!inside;
     const ex=bx-ax,ey=by-ay,l2=ex*ex+ey*ey;let t=l2>0?((px-ax)*ex+(py-ay)*ey)/l2:0;if(t<0)t=0;else if(t>1)t=1;
     const dx=px-(ax+ex*t),dy=py-(ay+ey*t),d2=dx*dx+dy*dy;if(d2<md2){md2=d2;cdx=dx;cdy=dy;cex=ex;cey=ey;cel=l2}}
    if(k===0)inO=inside;else if(inside)inH=true}
   if(md2===1e30)continue;const inside=inO&&!inH;if(!inside&&md2>=r10_2)continue;
   const d=Math.sqrt(md2),pen=inside?r+d*.1:r-d*.1;if(pen<=bp)continue;
   let nx,ny;if(d>1e-6){const sg=inside?-1:1;nx=cdx/d*sg;ny=cdy/d*sg}else{const el=Math.sqrt(cel)||1;nx=cey/el;ny=-cex/el}
   bp=pen;bnx=nx;bny=ny;bb=b}}
 if(bb<0)return null;const o=out||_bOut;o.pen=bp;o.nx=bnx;o.ny=bny;o.b=bb;return o};
// Bridges as solid things. hit() is asked "may something of radius r stand at x,y with its feet at height z?" and answers with a push direction, or null.
// Walls (parapets, railings, medians) and posts stop whoever is level with them; a deck too low to pass under is solid ground; high decks only stop you at their piers.
export const bridgeSolids=gy=>{const C=8,G=new Map(),D=[],W=[],P=[],out=[0,0],out3=[0,0,0],key=(i,j)=>i*65536+j,put=(x0,y0,x1,y1,v)=>{for(let i=Math.floor(x0/C);i<=Math.floor(x1/C);i++)for(let j=Math.floor(y0/C);j<=Math.floor(y1/C);j++){const k=key(i,j),a=G.get(k);a?a.push(v):G.set(k,[v])}},box=(ax,ay,bx,by,m,v)=>put(Math.min(ax,bx)-m,Math.min(ay,by)-m,Math.max(ax,bx)+m,Math.max(ay,by)+m,v);
 // one stretch of deck: ends with their heights, underside (or the ground, where the ramp is solid) and reach to the left and right, half the carriageway where there are raised pavements beside it; kind 0 deck, 1 wall, 2 post in the low bits of the index
 const deckSeg=(ax,ay,az,ab,bx,by,bz,bb,l0,r0,l1=l0,r1=r0,pave=0)=>{const l=Math.hypot(bx-ax,by-ay);if(l<.02)return;box(ax,ay,bx,by,Math.max(l0,r0,l1,r1)+1.5,D.length*3);D.push([ax,ay,(bx-ax)/l,(by-ay)/l,l,az,(bz-az)/l,ab,(bb-ab)/l,l0,(l1-l0)/l,r0,(r1-r0)/l,pave])};
 // a standing wall from height lo to hi at each end, half as thick as hw on both sides
 const wall=(ax,ay,alo,ahi,bx,by,blo,bhi,hw)=>{const l=Math.hypot(bx-ax,by-ay);if(l<.02)return;box(ax,ay,bx,by,hw+1.5,W.length*3+1);W.push([ax,ay,(bx-ax)/l,(by-ay)/l,l,alo,(blo-alo)/l,ahi,(bhi-ahi)/l,hw])};
 const pier=(x,y,ux,uy,hl,hw,z0=-1e3,z1=1e3)=>{const m=Math.hypot(hl,hw)+1.5;put(x-m,y-m,x+m,y+m,P.length*3+2);P.push([x,y,ux,uy,hl,hw,z0,z1])};
 const seg=(ax,ay,az,bx,by,bz,h)=>{deckSeg(ax,ay,az,az-1.3,bx,by,bz,bz-1.3,h,h);const l=Math.hypot(bx-ax,by-ay)||1,nx=-(by-ay)/l*h,ny=(bx-ax)/l*h;for(const s of[1,-1])wall(ax+nx*s,ay+ny*s,az-1.3,az+.9,bx+nx*s,by+ny*s,bz-1.3,bz+.9,.15)};
 const push=(x,y)=>{out[0]=x;out[1]=y;return out};
 const hitPen=(x,y,z,r=0,o)=>{const a=G.get(key(Math.floor(x/C),Math.floor(y/C)));if(!a)return null;let bd=0,bx=0,by=0;const top=z+1.75;
  for(let q=0;q<a.length;q++){const v=a[q],i=v/3|0,k=v-i*3;
   if(k===1){const w=W[i],dx=x-w[0],dy=y-w[1];let t=dx*w[2]+dy*w[3];if(t<-r||t>w[4]+r)continue;t=t<0?0:t>w[4]?w[4]:t;const l=dx*w[3]-dy*w[2],d=w[9]+r-(l<0?-l:l);if(d<=bd||top<w[5]+t*w[6]||z>w[7]+t*w[8]-.12)continue;bd=d;const g=l<0?-1:1;bx=w[3]*g;by=-w[2]*g}
   else if(k===0){const s=D[i],dx=x-s[0],dy=y-s[1],t=dx*s[2]+dy*s[3];if(t<-.02||t>s[4]+.02)continue;const zd=s[5]+t*s[6];if(z>zd-.6||top+.15<s[7]+t*s[8])continue;const l=dy*s[2]-dx*s[3],e=s[9]+t*s[10]+r-l,f=s[11]+t*s[12]+r+l;if(e<=0||f<=0)continue;const d=e<f?e:f;if(d>bd){bd=d;const g=e<f?1:-1;bx=-s[3]*g;by=s[2]*g}}
   else{const p=P[i];if(top<p[6]||z>p[7])continue;const dx=x-p[0],dy=y-p[1],f=dx*p[2]+dy*p[3],l=dx*p[3]-dy*p[2],e=p[4]+r-Math.abs(f),g=p[5]+r-Math.abs(l);if(e>0&&g>0){const d=e<g?e:g;if(d>bd){bd=d;if(e<g){const s=f<0?-1:1;bx=p[2]*s;by=p[3]*s}else{const s=l<0?-1:1;bx=p[3]*s;by=-p[2]*s}}}}}
  if(bd<=0)return null;const res=o||out3;res[0]=bx;res[1]=by;res[2]=bd;return res};
 const hit=(x,y,z,r=0)=>{const p=hitPen(x,y,z,r,out3);return p?push(p[0],p[1]):null};
 // the surface someone at height z stands on: the highest deck not more than a step above, or lo when there is none
 const deck=(x,y,z,lo,onBridge=false)=>{const a=G.get(key(Math.floor(x/C),Math.floor(y/C)));if(!a)return lo;let b=lo;const ceil=z+(onBridge?.65:.38);for(let q=0;q<a.length;q++){const v=a[q];if(v%3)continue;const s=D[v/3],dx=x-s[0],dy=y-s[1],t=dx*s[2]+dy*s[3];const l=dy*s[2]-dx*s[3],j=.05+.22*Math.abs(l);if(t<-j||t>s[4]+j)continue;let zd=s[5]+t*s[6];const L=s[9]+t*s[10],R=s[11]+t*s[12];if(l>L+.05||-l>R+.05)continue;const h=s[13];if(h){if(l>h&&L-h>1.3){const u=(l-h)/.22;zd+=.16*(u<1?u:1)}else if(-l>h&&R-h>1.3){const u=(-l-h)/.22;zd+=.16*(u<1?u:1)}}if(zd<ceil&&zd>b)b=zd}return b};
 // is this spot on a carriageway that runs level with the street (the foot of a ramp, the ends of Qasr el-Nil)? Nothing may stand there
 const low=(x,y)=>{const g=gy(x,y);return deck(x,y,g-.4,-1e3,true)>g-.6};
 return{hit,hitPen,deck,low,seg,deckSeg,wall,pier,segments:D,walls:W,piers:P}};
