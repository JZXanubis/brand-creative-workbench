"""本地项目快照与不可变素材。客户端只持有随机项目编号或素材摘要。"""
from pathlib import Path
import os, io, json, hashlib, re, uuid, sqlite3, time
from contextlib import closing
from PIL import Image, ImageOps
import brief, library

ROOT = Path(__file__).resolve().parent
def _data_dir():
    location = os.environ.get('BCW_DATA', '').strip()
    folder = Path(location) if location else ROOT / 'data'
    if folder.drive.startswith('\\\\') or (folder.root and not folder.drive):
        raise ValueError('请指定本机数据目录')
    return folder.resolve()


DATA = _data_dir()
ASSETS = DATA / 'assets'
DB = DATA / 'workbench.sqlite3'
if any(p.resolve().parent != DATA for p in (DB, ASSETS)):
    raise ValueError('数据目录不允许链接到外部文件或目录')
ASSETS.mkdir(exist_ok=True, parents=True)
PICKS = {}
LOGO = None
PRESETS = {
 '电影暗调':dict(spot=24,cx=76,cy=38,radius=34,side=50,window=0,temp=8,green=0,vignette=32,grain=16,
                space=85,edge=51,soft=24,light=False,seed=1973),
 '柔和日光':dict(spot=14,cx=73,cy=32,radius=38,side=24,window=47,temp=54,green=0,vignette=12,grain=11,
                space=99,edge=51,soft=21,light=True,seed=1973)}
BCW = dict(id='bcw',name='未命名品牌',industry='',tone='',color='#334155',refs=[],logo='')
RATIOS = ('4:3','3:4','1:1','2:3','9:16')
SIZES = {'4:3':(2400,1800),'3:4':(1800,2400),'1:1':(1800,1800),'2:3':(1600,2400),'9:16':(1350,2400)}

def uid():
    return uuid.uuid4().hex[:16]

def asset(key):
    if re.fullmatch('a[0-9a-f]{64}',key):
        path=ASSETS/key
        if path.resolve().parent==ASSETS and path.is_file(): return path
    elif re.fullmatch('x[0-9a-f]{16}',key):
        file=library.paths().get(key)
        if file and library.allowed(file): return file
    raise ValueError('素材缺失，请重新导入并指定用途')

def ingest(b):
    if len(b)>60*1024*1024: raise ValueError('单图上限 60 MB')
    with Image.open(io.BytesIO(b),formats=['JPEG','PNG','WEBP']) as im:
        if im.width*im.height > 48000000: raise ValueError('请先缩小至 4800 万像素以内')
        key='a'+hashlib.sha256(b).hexdigest()
        im=ImageOps.exif_transpose(im)
        alpha='A' in im.getbands() and im.getchannel('A').getextrema()[0]<220
        if not (ASSETS/key).exists():
            tmp=ASSETS/(uid()+'.tmp')
            tmp.write_bytes(b)
            tmp.replace(ASSETS/key)
        sample=im.convert('RGB')
        sample.thumbnail((180,180))
        quant=sample.quantize(colors=5)
        palette=quant.getpalette()
        colors=['#%02x%02x%02x'%tuple(palette[n*3:n*3+3]) for count,n in sorted(quant.getcolors(),reverse=True)]
        return dict(id=key,w=im.width,h=im.height,alpha=alpha,colors=(colors*5)[:5])

def presets(brand):
    return {name: values.copy() for name, values in PRESETS.items()}


def initialize(p,style=None):
    if len(p['pages'])>18: raise ValueError('每个项目最多 18 页，请调整页数')
    p.setdefault('brand',dict(BCW, refs=[]))
    p.setdefault('inspiration',[])
    p['campaign']=brief.campaign(p)
    choices=presets(p['brand'])
    p.setdefault('id',uid())
    p.setdefault('rev',0)
    p.setdefault('refs',{})
    p.setdefault('assets',[])
    p.setdefault('confirmed',False)
    p.setdefault('ratio','4:3')
    p.setdefault('direction',next(iter(choices)))
    p.setdefault('angle','信息梳理')
    p.setdefault('annotations',[])
    p.setdefault('results',[])
    p.setdefault('groups',{})
    p.setdefault('schema',1)
    p['gaps']=brief.gaps(p)
    for page in p['pages']:
        page.setdefault('uid',uid())
        page['group']=page['group'].strip() or page['uid']
        group=p['groups'].setdefault('g'+page['group'],dict(bg='',locks={}))
        page.setdefault('fg','')
        page.setdefault('locks',{})
        page.setdefault('layout',{})
        for ratio in RATIOS:
            group.setdefault(ratio,dict(crop=dict(x=50,y=50,zoom=100),fx=choices.get(p['direction'],next(iter(choices.values()))).copy()))
            page['layout'].setdefault(ratio,dict(subject=dict(x=74 if ratio=='4:3' else 63,y=100 if ratio=='4:3' else 68,
                                      zoom=81 if ratio=='4:3' else 58,flip=False,fade=0),text={},logo=dict(x=94,y=6,zoom=100)))
            page['layout'][ratio].setdefault('crop',dict(x=50,y=50,zoom=100))
        page.setdefault('mode','layers')
        page.setdefault('photo','')
        if style and page['role'] in style:
            src=style[page['role']]
            for ratio in RATIOS:
                if ratio not in src: continue
                page['layout'][ratio].update(src[ratio].get('format',{}))
                page['layout'][ratio]['text']=src[ratio]['text']
                page['layout'][ratio]['logo']=src[ratio]['logo']
                group[ratio]['fx']=src[ratio]['fx']
    p.setdefault('copy',brief.copywriting(p,p['angle']))
    return p

def snapshot(p,label):
    if not 1<=len(p['pages'])<=18: raise ValueError('项目需包含 1–18 页')
    if len(set(q['uid'] for q in p['pages']))!=len(p['pages']): raise ValueError('页序标识重复，请重新核对')
    with closing(sqlite3.connect(DB,timeout=10)) as c, c:
        c.execute('begin immediate')
        last=c.execute('select max(rev) from projects where id=?',(p['id'],)).fetchone()[0] or 0
        if last!=p['rev']: raise ValueError('已有较新版本，请先另存副本或重开项目')
        p['rev']=last+1
        c.execute('insert into projects values(?,?,?,?,?,?)',
          (p['id'],p['rev'],p['name'],label,time.strftime('%Y-%m-%d %H:%M:%S'),json.dumps(p,ensure_ascii=False)))
    return dict(id=p['id'],rev=p['rev'])

def listing(key=None,brand=None):
    with closing(sqlite3.connect(DB)) as c:
        c.row_factory=sqlite3.Row
        if key:
            rows=c.execute('select id,name,rev,label,stamp from projects where id=? order by rev desc',(key,))
        else:
            rows=c.execute("""select id,name,max(rev) as rev,label,stamp from projects
              where (? is null or coalesce(json_extract(data,'$.brand.id'),'bcw')=?) group by id order by stamp desc""",(brand,brand))
        return list(map(dict,rows))

def load(key,rev=None):
    with closing(sqlite3.connect(DB)) as c:
        row=c.execute('select data from projects where id=? and (? is null or rev=?) order by rev desc limit 1',(key,rev,rev)).fetchone()
    if not row: raise ValueError('未找到项目版本')
    return json.loads(row[0])

with closing(sqlite3.connect(DB)) as c:
    c.execute('create table if not exists projects (id text, rev integer, name text, label text, stamp text, data text, primary key(id,rev))')

def brands(item=None):
    with closing(sqlite3.connect(DB)) as c,c:
        c.execute('create table if not exists brands (id text primary key, data text)')
        c.execute('insert or ignore into brands values (?,?)',('bcw',json.dumps(BCW)))
        if item is not None:
            if not item.get('id'): item['id']=uid()
            if not item['name'].strip() or not re.fullmatch('#[a-fA-F0-9]{6}',item['color']): raise ValueError('请填写名称并选择主色')
            for key in [item.get('logo')]+[a['id'] for a in item.get('refs',[])]:
                if key:
                    if not key.startswith('a'): raise ValueError('请导入当前品牌的图片')
                    asset(key)
            c.execute('insert or replace into brands values (?,?)',(item['id'],json.dumps(item)))
            return item
        return [json.loads(row[0]) for row in c.execute('select data from brands order by id!=?,rowid', (BCW['id'],))]

def issues(p,i):
    result=[]
    q=p['pages'][i]
    group=p['groups']['g'+q['group']]
    same=[a for a in p['pages'] if a['group']==q['group']]
    if not p.get('confirmed'): result.append('请核对需求')
    if q.get('ratio'): p=dict(p,ratio=q['ratio'])
    direct=q.get('directRatio')==p['ratio'] and q.get('printMode') in ('direct','repair')
    def metadata(key):
        return next((a for a in p['assets'] if a.get('id')==key),{})
    if direct:
        item=metadata(q.get('direct'))
        if not item.get('checked'): result.append('整稿待目检')
        else: asset(item['id'])
        if not q.get('directText') or q['directText']!=brief.literal(p,q):
            result.append('逐字内容已变化，请退回精排或重做整稿')
        return result
    style=q['layout'][p['ratio']].get('style','dark')
    if q.get('requiredPhoto') or q.get('kind') in (3,8):
        src=q.get('photo') if q.get('mode')=='photo' else q.get('fg')
        if not src or style=='minimal': result.append('请为本页提供获准的本人、实物或现场原片')
        if q.get('kind')==3 and metadata(src).get('generated') and not metadata(src).get('original'):
            result.append('缺少身份原片，请重新指定')
    if style=='minimal':
        return result
    if style in ('lesson','story','collage','countdown') or q.get('kind')==4 or q.get('variant')=='schedule':
        slots=q.get('slots',[])
        if style=='collage' and len(slots) not in (2,3): result.append('拼版需两张或三张实拍')
        if style=='countdown' and not str(q.get('number','')).strip(): result.append('请确认大数字原文和单位')
        if style=='lesson' and not (q.get('variant')=='schedule' or (q.get('kind')==2 and q.get('steps'))) and not slots and not q.get('photo'): result.append('请为教学卡选择插图')
        ids=[slot.get('id') for slot in slots]
        if len(set(ids))!=len(ids): result.append('请为各槽指定不同图片')
        for n,key in enumerate(ids):
            if not key or not metadata(key).get('checked'): result.append(f'第 {n+1} 槽待补授权图片')
            else: asset(key)
        if not brief.literal(p,q) and not slots and not q.get('photo'): result.append('本页内容待补')
        return result
    if q.get('mode')=='photo':
        if not q.get('photo'): result.append('请为本页选择整张照片')
        else:
            asset(q['photo'])
            if not any(a['id']==q['photo'] and a.get('checked') for a in p['assets']):result.append('照片待检查')
            if sum(x.get('mode')=='photo' and x.get('photo')==q['photo'] for x in same)>1:result.append('该系列有重复照片')
        return result
    if not group['bg']: result.append('缺少背景')
    if not q['fg'] and q.get('requiredPhoto'): result.append('缺少主体照片')
    for k in [group['bg'],q['fg']]:
        if not k: continue
        asset(k)
        meta=next((a for a in p['assets'] if a['id']==k),None)
        if not meta or not meta.get('checked'): result.append('素材待检查')
        elif k==q['fg'] and (len(same)>1 or q.get('requiredPhoto')):
            if not meta['alpha']: result.append('请导入去过背景的人物或产品')
            if sum(x['fg']==k and x.get('mode')!='photo' for x in same)>1: result.append('同组重复主体')
    if not any([q['title'],q['body'],q['fields']]): result.append('未指定上图内容')
    return result
