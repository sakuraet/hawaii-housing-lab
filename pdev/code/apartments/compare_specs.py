import numpy as np, pandas as pd
from scipy.optimize import minimize
P=pd.read_pickle('apt_panel.pkl')
P['lnR']=np.log(P.R.clip(0.2,5)); P['lnu']=np.log(P.max_units.clip(lower=1)); P['net']=(P.max_units-P.exist).clip(lower=0)
y=P.ev.values.astype(float); T=P['T'].values
lg=lambda z:1/(1+np.exp(-z))
def fitX(X,y,T):
    f=lambda t:(lambda q:-(y*np.log(q)+(1-y)*np.log(1-q)).sum())(np.clip(1-(1-lg(X@t))**T,1e-12,1-1e-12))
    return minimize(f,np.r_[np.log(y.mean()),np.zeros(X.shape[1]-1)],method='BFGS').x
ll=lambda q,y:-(y*np.log(np.clip(q,1e-12,1))+(1-y)*np.log(np.clip(1-q,1e-12,1))).sum()
SPECS={'flat':[], 'R':['lnR'], 'R+size':['lnR','lnu'], 'R+size+condo+gov':['lnR','lnu','condo','gov'], 'size only':['lnu'],'size+condo+gov':['lnu','condo','gov']}
plat=P.tmk8.str[:5].values; up,inv=np.unique(plat,return_inverse=True)
rows=[]
for name,cols in SPECS.items():
    X=np.c_[np.ones(len(P)),P[cols].values] if cols else np.ones((len(P),1))
    # leave-one-year-out
    qy=np.zeros(len(P))
    for Y in range(2017,2026):
        m=(P.Y!=Y).values; qy[~m]=1-(1-lg(X[~m]@fitX(X[m],y[m],T[m])))**T[~m]
    # 5-fold by plat, 3 reps
    lls=[]
    for rep in range(3):
        f=np.random.default_rng(40+rep).integers(0,5,len(up))[inv]; q=np.zeros(len(P))
        for k in range(5):
            m=f!=k; q[~m]=1-(1-lg(X[~m]@fitX(X[m],y[m],T[m])))**T[~m]
        lls.append(ll(q,y))
    th=fitX(X,y,T)
    # unit-weighted check: predicted vs observed units by year (leave-one-year-out), using feasim max_units as project size proxy
    py=pd.DataFrame({'Y':P.Y,'q':qy,'ev':y,'evu':P.evu,'u':P.max_units}).groupby('Y').apply(lambda g:pd.Series({'obs_proj':g.ev.sum(),'pred_proj':g.q.sum(),'obs_units':g.evu.sum(),'pred_units':(g.q*g.u).sum()}),include_groups=False)
    rows.append(dict(spec=name,cv_year_ll=round(ll(qy,y),1),cv_plat_ll=round(np.mean(lls),1),coef=np.round(th,3).tolist(),
        proj_obs=int(py.obs_proj.sum()),proj_pred=round(py.pred_proj.sum(),1),units_obs=int(py.obs_units.sum()),units_pred=round(py.pred_units.sum())))
R=pd.DataFrame(rows); print(R.to_string(index=False))
