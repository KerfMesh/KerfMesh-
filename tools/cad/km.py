"""Local exchange, feature authoring and measurement in a disposable worker."""
import argparse
import json
import os
from pathlib import Path
import resource
import subprocess
import sys
import tempfile
import time

def load(path):
    if not path:return {}
    p=Path(path)
    if p.stat().st_size>16*1024**2:raise ValueError('JSON size limit')
    return json.loads(p.read_text(encoding='utf8'))

def process(args,out):
    resource.setrlimit(resource.RLIMIT_CPU,(90,90))
    resource.setrlimit(resource.RLIMIT_FSIZE,(64*1024**2,)*2)
    start=time.monotonic()
    from exchange import read
    from measure import report
    from display import glb
    source=Path(args.file)
    extra={}
    if args.mode=='author':
        from history import build,references
        recipe=load(source)
        item=build(recipe)
        extra['topology']=references(recipe,item,load(args.previous) if args.previous else None)
        item[1].exportStep(str(out/'model.step'))
        units,entries=['mm'],[item]
        (out/'history.json').write_bytes(source.read_bytes())
    else:
        if args.previous:raise ValueError('Previous report is for feature history only')
        units,entries=read(source)
    if sum(len(r[0]['faces']) for r in entries)>25000:raise ValueError('Document face limit')
    parsed=time.monotonic()
    requests=load(args.queries)
    data=report(entries,requests)
    if 'sections' in requests:
        from sections import sections
        data['sections']=sections(entries,requests['sections'],out)
    (out/'display.glb').write_bytes(glb(entries))
    data.update(extra,sourceUnits=units,worker=dict(loadSeconds=parsed-start,
        throughDisplaySeconds=time.monotonic()-start,peakRSSKiB=resource.getrusage(resource.RUSAGE_SELF).ru_maxrss))
    text=json.dumps(data,allow_nan=False,indent=2)
    if len(text.encode())>16*1024**2:raise ValueError('Report size limit')
    (out/'report.json').write_text(text,encoding='utf8')

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('mode',choices=['inspect','author'])
    parser.add_argument('file')
    parser.add_argument('output',type=Path)
    parser.add_argument('--previous')
    parser.add_argument('--queries')
    args=parser.parse_args()
    target=args.output.absolute()
    if target.exists() or target.is_symlink():raise FileExistsError(target)
    with tempfile.TemporaryDirectory(dir=target.parent) as temp:
        env=dict(os.environ,OPENBLAS_NUM_THREADS='1',OMP_NUM_THREADS='1')
        subprocess.run([sys.executable,str(Path(__file__).with_name('worker.py')),temp,json.dumps(vars(args),default=str)],
                       timeout=120,check=True,env=env)
        target.mkdir()
        try:
            moved=[]
            for path in Path(temp).iterdir():
                moved.append(path.rename(target/path.name))
        except Exception:
            for copied in moved:copied.unlink(missing_ok=True)
            target.rmdir()
            raise
    print(target/'report.json')

if __name__=='__main__':main()
