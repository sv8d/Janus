from PIL import Image

src = Image.open('/janus/januslogo.png').convert('RGBA')

def make(size):
    out = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    ratio = src.width / src.height
    w = int(size * ratio)
    h = size
    resized = src.resize((w, h), Image.LANCZOS)
    out.paste(resized, ((size - w) // 2, 0), resized)
    return out

make(32).save('/janus/src-tauri/icons/32x32.png')
make(128).save('/janus/src-tauri/icons/128x128.png')
make(256).save('/janus/src-tauri/icons/128x128@2x.png')
make(256).save('/janus/src-tauri/icons/256x256.png')
make(512).save('/janus/src-tauri/icons/512x512.png')
make(512).save('/janus/src-tauri/icons/icon.png')
make(512).save('/janus/src-tauri/icons/icon.ico', sizes=[(16, 16), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)])

for p in ['/janus/src-tauri/icons/32x32.png', '/janus/src-tauri/icons/128x128.png', '/janus/src-tauri/icons/128x128@2x.png', '/janus/src-tauri/icons/icon.ico', '/janus/src-tauri/icons/icon.png']:
    im = Image.open(p)
    print(p, im.size, im.mode)
print('icons done')
