"""One-time bootstrap for an isolated, credential-free translation runner."""
import hashlib
import os
import requests
import subprocess
from pathlib import Path
from huggingface_hub import hf_hub_download, list_repo_files

url="https://api.github.com/repos/ggml-org/llama.cpp/releases/tags/b13562"
release=requests.get(url,timeout=30)
release.raise_for_status()
assets=release.json()['assets']
asset=next(a for a in assets if a['name'].endswith('bin-ubuntu-x64.tar.gz'))
print(asset['name'],flush=True)
blob=requests.get(asset['browser_download_url'],timeout=90)
blob.raise_for_status()
assert 'sha256:'+hashlib.sha256(blob.content).hexdigest()==asset['digest']
Path('/tmp/llama').mkdir(exist_ok=True)
subprocess.run(['tar','xzf','-','--strip-components=1','-C','/tmp/llama'],input=blob.content,check=True)
for repo in ['tencent/HY-MT1.5-1.8B-GGUF','bartowski/tencent_HY-MT1.5-1.8B-GGUF','unsloth/HY-MT1.5-1.8B-GGUF']:
    try:
        files=list_repo_files(repo)
        names=[f for f in files if f.lower().endswith('.gguf') and 'q4_k_m' in f.lower()]
        if not names: names=[f for f in files if f.lower().endswith('.gguf') and 'q4' in f.lower()]
        if not names: continue
        print(repo, names[0],flush=True)
        path=hf_hub_download(repo,names[0])
        os.symlink(path,'/tmp/mt.gguf')
        break
    except Exception as exc:
        print(type(exc).__name__,repo,flush=True)
else:
    raise RuntimeError('No local MT weights')
