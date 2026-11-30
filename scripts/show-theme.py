import os
import sqlite3

path = os.path.join(os.environ['APPDATA'], 'com.janus.clipboard', 'janus.sqlite')
con = sqlite3.connect(f'file:{path}?mode=ro', uri=True)
row = con.execute("SELECT value FROM settings WHERE key='app'").fetchone()
print(row[0] if row else 'no settings row')
