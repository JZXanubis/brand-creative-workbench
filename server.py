"""仅回环地址。静态及图片均走白名单，没有任意文件服务。"""
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import threading, json, io, mimetypes, os, sys, traceback, webbrowser, zipfile
from functools import lru_cache
from PIL import Image, ImageOps, UnidentifiedImageError
from urllib.parse import urlsplit
import brief, studio as s, library, writing
HOST='127.0.0.1'
PORT=int(os.environ.get('BCW_PORT') or '17852')
if not 1024 <= PORT <= 65535:
    raise ValueError('BCW_PORT must be in the range 1024-65535')
ADDR=f'http://{HOST}:{PORT}'
STATIC={'index.html','app.js','brief.js','library.js','style.css','editor.js','assets.js','copy.js','providers.js','designer.js','ideas.js','direct.js','catalog.js','planner.js','production.js','plog.js'}
gate=threading.Semaphore(2)

def encoded(image,fmt='PNG'):
    out=io.BytesIO()
    image.save(out,fmt,compress_level=2,quality=90)
    return out.getvalue()

@lru_cache(256)
def thumb(key):
    im=ImageOps.exif_transpose(Image.open(s.asset(key)))
    im.thumbnail((360,360))
    return encoded(im,'WEBP')

def check(p,i):
    problems=s.issues(p,i)
    if problems: raise ValueError(p['pages'][i]['name']+' · '+' / '.join(problems))

def report(p):
    gaps=s.brief.gaps(p)
    records=['内部核对 · 请勿发布',p['name']+'  '+p['ratio']+'  v'+str(p['rev']),
             '待业务确认' if not all(gaps.values()) else '请复核发布条件']
    records.extend(k+'　'+(v or '待确认') for k,v in gaps.items())
    records.append('仅作本地复核，不自动发布。请另核业务状态与发布时效。')
    brand=p.get('brand',{})
    label='品牌标识' if brand.get('logo') else '未设品牌标识'
    for i,q in enumerate(p['pages']):
        records+=['',f"{i+1:02}  {q['name']}  "+('已定稿' if q.get('final') else '待审稿')]
        records+=[brief.literal(p,q),label+' · 画幅 '+(q.get('ratio') or p['ratio'])+' · '+brief.corner(p,q)]
    return '\n'.join(records)

def copytext(p):
    return writing.text(p)

def render(p,i,mode='full',export=False):
    import engine
    if export: check(p,i)
    im,info=engine.render(p,i,mode)
    if export and info['warnings']: raise ValueError(p['pages'][i]['name']+' · '+' / '.join(info['warnings']))
    return im,info

def bundle(p):
    out=io.BytesIO()
    if not p['pages']: raise ValueError('请先添加页面')
    with zipfile.ZipFile(out,'w') as z:
        for i,q in enumerate(p['pages']):
            im,_=render(p,i,export=True)
            z.writestr(f'待发布/{i+1:02}.png',encoded(im))
        z.writestr('待发布/发布文案.txt',copytext(p).encode('utf-8-sig'))

    return out.getvalue()

def call(cmd,d):
    if cmd.startswith('plog-'):
        import plog
        return plog.call(cmd,d)
    if cmd=='literal': return brief.literal(d['p'],d['p']['pages'][d['i']])
    if cmd in ('plan','build'):
        import planning
        return planning.plan(d) if cmd=='plan' else planning.build(d['draft'])
    if cmd in ('index','suggest'):
        import catalog
        brand=d.get('brand') or s.BCW
        if cmd=='index': return catalog.index(d)
        if brand.get('id')!=s.BCW['id'] or not os.environ.get('BCW_LIBRARY'): return []
        return catalog.suggest(d['kind'],d['ratio'])
    if cmd.startswith('model-'):
        import providers
        return providers.call(cmd,d)
    if cmd=='design':
        import designer
        return designer.preview(d['p'])
    if cmd=='angles': return writing.angles(d['p'])
    if cmd=='clean': return writing.clean(d['p'])
    if cmd=='brand': return s.brands(d['brand'])
    if cmd=='brands': return s.brands()
    if cmd=='docx': return brief.parse(brief.docx_text(d))
    if cmd=='parse': return brief.parse(d['text'],d.get('brand'))
    if cmd=='init': return s.initialize(d['p'],d.get('style'))
    if cmd=='empty': return s.initialize(dict(name='',pages=[],raw='',expected=0,fields=[],warnings=[],brand=d.get('brand') or s.BCW.copy()))
    if cmd=='db':
        brand=d.get('brand') or s.BCW
        shared=brand.get('id')==s.BCW['id'] and bool(os.environ.get('BCW_LIBRARY'))
        result=library.catalog() if shared else dict(notes=[],stats={})
        return dict(result,picks=[],configured=bool(result.get('enabled')),presets=s.presets(brand))
    if cmd=='analysis': return library.analysis(d['keys'])
    if cmd=='prompts': return brief.prompts(d['p'])
    if cmd=='copy': return brief.copywriting(d['p'],d['p']['angle'])
    if cmd=='report': return report(d['p'])
    if cmd=='save': return s.snapshot(d['p'],d['label'])
    if cmd=='list': return s.listing(d.get('id'),d.get('brand'))
    if cmd=='load': return s.load(d['id'],d.get('rev'))
    if cmd=='import': return s.ingest(d)
    if cmd=='pick': return s.ingest(s.asset(d['id']).read_bytes())
    raise ValueError('不支持的操作')

class Handler(BaseHTTPRequestHandler):
    def log_message(self,*args): pass
    def send(self,data,kind='application/json',status=200,info=None):
        if kind=='application/json': data=json.dumps(data,ensure_ascii=False).encode()
        self.send_response(status)
        self.send_header('Content-Type',kind)
        self.send_header('Content-Length',str(len(data)))
        self.send_header('X-Content-Type-Options','nosniff')
        self.send_header('Cache-Control','no-store')
        self.send_header('Cross-Origin-Resource-Policy','same-origin')
        self.send_header('Content-Security-Policy',"default-src 'self'; img-src 'self' blob: data:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'; connect-src 'self'")
        if info: self.send_header('X-Render',json.dumps(info))
        self.end_headers()
        self.wfile.write(data)
    def handle_req(self,post=False):
        if self.headers.get('Host')!=f'{HOST}:{PORT}' or self.headers.get('Origin',ADDR)!=ADDR:
            return self.send('仅供本机使用',status=403)
        path=urlsplit(self.path).path
        if not post:
            name=path[1:] if path!='/' else 'index.html'
            if name in STATIC:
                return self.send((s.ROOT/'web'/name).read_bytes(),'text/javascript' if name.endswith('.js') else mimetypes.guess_type(name)[0])
            if path=='/health': return self.send({'service':'brand-creative-workbench','pid':os.getpid(),'version':'2.2','build':os.environ.get('BCW_BUILD','dev')})
            if path.startswith('/thumb/'): return self.send(thumb(path[7:]),'image/webp')
            if path.startswith('/img/'):
                fp=s.asset(path[5:])
                with Image.open(fp) as im: kind=im.get_format_mimetype()
                return self.send(fp.read_bytes(),kind)
            return self.send('无此页面',status=404)
        if not path.startswith('/api/') or self.headers.get('X-Studio')!='local': return self.send('访问被拒绝',status=403)
        size=int(self.headers.get('Content-Length',0))
        if not 0<size<=64*1024*1024: raise ValueError('请求为空或过大')
        cmd=path[5:]
        raw=self.rfile.read(size)
        d=raw if cmd in ['docx','import'] else json.loads(raw)
        if cmd in ('plog-file','plog-zip'):
            return self.send(call(cmd,d),'image/png' if cmd=='plog-file' else 'application/zip')
        if cmd=='stop':
            self.send(True)
            threading.Thread(target=self.server.shutdown).start()
            return
        if cmd in ['preview','png','bundle','designer']:
            with gate:
                if cmd=='designer':
                    import designer
                    return self.send(designer.bundle(d['p']),'application/zip')
                if cmd=='bundle': return self.send(bundle(d['p']),'application/zip')
                im,info=render(d['p'],int(d['i']),d.get('mode','full') if cmd=='preview' else 'full',cmd=='png')
                if cmd=='preview' and d.get('small'):
                    im.thumbnail((400,400))
                    return self.send(encoded(im),'image/png',info=info)
                return self.send(encoded(im),'image/png',info=info)
        return self.send(call(cmd,d))
    def do_GET(self):
        try: self.handle_req(self.command=='POST')
        except (BrokenPipeError,ConnectionResetError,ConnectionAbortedError): pass
        except UnidentifiedImageError: self.send('图片无法识别，请选择有效的 JPEG、PNG 或 WebP',status=400)
        except ValueError as e: self.send(str(e)[:300],status=400)
        except FileNotFoundError: self.send('文件缺失，请检查原件或重新导入',status=404)
        except Exception:
            traceback.print_exc()
            self.send('请检查文件格式、字体、页面配置及素材是否可读',status=400)
    do_POST=do_GET

if __name__=='__main__':
    with ThreadingHTTPServer((HOST,PORT),Handler) as http:
        print(ADDR,flush=True)
        if '--open' in sys.argv: webbrowser.open(ADDR)
        try: http.serve_forever()
        except KeyboardInterrupt: pass
