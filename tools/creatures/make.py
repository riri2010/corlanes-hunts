"""python make.py bigfoot [--quick] [out.glb]     needs: pip install bpy==4.5.* numpy scipy scikit-image pillow (Python 3.11)"""
import sys, os, importlib
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from build import build
a = [x for x in sys.argv[1:] if not x.startswith('--')]; name = a[0]; m = importlib.import_module(name); quick = '--quick' in sys.argv
out = a[1] if len(a) > 1 else os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'assets', 'models', name + '.glb'); os.makedirs(os.path.dirname(os.path.abspath(out)), exist_ok=True)
build(m.make(), out, quick=quick, **({**m.OPTS, **m.QUICK} if quick else m.OPTS))
