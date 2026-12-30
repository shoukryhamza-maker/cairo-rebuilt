"""Al-Azhar mosque from its measured plan (Creswell / Museum With No Frontiers) laid on the mapped outline, heights from photographs.
F: u runs from the main front towards Mecca, v to the north-east. G: the same, turned with the courtyard, origin in its middle."""
import inspect
_src=open('/home/claude/cairo/lmkA.py').read();_a=_src.index('def hypo(');_b=_src.index('def plain_kids(')
exec(_src[_a:_b].replace('def hypo(','def hypoE(').replace("spec['kids'](L,H,D)","spec['kids'](L,H,D,a,b)").replace("merlons(m,outer,z+H,spec.get('mer','step'),spec.get('mw',1.),spec.get('mh',1.2)","merlons(m,outer,z+H,'fleur',1.,1.1"))
MC=(1.05,1.,.92);MD=(.86,.74,.60);SC=(1.06,1.02,.95);BR=(.84,.62,.44)
def lozenge(m,x,y,z,h,r,n,rows,c0,c1,mat=STONE):
    dz=h/(rows/2+.0)
    for j in range(rows+1):
        for i in range(n):
            a=(i+(j%2)/2)/n*2*math.pi;w=math.pi/n;zc=z+j*dz/2;zb=max(z,zc-dz/2);zt=min(z+h,zc+dz/2);P=lambda q,zz:(x+r*math.cos(q),y+r*math.sin(q),zz);nn=lambda q:(math.cos(q),math.sin(q),0)
            v=[P(a-w,zc),P(a,zb),P(a,zt),P(a+w,zc)];m.add(np.array(v),np.array([nn(a-w),nn(a),nn(a),nn(a+w)]),[[0,1,2],[1,3,2]],mat,c0 if j%2 else c1)
def neck_bulb(m,x,y,z,top,r,rb,lo,col=(1.12,1.08,1.)):
    """the pear-shaped finial: a tapering neck, then the bulb"""
    h=top-z;m.lathe(x,y,z,[(r,0),(r*.86,h*.10),(r*.58,h*.28),(rb*.50,h*.44),(rb*.46,h*.52),(rb*.62,h*.555),(rb*.56,h*.58),(rb*.86,h*.66),(rb,h*.75),(rb*.90,h*.84),(rb*.52,h*.93),(rb*.16,h*.985),(.04,h)],8 if lo else 20,STONE,col)
    if not lo:finial(m,x,y,top-.08,.72)
def colonnade(m,x,y,z,h,r,lo,col=MC,core=.50):
    """open top storey: eight clustered columns round a slim core, arches above"""
    m.lathe(x,y,z,[(r*core,0),(r*core,h)],8,STONE,(.62,.55,.47),cap=False)
    for i in range(8):
        a=i/8*2*math.pi+math.pi/8;q=(x+r*.90*math.cos(a),y+r*.90*math.sin(a))
        m.lathe(*q,z,[(.20,0),(.15,.18),(.15,h*.72),(.22,h*.76)],4 if lo else 7,STONE,col,cap=False)
    P=ring_pts(8,8,r,math.pi/8)
    for i in range(8):
        fr,L=fr_edge(P[i]+np.array([x,y]),P[(i+1)%8]+np.array([x,y]),z);S=rect(0,h*.70,L,h);S=S if lo else S.difference(arch(L/2,L*.62,0,h*.93,'keel',4));m.extr(S,fr,-.22,0,STONE,col)
def shaft8(m,x,y,z,z1,r,lo,col=MC,kind='keel',r1=None):
    if lo:m.lathe(x,y,z,[(r,0),(r1 or r,z1-z)],8,STONE,col,smooth=False,rot=math.pi/8,cap=False)
    else:niche8(m,x,y,z,r,z1-z,8,STONE,col,kind=kind,wfrac=.60)
def sq_base(m,x,y,z,z1,z2,w,r8,ang,lo,col=MC,roundel=True):
    """square foot, then the sloping stage that turns it into eight sides"""
    c,s=math.cos(ang),math.sin(ang);Q=[(x+(a*c-b*s)*w/2,y+(a*s+b*c)*w/2) for a,b in((-1,-1),(1,-1),(1,1),(-1,1))]
    for i in range(4):
        fr,L=fr_edge(Q[i],Q[(i+1)%4],z);m.face(rect(0,0,L,z1-z),fr,STONE,col,[] if lo else [(rect(.2,z1-z-.75,L-.2,z1-z-.35),.1,STONE,(.85,.76,.64))])
    A=ring_pts(4,16,w/2,0);R_=np.array([[c,-s],[s,c]]);loft(m,x,y,A@R_.T,z1,ring_pts(8,16,r8*.95,0)@R_.T,z2,STONE,col)
    if not lo and roundel:
        for i in range(4):
            a=ang+i*math.pi/2;n=np.array([math.cos(a),math.sin(a),.12]);n/=np.linalg.norm(n);u=np.array([-math.sin(a),math.cos(a),0]);v=np.cross(n,u);d=(w/2+r8*.95)/2+.06;fr=(np.array([x+math.cos(a)*d,y+math.sin(a)*d,(z1+z2)/2]),u,v,n);R=(z2-z1)*.34
            m.extr(circ(0,0,R,16).difference(circ(0,0,R*.74,16)),fr,-.1,.07,STONE,(1.2,1.12,1.0),back=False);m.extr(Polygon([(R*.62*k*math.cos(t),R*.62*k*math.sin(t)) for i2 in range(16) for t,k in[(i2/16*2*math.pi,1 if i2%2 else .42)]]),fr,-.1,.05,STONE,(1.2,1.12,1.0),back=False)
def balc(m,x,y,zc,zf,r,R,lo,n=8):return balcony(m,x,y,zc,r,n,R/r,STONE,MC,lo=lo,h=zf-zc-.22)
def min_aqbugha(m,x,y,ang,lo):
    sq_base(m,x,y,.1,11.7,14.,3.7,1.55,ang,lo);shaft8(m,x,y,14.,18.4,1.5,lo);z=balc(m,x,y,18.4,20.8,1.45,2.35,lo)
    m.lathe(x,y,z,[(1.32,0),(1.32,.7)],16,STONE,MC,cap=False);(m.lathe(x,y,z+.7,[(1.27,0),(1.27,3.2)],8,STONE,MC,cap=False) if lo else lozenge(m,x,y,z+.7,3.2,1.28,12,8,(1.22,1.17,1.06),MD));m.lathe(x,y,z+3.9,[(1.32,0),(1.32,.35)],16,STONE,MC,cap=False)
    z=balc(m,x,y,25.05,26.5,1.28,1.95,lo);neck_bulb(m,x,y,z,30.6,1.12,.74,lo)
def min_qaytbay(m,x,y,ang,lo):
    sq_base(m,x,y,.1,11.2,12.4,4.2,1.85,ang,lo,roundel=False);shaft8(m,x,y,12.4,16.4,1.8,lo);z=balc(m,x,y,16.4,18.3,1.72,2.7,lo)
    m.lathe(x,y,z,[(1.5,0),(1.5,.5)],8,STONE,MC,smooth=False,rot=math.pi/8,cap=False);(m.lathe(x,y,z+.5,[(1.45,0),(1.45,2.9)],8,STONE,MC,cap=False) if lo else lozenge(m,x,y,z+.5,2.9,1.46,10,10,(1.16,1.1,1.),(.80,.69,.56)));m.lathe(x,y,z+3.4,[(1.5,0),(1.5,.5)],8,STONE,MC,smooth=False,rot=math.pi/8,cap=False)
    z=balc(m,x,y,22.2,23.9,1.45,2.25,lo);colonnade(m,x,y,z,3.5,1.28,lo);z=balc(m,x,y,27.4,28.7,1.2,1.8,lo);neck_bulb(m,x,y,z,33.6,1.05,.86,lo)
def min_ghuri(m,x,y,ang,lo):
    sq_base(m,x,y,.1,15.4,17.6,5.2,2.45,ang,lo,roundel=False);shaft8(m,x,y,17.6,22.,2.35,lo);z=balc(m,x,y,22.,24.3,2.25,3.35,lo)
    m.lathe(x,y,z,[(2.,0),(2.,.6)],12,STONE,MC,smooth=False,cap=False)
    if lo:m.lathe(x,y,z+.6,[(1.92,0),(1.92,4.8)],10,STONE,MC,cap=False)
    else:
        lozenge(m,x,y,z+.6,4.8,1.93,14,14,MC,(.90,.79,.66))
        for j in range(5):   # the blue tile arrows set into the shaft
            for i in range(14):
                a=(i+.5*(j%2))/14*2*math.pi;fr=(np.array([x+1.95*math.cos(a),y+1.95*math.sin(a),z+1.1+j*.86]),np.array([-math.sin(a),math.cos(a),0]),np.array([0,0,1.]),np.array([math.cos(a),math.sin(a),0]));m.flat(Polygon([(-.13,0),(0,-.22),(.13,0),(0,.30)]),fr,.05,FAI)
    m.lathe(x,y,z+5.4,[(2.,0),(2.,.5)],12,STONE,MC,smooth=False,cap=False);z=balc(m,x,y,30.3,32.1,1.98,2.75,lo);c,s=math.cos(ang),math.sin(ang)
    for k in(-1,1):   # two square shafts side by side, each with its own balcony and bulb
        X,Y=x-s*k*1.05,y+c*k*1.05;q=[(X+(a*c-b*s)*.82,Y+(a*s+b*c)*.82) for a,b in((-1,-1),(1,-1),(1,1),(-1,1))]
        for i in range(4):
            fr,L=fr_edge(q[i],q[(i+1)%4],z);S=rect(0,0,L,4.4);o=arch(L/2,.72,.5,3.1,'keel',4)
            if lo:m.flat(S,fr,0,STONE,MC)
            else:m.face(S,fr,STONE,MC,[(o,.5,STONE,(.34,.28,.22)),(rect(.1,3.8,L-.1,4.05),.06,STONE,(.85,.76,.64))])
        zz=balcony(m,X,Y,z+4.4,.86,8,1.28,STONE,MC,lo=lo,h=.75);neck_bulb(m,X,Y,zz,42.6,.74,.74,lo)
def azhar(lo=False):
    m=M();so=[];z=.1;p=orient_(WAYG['El Azhar Mosque'][0].simplify(1.6));Q=unit((2064,-293),(2137,-343));F=Fr(((2064+2014)/2,(-293-365)/2),Q);t=math.radians(3);G=Fr(F(46,3.7),F.u*math.cos(t)-F.v*math.sin(t))
    clean=lambda g:orient_(max(polys(g.buffer(-.05,join_style='mitre').buffer(.05,join_style='mitre')),key=lambda q:q.area))
    # west corner: the striped three-storey front of 1890s, with the riwaq of Abbas Hilmi behind it; a two-storey range down the south-west side
    T_=clean(p.intersection(F.poly(shapely.union_all([Bx(-3,-60,8.4,-1.6),Bx(-3,-60,20.7,-23.6)]))));R_=clean(p.intersection(F.poly(Bx(20.7,-60,92,-38.4))));K_=clean(p.intersection(F.poly(Bx(92,-60,111,-27.))));body=clean(p.difference(shapely.union_all([T_,R_,K_])));court=G.poly(Bx(-17.4,-24,17.4,24))
    H=10.3;front=lambda a,b:abs(F.inv(a)[0])<1.5 and abs(F.inv(b)[0])<1.5 and np.hypot(*(V2(a)-V2(b)))>9
    def kids(L,H,D,a,b):
        if front(a,b):
            K=[];at=lambda v:V2(a)@unit(a,b)*0+float((V2(F(0,v))-V2(a))@unit(a,b))
            for v in(39.2,29.8,20.4):
                x=at(v);w=5.3;teeth=[Bx(x-w/2+i*w/12+.06,7.85,x-w/2+(i+1)*w/12-.06,8.35) for i in range(12)]
                K.append((shapely.union_all([rect(x-w/2,.5,x+w/2,7.9),*[q.buffer(.001) for q in teeth]]),.22,STONE,(1.03,.98,.90),[(arch(x,2.15,.6,6.0,'pointed',9),.45,WOOD,(1.25,1.,.8),[(circ(x,5.35,.52,14),.08,GLASS)])]))
            return K+[win('rect',at(15.2)+k,5.6,.28,.9,.3) for k in(-.8,.8)]
        n=max(1,int(L/5.2));K=[]
        for i in range(n):
            x=(i+.5)*L/n
            if any(abs(x-d[0])<4. for d in D):continue
            K.append((stal(x,2.5,1.2,H*.72),.32,STONE,(.95,.92,.86),[win('rect',x,1.8,1.2,2.0,.3),win('pointed',x,5.0,1.1,2.1,.3)]))
        return K
    hypoE(m,so,body,court,z,H,dict(col=SC,kids=kids,doors=[(F(0,8.7),2.7,4.9),(F(0,4.9),2.7,4.9),(F(119.4,-42.2),3.,5.),(F(122.,9),2.6,4.6),(F(60,45),3.,5.)],bay=4.35,pier=.6,ath=.65,rise=.80,rows=3,qrows=8,qibla=G.u,sp=5.6,colm=.24,kind='keel',mer='step',mw=1.25,mh=1.6,amat=PLAS,acol=(1.34,1.42,1.62),floor=(1.18,1.16,1.12),carpet=(.30,.075,.06)),lo)
    if not lo:   # carved roundels and keel panels above the court arches, a pierced band under the crest
        for a,b in edges(court):
            fr,L=fr_edge(b,a,z);n=max(1,round(L/4.35))
            for i in range(n):
                x=(i+.5)*L/n;m.extr(circ(x,8.55,.55,16).difference(circ(x,8.55,.40,16)),fr,0,.09,PLAS,(1.46,1.55,1.78),back=False);m.extr(circ(x,8.55,.2,10),fr,0,.07,PLAS,(1.46,1.55,1.78),back=False)
                if i:m.extr(arch(i*L/n,1.1,6.4,2.2,'keel',5).difference(arch(i*L/n,.75,6.55,1.8,'keel',5)),fr,0,.09,PLAS,(1.46,1.55,1.78),back=False)
            m.extr(rect(0,9.0,L,9.78),fr,-.35,.03,PLAS,(1.34,1.42,1.62));m.extr(rect(0,9.4,L,9.55),fr,.03,.15,PLAS,(1.46,1.55,1.78),back=False)
    # raised centre of the prayer-hall front, facing the court, with al-Hafiz's dome behind it
    a,b=G(17.4,-5.4),G(17.4,5.4);fr,L=fr_edge(a,b,z)
    if fr[3][:2]@G.u>0:fr,L=fr_edge(b,a,z)
    PW=(1.34,1.42,1.62);ar=arch(L/2,3.7,-1,8.2,'keel',9);S=rect(0,0,L,12.4).difference(rect(-1,-1,L+1,6.1)).difference(ar);wn=[arch(L/2+k*2.1,.55,10.1,1.0,'keel',5) for k in(-1,0,1)]
    m.extr(S if lo else S.difference(shapely.union_all(wn)),fr,-.5,.28,PLAS,PW)
    if not lo:
        [m.flat(q,fr,-.35,GLASS) for q in wn];m.extr(rect(1.6,8.6,L-1.6,9.7).difference(rect(1.75,8.75,L-1.75,9.55)),fr,.28,.36,PLAS,(1.46,1.55,1.78),back=False)
        par=rect(0,12.4,L,13.4).difference(shapely.union_all([circ(.45+i*.62,12.9,.2,6) for i in range(int((L-.4)/.62))]));m.extr(par,fr,-.12,.12,PLAS,PW)
        for x in(0,L):o=fr[0]+fr[1]*x;m.lathe(o[0],o[1],z+12.4,[(.3,0),(.3,1.2),(.36,1.3),(.2,1.5),(.26,1.75),(.12,2.1),(.03,2.4)],8,PLAS,PW)
    # the main gate, Bab al-Muzayyinin: two round arches under bands of painted panels
    a,b=F(0,2.5),F(0,11.);fr,L=fr_edge(b,a,z)
    if fr[3][:2]@Q>0:fr,L=fr_edge(a,b,z)
    o,u,v,n=fr;f9=(o+n*.9,u,v,n);GH=11.1;S=rect(0,0,L,GH);x0=[L/2-1.9,L/2+1.9];ops=[arch(x,2.9,0,5.2,'round',12) for x in x0];GC=(1.06,.98,.86)
    S2=S.difference(shapely.union_all(ops));K=[]
    if not lo:
        K=[(rect(.5,9.0,L-.5,9.55),.10,STONE,(.52,.62,.72))]+[(rect(.5+i*(L-1)/7+.07,7.35,.5+(i+1)*(L-1)/7-.07,8.8),.09,STONE,((1.02,.90,.62),(.74,.80,.76))[i%2],[(circ(.5+(i+.5)*(L-1)/7,8.08,.36,12),.05,STONE,((.62,.72,.78),(1.08,.92,.60))[i%2])]) for i in range(7)]+[(rect(.5,6.6,L-.5,7.15),.10,STONE,(.60,.70,.80))]
    m.face(S2,f9,STONE,GC,K);m.rim(S,f9,-2.4,0,STONE,GC);m.flat(rect(0,H-.6,L,GH),f9,-2.4,STONE,W3,True);m.flat(af.affine_transform(Bx(0,-2.4,L,0),[u[0],n[0],u[1],n[1],f9[0][0],f9[0][1]]),UP,z+GH-.02,STONE,(.85,.80,.72))
    for q in ops:
        m.rim(q,f9,-.95,0,STONE,GC,inward=True)
        if not lo:
            x=q.centroid.x
            for k,(w,h,d) in enumerate(((3.6,5.55,.22),(3.25,5.37,.13))):m.extr(arch(x,w,0,h,'round',12).difference(arch(x,w-.3,-1,h+.85,'round',12)),f9,0,d,STONE,(1.18,1.12,1.) if k else (.95,.80,.62),back=False)
    if not lo:merlons(m,[(f9[0][:2],(f9[0]+u*L)[:2])],z+GH,'fleur',.95,1.05,.32,STONE,GC)
    for q in((0,.35),(L/2-.42,L/2+.42),(L-.35,L)):so.append((af.affine_transform(Bx(q[0],0,q[1],.9),[u[0],n[0],u[1],n[1],o[0],o[1]]),GH))
    # striped front: bands of red and pale stone, tall pale recesses with paired windows
    TH=15.2
    def abbas(i,L,H_,a,b):
        if L<5:return []
        nb=max(1,round(L/6.4));K=[]
        for j in range(nb):
            x=(j+.5)*L/nb;w=2.9;K.append((stal(x,w,.9,12.6),.34,STONE,(1.12,1.08,1.),[win('rect',x,1.6,1.35,2.5,.3),(rect(x-1.05,4.75,x+1.05,5.5),.07,STONE,(.92,.78,.6)),win('pointed',x-.52,6.1,.72,2.3,.3),win('pointed',x+.52,6.1,.72,2.3,.3),win('oc',x,8.55,0,.62,.3),win('rect',x-.52,10.6,.62,1.35,.28),win('rect',x+.52,10.6,.62,1.35,.28)]))
        U=shapely.union_all([k[0].buffer(.12) for k in K]);y=.9
        while y<H_-2.:
            s=rect(0,y,L,y+.52).difference(U);K+=[(q,0.,STONE,BR) for q in polys(s)];y+=1.04
        return K+[(rect(.2,H_-1.35,L-.2,H_-.95),.10,STONE,(.86,.76,.62))]
    solid_body(m,T_,z,TH,abbas,STONE,(1.10,1.05,.95),('fleur',.95,1.05),lo,corn=False,roofc=(.95,.92,.86));so.append((T_,TH))
    def rng(i,L,H_,a,b):
        n=max(1,int(L/3.7));return [] if L<5 else [win('rect',(j+.5)*L/n,yy,1.05,1.7,.28) for j in range(n) for yy in(1.7,6.0,10.6)]
    solid_body(m,R_,z,13.6,rng,PLAS,(1.14,1.10,1.02),None,lo,corn=False,roofc=(.95,.92,.86));solid_body(m,K_,z,13.,rng,PLAS,(1.14,1.10,1.02),('step',1.1,1.1),lo,corn=False,roofc=(.95,.92,.86));so+=[(R_,13.6),(K_,13.)]
    # minarets
    min_aqbugha(m,*F(6.6,14.6),F.a,lo);min_qaytbay(m,*F(22.6,4.5),G.a,lo);min_ghuri(m,*F(18.6,-18.6),F.a,lo)
    minaret(m,*F(119.2,17.6),z,31.,3.0,'ottoman',G.a,STONE,MC,lo=lo);minaret(m,*F(118.6,-37.6),z,32.,3.2,'ottoman',G.a,STONE,MC,lo=lo)
    for uv,w,h in(((6.6,14.6),3.7,14.),((22.6,4.5),4.2,12.),((18.6,-18.6),5.2,17.),((119.2,17.6),3.,16.),((118.6,-37.6),3.2,16.)):so.append((Fr(F(*uv),Q).poly(Bx(-w/2,-w/2,w/2,w/2)),h))
    # domes: ribbed one over the tomb chamber beside the gate, plain one in Aqbugha's madrasa, three on the axis, two at the sides
    DP=(1.2,1.16,1.08);dm=lambda uv,zz,r,mat,col,**k:dome(m,*uv,zz,r,'mamluk',mat,col,lo=lo,**k);oc=lambda uv,r,z0,z1,col=SC:m.lathe(*uv,z0,[(r,0),(r,z1-z0)],8,STONE,col,smooth=False,rot=F.a+math.pi/8)
    q=F(17.4,13.4);oc(q,4.2,H-.8,H+.7);dm(q,z+H+.6,3.3,STONE,(1.12,1.07,.97),drum=1.02,nw=12,ribs=26,hk=1.32)
    q=F(18.,29.5);m.prism(Fr(q,Q).poly(Bx(-3.4,-3.4,3.4,3.4)),z+H-.8,z+H+1.1,STONE,SC);dm(q,z+H+1.1,3.05,PLAS,DP,drum=.42,nw=8,hk=1.28)
    q=G(20.9,0);oc(q,2.9,H-.8,H+1.5,PW);dm(q,z+H+1.5,2.35,PLAS,DP,drum=.5,nw=8,hk=1.12)
    q=G(45.3,0);oc(q,3.2,H-.8,H+1.2,PW);dm(q,z+H+1.2,2.7,PLAS,DP,drum=.8,nw=10,ribs=0,hk=1.2)
    q=F(111.5,8.);oc(q,3.,H-.8,H+.9,PW);dm(q,z+H+.9,2.5,PLAS,DP,drum=.55,nw=8,hk=1.15)
    q=F(94.,49.5);oc(q,2.6,H-.8,H+.8);dm(q,z+H+.8,2.2,STONE,MC,drum=.5,nw=8,hk=1.25,ribs=0,chev=9)
    q=F(102.5,-33.);oc(q,3.6,12.4,14.);dm(q,z+14.,3.,STONE,(.98,.88,.74),drum=.35,nw=8,hk=1.15)
    # raised nave between the domes and the wooden roof lanterns that light the halls
    m.prism(G.poly(Bx(23.6,-2.9,42.2,2.9)),z+H-.7,z+H+.5,PLAS,DP)
    for u0,v0,ln in((26,13,8.),(26,-13,8.),(26,28,8.),(26,-28,8.),(38,13,8.),(38,-13,8.),(38,28,8.),(38,-28,8.),(-2,32.5,2.2),(10,32.5,2.2),(-12,32.5,2.2),(56,10,8.),(56,-12,8.),(56,30,8.)):
        g=G.poly(Bx(u0-1.1,v0-ln/2,u0+1.1,v0+ln/2));m.prism(g,z+H-.7,z+H+1.05,PLAS,DP,top=False);m.prism(g.buffer(.3,join_style='mitre'),z+H+1.05,z+H+1.25,PLAS,DP,bottom=True)
        if not lo:
            for a,b in edges(g):
                f2,L2=fr_edge(a,b,z+H);k=max(1,round(L2/.8));[m.flat(rect((j+.18)*L2/k,.05,(j+.82)*L2/k,.85),f2,.03,GLASS) for j in range(k)]
    # Abu al-Dahab: one broad stone dome on a square, galleries round it
    g=RELG[15921523].minimum_rotated_rectangle.buffer(-.2);E=edges(orient_(g));H=9.6
    def k2(i,L,H,a,b):return [(arch((j+.5)*L/6,2.6,.8,5.4,'round',9),.35,STONE,(.94,.9,.84),[win('round',(j+.5)*L/6,1.3,1.6,3.9,.3)]) for j in range(6)]
    solid_body(m,orient_(g),z,H,k2,STONE,(1.02,.96,.86),('fleur',1.,1.3),lo);G=Fr(g.centroid.coords[0],unit(*E[0]));m.prism(G.poly(Bx(-9.6,-9.6,9.6,9.6)),z+H-1,z+H+4.5,STONE,(1.02,.96,.86));m.lathe(*G(0,0),z+H+4.5,[(9.7,0),(9.4,3.4)],16,STONE,(1.02,.96,.86),smooth=False);dome(m,*G(0,0),z+H+7.9,8.6,'mamluk',STONE,(1.02,.96,.86),drum=.25,nw=16,hk=.92,lo=lo);so.append((g,18))
    q=G(min(14,abs(G.inv(E[0][0])[0])-3),-abs(G.inv(E[0][0])[1])+3);minaret(m,*q,z,31.,4.6,'mamluk',G.a,STONE,(1.02,.96,.86),lo=lo,top='bulb')
    return m,so,p.centroid.coords[0],0.,[p.buffer(1.2),g.buffer(1.2)]
