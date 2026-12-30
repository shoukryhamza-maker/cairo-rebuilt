"""rebuild only Al-Azhar and put it into the published site"""
exec(open('/home/claude/cairo/build_lm.py').read().split("if __name__")[0]);exec(open('/home/claude/cairo/lmk_azhar.py').read())
from shapely.geometry.polygon import orient
t=time.time();S='/home/claude/cairo-rebuilt/site/';m,so,c,z,clr=azhar(False);lo=azhar(True);print('built',m.tris(),lo[0].tris(),f'{time.time()-t:.0f}s',flush=True)
near=pack(m,c,z,mx=9.,R=7.);far=pack(lo[0],c,z,ao=True,mx=16.,R=9.);print('near',near['nt'],len(near['d'])//1000,'kB r',near['r'],'far',far['nt'],len(far['d'])//1000,'kB',f'{time.time()-t:.0f}s')
import subprocess
base=lambda f:json.loads(subprocess.check_output(['git','-C','/home/claude/cairo-rebuilt','show','ea90d9d:site/'+f]))
ring=lambda q:[[int(v) for k in list(r.coords)[:-1] for v in (round(k[0]*10),round(k[1]*10))] for r in [q.exterior,*q.interiors]]
flat=lambda s:[[round(h*10),ring(orient(p.simplify(.05),1))] for q,h in s for p in get_parts(q) if p.geom_type=='Polygon' and p.area>.15]
old={json.dumps(q) for q in flat(pickle.load(open('/home/claude/cairo/lm_out/azhar.pkl','rb'))[1])};sol=base('lm_solid.json');keep=[q for q in sol if json.dumps(q) not in old];new=flat(so);print('solids',len(sol),'old here',len(old),'removed',len(sol)-len(keep),'new',len(new))
F_=base('lm_far.json')
for q in F_:
    if q['id']=='azhar':q['r']=near['r'];q['far']=far
w=lambda f,o:json.dump(o,open(S+f,'w'),separators=(',',':'));w('lm_azhar.json',near);w('lm_far.json',F_);w('lm_solid.json',keep+new)
p_=WAYG['El Azhar Mosque'][0];Q=unit((2064,-293),(2137,-343));F=Fr(((2064+2014)/2,(-293-365)/2),Q);U=shapely.union_all([q for q,_ in so])
B_=json.load(open(S+'buildings.json'));near_=[]
for b in B_:
    r=b[4][0] if isinstance(b[4][0],list) else b[4]
    if b[5]!=9 and abs(r[0]/10-2085)<110 and abs(r[1]/10+345)<110:near_.append(Polygon([(r[k]/10,r[k+1]/10) for k in range(0,len(r),2)]).buffer(0))
for v in(8.7,4.9):
    l=shapely.LineString([F(-8,v),F(14,8.7),F(24,9.5),F(46,4)]).buffer(.35);print('way in at',v,'blocked by walls',round(l.intersection(U).area,2),'by houses',round(l.intersection(shapely.union_all(near_)).area,2))
