import numpy as np, pandas as pd, json
X='feasim-export/'
g=pd.read_pickle('../oahu_panel/hnl_panel.pkl'); g26=g[g.tax_year==2026].set_index('tmk8')[['L','B']]
u=pd.read_csv('units2024.tsv',sep='\t',dtype={'TMK':str}); u['tmk8']=u.TMK.str[1:]; units=u.groupby('tmk8').COUNT_Units.sum()
fit=json.load(open('apt_fit.json')); a,b,c=fit['coef']; Bt=np.load('boot.npy')
lg=lambda z:1/(1+np.exp(-z))
m=pd.read_pickle('../oahu_panel/main_permits.pkl')
def prep(df):
    d=df[df.locality=='hi-honolulu'].copy(); d['tmk8']=d.tmk.where(d.tmk.str.len()==8,d.tmk.str[1:]); d=d.set_index('tmk8').join(g26,how='inner')
    d['R']=d.value/(d.cost_excl_land+d.L+d.B); d['net']=(d.max_units-pd.Series(d.index,index=d.index).map(units).fillna(0)).clip(lower=0)
    return d
def units5(d,a,b,c): p=lg(a+b*np.log(d.R.clip(0.2,5))+c*(pd.Series(d.index,index=d.index).str[0]=='2')); return ((1-(1-p)**5)*d.net).sum()
S={}
for name,f,sc in [('baseline','feasim_baseline.csv',None),('parking','feasim_parking.csv',None),('fees','feasim_fees.csv',None),('fee_benchmark_50k','feasim_fee_benchmark_baseline.csv',None),('fee_benchmark_25k','feasim_fee_benchmark_cut.csv',None),('tod_base_same_parcels','feasim_tod_districts.csv','baseline_same_parcels'),('tod_full_approval','feasim_tod_districts.csv','tod_full_approval')]:
    d=pd.read_csv(X+f,dtype={'tmk':str})
    if sc: d=d[d.scenario==sc]
    d=prep(d); est=units5(d,a,b,c); bs=np.array([units5(d,t[0],t[1],t[2]) for t in Bt[:100]])
    S[name]=dict(parcels=len(d),net_units_capacity=int(d.net.sum()),share_R_gt_1_15=round((d.R>1.15).mean(),3),R_median=round(d.R.median(),3),units_5yr=round(est),units_5yr_p5_p95=np.percentile(bs,[5,95]).round().tolist(),_bs=bs)
base=S['baseline']
for k,v in S.items():
    ref=S['tod_base_same_parcels'] if k.startswith('tod') else S['fee_benchmark_50k'] if k=='fee_benchmark_25k' else base
    r=v['_bs']/ref['_bs']; v['ratio_to_its_baseline']=round(v['units_5yr']/ref['units_5yr'],3); v['ratio_p5_p95']=np.percentile(r,[5,95]).round(3).tolist()
for v in S.values(): v.pop('_bs')
# history: units in 5+ unit permits on the feasim Honolulu parcels
B=pd.read_csv(X+'feasim_baseline.csv',dtype={'tmk':str}); ids=set(B[B.locality=='hi-honolulu'].tmk.str[1:])
ev=m[(m.numunitsadd>=5)&m.tmks.isin(ids)].groupby('yr').numunitsadd.sum()
H={'2017-2025 per 5 yrs':round(ev.loc[2017:2025].sum()/8.5*5),'2005-2025 per 5 yrs':round(ev.loc[2005:2025].sum()/20.5*5)}
print(json.dumps(S,indent=1)); print(H)
json.dump({'scenarios':S,'history':H},open('scenarios.json','w'),indent=1)
