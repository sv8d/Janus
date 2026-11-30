import os
import sqlite3
from collections import Counter

path = os.path.join(os.environ['APPDATA'], 'com.janus.clipboard', 'janus.sqlite')
con = sqlite3.connect(f'file:{path}?mode=ro', uri=True)
images = con.execute("SELECT content FROM entries WHERE content_type='image'").fetchall()
hashes = Counter()
for (file_path,) in images:
    try:
        with open(file_path, 'rb') as handle:
            import hashlib
            hashes[hashlib.sha256(handle.read()).hexdigest()] += 1
    except OSError:
        pass
print('all entries:', con.execute('SELECT COUNT(*) FROM entries').fetchone()[0])
print('image entries:', len(images))
print('distinct image bytes:', len(hashes))
print('duplicate groups:', sum(1 for count in hashes.values() if count > 1))
