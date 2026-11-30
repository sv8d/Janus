import os
import sqlite3
import sys

path = os.path.join(os.environ['APPDATA'], 'com.janus.clipboard', 'janus.sqlite')
con = sqlite3.connect(f'file:{path}?mode=ro', uri=True)
count = con.execute('SELECT COUNT(*) FROM entries WHERE content = ?', (sys.argv[1],)).fetchone()[0]
print('captured=', count)
