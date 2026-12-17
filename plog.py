"""实拍快发。仅处理已入库的本机实拍，批量结果以短期内存缓存提供，原片与项目分开保存。"""
from concurrent.futures import ThreadPoolExecutor, as_completed
from copy import deepcopy
from hashlib import sha256
from io import BytesIO
import math
import os
import re
import secrets
from threading import Event, RLock, Thread
from time import perf_counter
from zipfile import ZipFile, ZIP_STORED

from PIL import Image, ImageOps

import studio as s

_JOBS={}
_LOCK=RLock()
_KINDS=('plog-start','plog-progress','plog-file','plog-zip','plog-cancel')


def render(p,i,mode='full'):
    """整幅实拍按每页焦点等比取景。工程、预览、批量共用同一张调色底片。"""
    import engine
    row=p['pages'][i]
    ratio=row.get('ratio') or p['ratio']
    size=s.SIZES[ratio]
    crop=row['layout'][ratio]['crop']
    opts=p['groups']['g'+row['group']][ratio]['fx']
    warnings=s.issues(p,i)
    if row.get('photo'):
        with Image.open(s.asset(row['photo']),formats=['JPEG','PNG','WEBP']) as file:
            im=ImageOps.exif_transpose(file).convert('RGB')
        factor=max(size[0]/im.width,size[1]/im.height)*max(1,crop['zoom']/100)
        w,h=min(im.width,size[0]/factor),min(im.height,size[1]/factor)
        x=(im.width-w)*crop['x']/100
        y=(im.height-h)*crop['y']/100
        frame=im.resize(size,Image.Resampling.LANCZOS,box=(x,y,min(x+w,im.width),min(y+h,im.height)))
    else:
        frame=Image.new('RGB',size,'#eeeae3')
    frame.info.clear()
    if mode=='raw':
        return frame,dict(boxes=[],warnings=warnings)
    engine._image('photo','base',frame)
    # 现场图保留原有构图亮度，不为文字另铺暗部底色。
    color=(row.get('palette') or [p.get('brand',{}).get('color','#808080')])[0]
    tint=Image.new('RGB',(1,1),color).getpixel((0,0))
    fx=dict(opts,space=0)
    developed=engine.darkroom(frame,fx)
    tone=[]
    for channel in tint:
        shift=(channel-128)/128
        tone.extend(round(v+shift*13*v/255*(1-v/255)*4) for v in range(256))
    developed=developed.point(tone)
    if engine._records.get() is not None:
        engine._image('effect','light',engine._over(frame,developed))
    boxes=[]
    if mode=='full':
        mark=engine._corner_logo(developed,p,row)
        if mark:
            boxes.append(mark)
    return developed,dict(boxes=boxes,warnings=warnings)


def _clean():
    for id_,job in list(_JOBS.items()):
        if job['end'] and perf_counter()-job['end']>900:
            _JOBS.pop(id_,None)


def _number(obj,k,minimum,maximum):
    x=obj.get(k)
    if type(x) not in (float,int) or not math.isfinite(x) or not minimum<=x<=maximum:
        raise ValueError('请核对每张实拍的焦点、缩放和标识设置')
    return x


def _validate(p):
    if not isinstance(p,dict) or not isinstance(p.get('pages'),list) or not 3<=len(p['pages'])<=18:
        raise ValueError('实拍快发一次处理 3 到 18 张，请调整张数')
    photos=set()
    if not p.get('confirmed') or not p.get('id') or p.get('ratio') not in s.SIZES:
        raise ValueError('请先确认当前项目的授权与画幅')
    selected={a['id'] for a in p.get('assets',[]) if isinstance(a,dict) and a.get('checked') is True and
              not any(a.get(k) for k in ('generated','direct','aiPortrait','original')) and a.get('id')}
    brand=p.get('brand') or {}
    if brand.get('logo'):
        try:
            with Image.open(s.asset(brand['logo'])) as im:
                if im.format!='PNG' or im.convert('RGBA').getchannel('A').getextrema()[0]>=220:
                    raise ValueError('品牌标识请选透明 PNG')
        except (OSError,TypeError,ValueError):
            raise ValueError('标识不可用，请在品牌设置中重新绑定透明 PNG') from None
    for n,q in enumerate(p['pages'],1):
        if (not isinstance(q,dict) or q.get('kind')!=8 or q.get('core')!='C' or q.get('mode')!='photo'
                or q.get('printMode') or q.get('direct') or q.get('fg') or any(q.get(k) for k in
                    ('title','body','fields','slots','number','unit','steps')) or not q.get('plog')):
            raise ValueError(f'第 {n} 页不是无字实拍，请检查制作方式')
        photo=q.get('photo')
        if not isinstance(photo,str) or not re.fullmatch(r'a[0-9a-f]{64}',photo) or photo not in selected:
            raise ValueError(f'第 {n} 页缺少已审核的本机实拍')
        if photo in photos:
            raise ValueError(f'第 {n} 页重复，请选择不同的实拍照片')
        photos.add(photo)
        if q.get('corner') not in ('tl','tr','bl','br'):
            raise ValueError('请指定标识角落')
        _number(q,'markSize',4,30)
        _number(q,'margin',2,20)
        r=q.get('ratio') or p['ratio']
        if r not in s.SIZES:
            raise ValueError(f'第 {n} 页比例无效')
        crop=q.get('layout',{}).get(r,{}).get('crop',{})
        _number(crop,'x',0,100)
        _number(crop,'y',0,100)
        _number(crop,'zoom',100,400)
        group=p.get('groups',{}).get('g'+q.get('group',''),{})
        if not group.get(r,{}).get('fx'):
            raise ValueError(f'第 {n} 页尚未指定调色')


def _one(job,i):
    if job['stop'].is_set():
        return None
    from server import render
    p=job['project']
    page=p['pages'][i]
    started=perf_counter()
    img,_=render(p,i,export=True)
    w,h=img.size
    if img.size!=s.SIZES[page.get('ratio') or p['ratio']]:
        raise ValueError('画幅与输出尺寸不符')
    out=BytesIO()
    img.info.clear()
    img.save(out,'PNG',compress_level=1)
    data=out.getvalue()
    return data,dict(i=i,w=w,h=h,bytes=len(data),seconds=round(perf_counter()-started,4),
                     digest=sha256(data).hexdigest())


def _worker(job):
    try:
        with ThreadPoolExecutor(max_workers=min(5,os.cpu_count() or 1,job['total'])) as pool:
            tasks={pool.submit(_one,job,i):i for i in range(job['total'])}
            for future in as_completed(tasks):
                n=tasks[future]
                try:
                    result=future.result()
                    if result:
                        with _LOCK:
                            job['files'][n],job['info'][n]=result
                except Exception as exc:
                    reason=str(exc) if isinstance(exc,ValueError) and len(str(exc))<=140 and not re.search(r'[\\/:]',str(exc)) else '无法输出，请核对照片、画幅和标识'
                    with _LOCK:
                        job['errors'][n]=reason
    finally:
        with _LOCK:
            job['end']=perf_counter()
            job['project']=None
            if job['stop'].is_set():
                job['files'].clear()


def _progress(job):
    return dict(job=job['id'],total=job['total'],done=bool(job['end']),cancelled=job['stop'].is_set(),
                ready=len(job['files']),pages=[job['info'][i] for i in sorted(job['info'])],
                errors=[dict(i=i,reason=v) for i,v in sorted(job['errors'].items())],
                seconds=round((job['end'] or perf_counter())-job['start'],4))


def call(cmd,d):
    if cmd not in _KINDS or not isinstance(d,dict):
        raise ValueError('无法处理该实拍任务')
    with _LOCK:
        _clean()
        if cmd=='plog-start':
            started=perf_counter()
            if any(not j['end'] for j in _JOBS.values()):
                raise ValueError('已有批处理正在运行，请稍后再试')
            p=d.get('p')
            _validate(p)
            while len(_JOBS)>=2:
                _JOBS.pop(next(iter(_JOBS)))
            key=secrets.token_urlsafe(24)
            job=dict(id=key,total=len(p['pages']),project=deepcopy(p),start=started,end=None,
                     files={},info={},errors={},stop=Event())
            _JOBS[key]=job
            Thread(target=_worker,args=(job,),daemon=True).start()
            return _progress(job)
        key=d.get('job')
        job=_JOBS.get(key) if isinstance(key,str) else None
        if not job:
            raise ValueError('批处理结果已失效，请重新处理')
        if cmd=='plog-progress':
            return _progress(job)
        if cmd=='plog-cancel':
            job['stop'].set()
            if job['end']:
                job['files'].clear()
            return _progress(job)
        if job['stop'].is_set():
            raise ValueError('本次处理已取消')
        if cmd=='plog-file':
            i=d.get('i')
            if type(i)!=int or i not in job['files']:
                raise ValueError('该页尚未成功输出')
            return job['files'][i]
        if not job['end'] or len(job['files'])!=job['total'] or job['errors']:
            raise ValueError('请先完成全部照片并修正失败页')
        files=[job['files'][i] for i in range(job['total'])]
    out=BytesIO()
    with ZipFile(out,'w',compression=ZIP_STORED) as z:
        for n,raw in enumerate(files,1):
            z.writestr(f'{n:02}.png',raw)
    return out.getvalue()
