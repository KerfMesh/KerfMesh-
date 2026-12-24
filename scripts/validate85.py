"""Independent, optional development checks using SciPy and ezdxf. No network."""
import json
import subprocess
import tempfile
from pathlib import Path
import ezdxf
import numpy as np
from scipy.linalg import eigh
from scipy.integrate import solve_ivp

# A consistent mass, two-node Hermite element model independent of the SDK.
L, E, I, rhoA = 2., 210e9, .05*.1**3/12, 7850*.05*.1
def frequency(n):
    h=L/n
    K=E*I/h**3*np.array([[12,6*h,-12,6*h],[6*h,4*h*h,-6*h,2*h*h],
                         [-12,-6*h,12,-6*h],[6*h,2*h*h,-6*h,4*h*h]])
    M=rhoA*h/420*np.array([[156,22*h,54,-13*h],[22*h,4*h*h,13*h,-3*h*h],
                          [54,13*h,156,-22*h],[-13*h,-3*h*h,-22*h,4*h*h]])
    A=np.zeros((2*n+2,2*n+2))
    B=np.zeros_like(A)
    for i in range(n):
        j=slice(2*i,2*i+4)
        A[j,j]+=K
        B[j,j]+=M
    keep=[i for i in range(2*n+2) if i not in (0,2*n)]
    ix=np.ix_(keep,keep)
    return np.sqrt(eigh(A[ix],B[ix],subset_by_index=[0,0])[0][0])/(2*np.pi)

program="""
import {initial} from './src/addins/sketch/model.ts'
import {drawingDXF} from './src/addins/sketch/sheet.ts'
import {solve,spec} from './src/addins/beam/model.ts'
import {responseCases} from './src/sdk/response.ts'
const beam=solve({id:'compare',values:spec.presets['Steel reference']})
const result=responseCases(beam,[{id:'A',totalN:1000,horizontalN:30,sliderKg:10,
 pair:{first:'shoe',second:'seat',source:'test',coefficient:.2}}]).cases[0]
const d=initial('plate')
console.log(JSON.stringify({result,files:['Extrude','Revolve'].map(mode=>drawingDXF({...d,mode,formMm:.08,annotation:'Deburr edges'}))}))
"""
data=json.loads(subprocess.check_output(['node','--import','tsx','--input-type=module','-e',program]))
with tempfile.TemporaryDirectory() as folder:
    for text in data['files']:
        p=Path(folder)/'proof.dxf'
        p.write_bytes(text.encode('ascii'))
        doc=ezdxf.readfile(p)
        assert doc.units==4 and not doc.audit().errors
        assert {'SECTION','DETAIL','DIM','PROFILE','NOTES','HATCH'} <= {e.dxf.layer for e in doc.modelspace()}
        print('DXF millimetres, entities',len(doc.modelspace()))
r=data['result']
freq=[float(frequency(n)) for n in (4,8,16,32)]
errors=[abs(f-r['modeHz']) for f in freq]
assert all(a>b for a,b in zip(errors,errors[1:])) and errors[-1]<1e-5
ts=np.array([x['t'] for x in r['history']])
def velocity(t,y):
    return [y[1],1000*np.pi/(2*rhoA*L)-(2*np.pi*freq[-1])**2*y[0]]
ref=solve_ivp(velocity,(0,ts[-1]),[0,0],t_eval=ts,rtol=1e-11,atol=1e-13)
error=max(abs(ref.y[0]-np.array([s['q'] for s in r['history']])))
assert ref.success and error<5e-8
print('FEM Hz',freq,'SDK Hz',r['modeHz'],'max transient difference m',error)
