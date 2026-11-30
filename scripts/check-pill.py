import glob

path = sorted(glob.glob(r'X:\janus\dist\assets\index-*.css'))[-1]
text = open(path, encoding='utf-8').read()
print(path)
print('--r-pill:999px:', '--r-pill:999px' in text)
print('button pill:', '.button{border-radius:var(--r-pill)' in text or 'border-radius:var(--r-pill)' in text)
i = text.find('.button{')
print(text[i:i+260])
