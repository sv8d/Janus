import glob

for path in glob.glob(r'X:\janus\dist\assets\index-*.js'):
    text = open(path, encoding='utf-8').read()
    print(path, 'snippet-language' in text, 'overview__greeting' in text, 'snippet-row' in text)
