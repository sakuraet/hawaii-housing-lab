# Apartment-zone panel on feasim's own profit ratio.
# Feasim gives today's value and cost (excluding land). For tax year Y, value is scaled by the Honolulu house price index
# and cost by the construction materials price index, both at Q4 of Y-1 relative to 2025Q2 (the latest quarter available);
# land and building are that year's assessed values. Outcome: a permit for a new building of 5+ units in calendar year Y.
import numpy as np, pandas as pd
from fred_q import HPI, PPI, parse
X='feasim-export/'
hpi,ppi=parse(HPI),parse(PPI); now=pd.Period('2025Q2','Q')
g=pd.read_pickle('../oahu_panel/hnl_panel.pkl'); m=pd.read_pickle('../oahu_panel/main_permits.pkl')
u=pd.read_csv('units2024.tsv',sep='\t',dtype={'TMK':str}); u['tmk8']=u.TMK.str[1:]; units=u.groupby('tmk8').COUNT_Units.sum()
def load(f,scen=None):
    d=pd.read_csv(X+f,dtype={'tmk':str}); d=d[d.locality=='hi-honolulu']
    if scen: d=d[d.scenario==scen]
    d['tmk8']=d.tmk.str[1:]; return d.set_index('tmk8')
B=load('feasim_baseline.csv')
ev=m[m.numunitsadd>=5]; evset=set(zip(ev.tmks,ev.yr)); evu=ev.groupby(['tmks','yr']).numunitsadd.sum()
rows=[]
for Y in range(2017,2026):
    q=pd.Period(f'{Y-1}Q4','Q'); fv=hpi[q]/hpi[now]; fc=ppi[q]/ppi[now]
    x=B[['zone_class','lot_sqft','max_units','value','cost_excl_land']].join(g[g.tax_year==Y].set_index('tmk8')[['L','B','EX','nrec']],how='inner')
    prior=set(ev[(ev.yr>=Y-5)&(ev.yr<Y)].tmks); x=x[~x.index.isin(prior)]
    x['R']=x.value*fv/(x.cost_excl_land*fc+x.L+x.B)
    x['ev']=[(t,Y) in evset for t in x.index]; x['evu']=[evu.get((t,Y),0) for t in x.index]
    x['Y']=Y; x['T']=0.5 if Y==2025 else 1.0; rows.append(x)
P=pd.concat(rows); P.index.name='tmk8'; P=P.reset_index()
P['condo']=(P.nrec>1).astype(float); P['gov']=(P.EX>=0.5*(P.L+P.B)).astype(float)
P['exist']=P.tmk8.map(units).fillna(0); P['lnbl']=np.log((P.B+1000)/P.L.clip(lower=1000))
P.to_pickle('apt_panel.pkl')
print('lot-years',len(P),'parcels',P.tmk8.nunique(),'events',int(P.ev.sum()),'units',int(P.evu.sum()))
print(P.groupby('Y').agg(n=('ev','size'),ev=('ev','sum'),units=('evu','sum'),Rmed=('R','median'),Rgt115=('R',lambda r:(r>1.15).mean())).round(3).to_string())
for c in ['condo','gov']: print(c, P.groupby(c).agg(n=('ev','size'),ev=('ev','sum')).to_dict())
print('events by R band'); print(P.groupby(pd.cut(P.R,[0,0.7,0.85,1,1.1,1.2,1.3,5])).agg(n=('ev','size'),ev=('ev','sum'),units=('evu','sum')).assign(rate=lambda t:t.ev/t.n).to_string())
