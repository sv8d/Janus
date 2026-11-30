import os
import sqlite3

path = os.path.join(os.environ['APPDATA'], 'com.janus.clipboard', 'janus.sqlite')
con = sqlite3.connect(f'file:{path}?mode=ro', uri=True)
row = con.execute(
    "SELECT content FROM entries WHERE content_type='image' ORDER BY created_at DESC LIMIT 1"
).fetchone()
print(row[0] if row else '')
