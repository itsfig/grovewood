#!/usr/bin/env python3
"""Run before every release, after the last change: puts the version and a fingerprint of each code file in index.html
(js/state.js?v=0.1.113&h=1a2b3c...). sw.js checks the file it gets against it, so a half-updated site can never leave a
player with an old file under the new version (0.1.113). functions/test.js fails if this wasn't run."""
import hashlib, json, os, re
root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
ver = json.load(open(os.path.join(root, 'version.json')))['v']
p = os.path.join(root, 'index.html'); s = open(p, encoding='utf-8').read(); n = 0
def one(m):
    global n; n += 1
    h = hashlib.sha256(open(os.path.join(root, m[2]), 'rb').read()).hexdigest()[:16]
    return f'{m[1]}="{m[2]}?v={ver}&amp;h={h}"'
s = re.sub(r'(src|href)="((?:js/[\w.-]+\.js|styles\.css|story\.css))\?v=[^"]*"', one, s)
open(p, 'w', encoding='utf-8').write(s); print(n, 'files stamped for', ver)
