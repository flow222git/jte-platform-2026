import hashlib, json, subprocess, sys
from pathlib import Path
dest=Path(__file__).resolve().parent
repo=dict(zip(['jte-platform-2026'],sys.argv[1:]))
if len(repo)!=1:raise SystemExit('python3 prepare.py JTE_PATH')
for name,r in json.loads((dest/'sources-replay.json').read_text(encoding='utf8')).items():
    f=dest/name
    if not f.resolve().is_relative_to(dest):raise ValueError(name)
    b=subprocess.check_output(['git','-C',repo[r['repo']],'show',r['revision']+':'+r['file']])
    if hashlib.sha256(b).hexdigest()!=r['sha256']:raise SystemExit('Check revision for '+r['file'])
    f.parent.mkdir(exist_ok=True,parents=True)
    if f.exists() and f.read_bytes()!=b:raise SystemExit('Will not overwrite '+name)
    if not f.exists():f.write_bytes(b)
print('Source files checked.')
