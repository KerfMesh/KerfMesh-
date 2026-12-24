"""Internal entry point for km.py."""
from km import process,Path,json,sys,argparse
if __name__=='__main__':
    process(argparse.Namespace(**json.loads(sys.argv[2])),Path(sys.argv[1]))
