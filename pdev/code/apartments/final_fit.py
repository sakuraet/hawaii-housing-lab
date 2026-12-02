import numpy as np, pandas as pd, json
from scipy.optimize import minimize
P=pd.read_pickle('apt_panel.pkl')
P['lnR']=np.log(P.R.clip(0.2,5)); P['core']=(P.tmk8.str[0]=='2').astype(float); P['net']=(P.max_units-P.exist).clip(lower=0)
y=P.ev.values.astype(float); T=P['T'].values; X=np.c_[np.ones(len(P)),P.lnR,P.core]
lg=lambda z:1/(1+np.exp(-z))
def fitX(X,y,T,w=None,t0=None):
    w=np.ones(len(y)) if w is None else w
    f=lambda t:(lambda q:-(w*(y*np.log(q)+(1-y)*np.log(1-q))).sum())(np.clip(1-(1-lg(X@t))**T,1e-12,1-1e-12))
    return minimize(f,t0 if t0 is not None else np.r_[np.log(y.mean()),np.zeros(X.shape[1]-1)],method='BFGS').x
th=fitX(X,y,T)
def tab(mask_tr,mask_te):
    t=fitX(X[mask_tr],y[mask_tr],T[mask_tr]); q=1-(1-lg(X[mask_te]@t))**T[mask_te]; d=P[mask_te]
    return dict(obs_proj=int(y[mask_te].sum()),pred_proj=round(q.sum(),1),obs_units=int(d.evu.sum()),pred_units_max=round((q*d.max_units).sum()),pred_units_net=round((q*d.net).sum()))
out={'coef':th.round(3).tolist()}
out['halves']=[('2017-21 -> 2022-25',tab(P.Y.between(2017,2021).values,P.Y.between(2022,2025).values)),('2022-25 -> 2017-21',tab(P.Y.between(2022,2025).values,P.Y.between(2017,2021).values))]
zone=P.tmk8.str[0].values
out['zones']=[(z,tab(zone!=z,zone==z)) for z in sorted(set(zone)) if (zone==z).sum()>2000 and z!='2']
plat=P.tmk8.str[:5].values; up,inv=np.unique(plat,return_inverse=True); rng=np.random.default_rng(7); Bt=[]
for r in range(200):
    w=rng.poisson(1.0,len(up))[inv].astype(float); Bt.append(fitX(X,y,T,w,th))
Bt=np.array(Bt); out['sd']=Bt.std(0).round(3).tolist(); out['slope_p05_p95']=np.percentile(Bt[:,1],[5,95]).round(2).tolist()
np.save('boot.npy',Bt)
print(json.dumps(out,indent=1))
json.dump(out,open('apt_fit.json','w'),indent=1)
