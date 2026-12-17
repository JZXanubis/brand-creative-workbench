"""只读历史图库的逐图索引。图像结构与语义均为本机推断，不输出原文、评论或个人资料。"""
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
import json
import math
import re
from threading import RLock
from time import perf_counter

import numpy as np
from PIL import Image, ImageOps

import studio as s
import library

_LOCK = RLock()
_VERSION = 2
_LABEL = ('','官宣与倒计时','课程产品与课表','真人名片','插画与平面','干货教学卡','多图拼版与叙事','文字宣言','实拍纪实')
_USAGE = ('','主副标题与大数字层级','成套信息与课表组织','肖像留白与身份层级','网格、装饰线与色彩',
          '图解位置与步骤编号','分栏节奏与段落衔接','字距、行距与纸感','自然光与多张照片的一致性')
_SOURCES = ('','官宣与节点','课程与系列','人物与师资','图形与节庆','动作与方法','旅程与分段','语录与理念','现场与记录')
_TERMS = [re.compile(x,re.I) for x in (
    r'(?!)',
    r'官宣|倒计时|发布|开幕|开业|揭幕|招募|报名|首发|庆典|启幕|签约|合作|上线|预售|联名',
    r'课程|小班|课表|开课|第.{1,3}课|培训|体验课|招新|招生|计划|产品|新品|课时',
    r'老师|人物|对话|采访|专访|导师|资历|师资|资深|国际认证|履历|名片',
    r'亮点|看点|宫格|地图|路线|导览|指引|平面|插画|日历|假期|节日|手绘|海报|邀请函',
    r'教学|干货|技巧|窍门|技术|攻略|要点|方法|分解|如何|练习|教程|TIPS',
    r'行程|打卡|之旅|攻略|旅行|游记|图鉴|盘点|行程单|线路|指南|站点|安排|拼图|合集|清单|推荐|第.{1,2}天|DAY\s*\d',
    r'宣言|精神|态度|理念|力量|同行|内核|金句|美学|定义|初心|生活方式|故事|热爱|信念|寄语|语录|意义',
    r'现场|日常|实拍|纪实|记录|周末|碎片|花絮|回顾|随拍|随手|瞬间|留影|日记|开箱|合影|照片|氛围|高光|PLOG|VLOG|PHOTO')]


def _ratio(w,h):
    return min(('4:3','3:4','1:1','2:3','9:16'),
               key=lambda r:abs(math.log(w/h)-math.log(int(r[0])/int(r[2:]))))


def _signals(note):
    # 不将标题、正文、评论或账号个人信息复制到应用索引。
    title = note.get('title') or ''
    body = (note.get('desc') or '')+' '+' '.join(note.get('tags') or [])
    return [(min(2,len(set(m.findall(title)))),min(3,len(set(m.findall(body))))) for m in _TERMS]


def _features(file):
    with Image.open(file,formats=['WEBP','PNG','JPEG']) as im:
        if im.width*im.height>48000000:
            raise ValueError()
        source = ImageOps.exif_transpose(im)
        w,h = source.size
        a = np.asarray(source.resize((96,128),Image.Resampling.BOX).convert('RGB'),dtype=np.int16)
    y = (a[...,0]*3+a[...,1]*6+a[...,2])//10
    dx,dy = np.abs(np.diff(y,axis=1)),np.abs(np.diff(y,axis=0))
    edge = np.maximum(dx[:-1],dy[:,:-1])
    flat = float((edge<6).mean())
    detail = float((edge>32).mean())
    pale = float((a.min(axis=2)>207).mean())
    # 中部横跨画面的亮度突变、条带与文字行。避免把外边框当作分栏。
    rows = np.nonzero((dy>29).mean(axis=1)>.55)[0]
    bands = []
    for k in rows:
        if 18<k<109 and (not bands or k-bands[-1]>10):
            bands.append(int(k))
    # 天际线和建筑边线也会出现贯穿横线。区分窄线与连接两块不同画面的边界。
    joins = []
    for row in bands:
        above,below = a[row-8:row-2],a[row+3:row+9]
        separation = float(np.abs(above.mean(axis=0)-below.mean(axis=0)).mean())
        if separation>34 and min(abs(row-r) for r in (42,64,85))<=7:
            joins.append(row)
    letter = (dx>28).mean(axis=1)>.115
    strip = int((letter[1:] & ~letter[:-1]).sum())
    packed=(a//32)
    codes=(packed[...,0]*64+packed[...,1]*8+packed[...,2]).ravel()
    shares=np.bincount(codes,minlength=512)/codes.size
    dominant=float(shares.max())
    colors=int((shares>.005).sum())
    return w,h,dict(flat=round(flat,3),edges=round(detail,3),light=round(pale,3),bands=len(bands),joins=len(joins),
                    rows=strip,dominant=round(dominant,3),colors=colors)


def _label(features,cues,pos,count,w,h):
    f = features
    photo = f['flat']<.47 and f['dominant']<.32
    plain = f['flat']>.55 or f['dominant']>.46
    words = f['rows']>=6
    white = f['light']>.33
    score = [0]+[2.6*t+.77*b for t,b in cues[1:]]
    cover = 1 if pos==1 else .25
    if count>1 and pos>1:
        score[1]*=.45
        score[6]+=.7
        if photo and not words:
            score[8]+=2.5
            for k in (2,3,4,5,6,7):
                score[k]*=.55
    score[1]+=cover*(1.35+.65*plain)+.5*(w>h)
    score[2]+=.95*words+.6*(count>=3)
    score[3]+=.6*(h>w)+.7*plain+.5*(count<4)
    score[4]+=1.5*(f['colors']<16)+.75*plain+.6*white
    score[5]+=.8*white+1.15*words+.55*(f['rows']>11)
    score[6]+=.65*min(2,f['bands'])+3.9*min(2,f['joins'])+.8*(h/w>=1.45)+.35*words
    score[7]+=1.9*plain+1.4*(f['flat']>.72)+.95*words
    score[8]+=1.9*photo+1.5*(f['colors']>26)+.8*(f['flat']<.34)+.6*(count>4)
    if f['light']>.6 and f['colors']>9 and not cues[5][0]:
        score[4]+=3
    if f['edges']<.1 and f['rows']<8:
        score[7]*=.35
    if not f['joins'] and not words and pos>1:
        score[6]*=.38
        score[8]+=1.35
    if (f['flat']>.54 and f['light']>.35 and f['rows']>=11) or f['dominant']>.7:
        score[7]+=2.35
    if photo and not f['joins'] and not plain and f['rows']<=5:
        score[4]*=.33
        score[5]*=.45
        score[7]*=.45
        score[8]+=1.15
    order = sorted(range(1,9),key=lambda i:score[i],reverse=True)
    primary,second=order[:2]
    gap=score[primary]-score[second]
    low=gap<1.2 or score[primary]<3.6 or (primary==6 and not f['joins'] and f['rows']<9)
    t,b=cues[primary]
    cue = ('标题及正文' if t and b else '标题' if t else '正文与标签' if b else '')
    parts=[cue+'含'+_SOURCES[primary]+'线索' if cue else '依据画面结构推断',
           '封面' if pos==1 else '组图内页',
           f"低变化区域 {round(f['flat']*100)}%",
           f"近等分换景 {f['joins']} 处" if f['joins'] else f"密集边缘行组 {f['rows']} 组",
           f"主要颜色区间 {f['colors']} 个"]
    return dict(kind=primary,secondary=second if gap<2.0 else None,reason='，'.join(parts),
                low=low,score=round(score[primary],2),margin=round(gap,2))


def _one(task):
    base,path,cues=task
    try:
        selected=library._image(path)
        if not selected:
            raise ValueError()
        w,h,features=_features(selected[0])
        ratio=_ratio(w,h)
        return dict(base,w=w,h=h,ratio=ratio,original=f'{w//math.gcd(w,h)}:{h//math.gcd(w,h)}',
                    long=h*100>=145*w,features=features,missing=False,
                    **_label(features,cues,base['page'],base['pages'],w,h))
    except (OSError,ValueError,TypeError,Image.DecompressionBombError,SyntaxError):
        return dict(base,w=0,h=0,ratio='',original='',long=False,missing=True,low=True,kind=0,
                    reason='缺图或解码失败，待重新定位',features={})


def _save(path,data):
    tmp=path.with_suffix('.tmp')
    try:
        tmp.write_text(json.dumps(data,ensure_ascii=False,separators=(',',':')),encoding='utf8')
        tmp.replace(path)
    finally:
        tmp.unlink(missing_ok=True)


def _read(path,default):
    if not path.exists():
        return default
    try:
        return json.loads(path.read_text('utf8'))
    except (OSError,ValueError):
        raise ValueError('本机索引不可读，请检查本机索引文件。已保留原文件。') from None


def _build(token):
    start=perf_counter()
    data=library.read_notes()
    tasks=[]
    seen=set()
    remote=0
    for n in data['notes']:
        account=n['account']
        key='n'+library._asset_id(n['account'],n['note_id'])
        if key in seen:
            continue
        seen.add(key)
        remote+=len(n['image_urls'])
        cues=_signals(n)
        count=len(n['local_images'])
        for pos,path in enumerate(n['local_images'],1):
            asset='x'+library._asset_id(key,path)
            note_id=key
            base=dict(id=asset,brandId=s.BCW['id'],account=account,noteId=note_id,noteKey=key,
                      seq=n['seq'],page=pos,pages=count,video=n['type']=='video',
                      name=f"{account} · 笔记 {n['seq']} · 第 {pos} 图")
            tasks.append((base,path,cues))
    with ThreadPoolExecutor(max_workers=6) as pool:
        records=list(pool.map(_one,tasks))
    return dict(token=token,images=records,notes=len(seen),remote=remote,seconds=round(perf_counter()-start,3))


def _report(base,changes):
    rows=[]
    for row in base['images']:
        edit=changes.get(row['id'])
        entry=dict(row,autoKind=row['kind'],manual=False)
        if edit and not row['missing']:
            entry.update(kind=edit['kind'],reason='人工核对 · '+edit['reason'],manual=True,
                         autoReason=row['reason'],secondary=None,low=False)
        k=entry['kind']
        entry.update(usage=_USAGE[k],label=_LABEL[k],review=entry['low'] or entry['missing'])
        rows.append(entry)
    valid=[r for r in rows if not r['missing']]
    exact=Counter(r['original'] for r in valid)
    counts=Counter(r['kind'] for r in valid)
    stats=dict(notes=base['notes'],total=len(rows),available=len(valid),remote=base['remote'],
               missing=len(rows)-len(valid),low=sum(r['low'] for r in valid),review=sum(r['review'] for r in rows),
               manual=sum(r['manual'] for r in valid),long=sum(r['long'] for r in valid),
               exact={ratio:exact[ratio] for ratio in ('4:3','3:4','1:1','2:3','9:16')},
               counts={str(k):counts[k] for k in range(1,9)},seconds=base['seconds'])
    stats['adjacent']=stats['long']-exact['2:3']-exact['9:16']
    return dict(stats=stats,images=rows)


def index(d):
    """纠正另存于应用数据目录，重建仅替换自动归类，旧纠正仍按素材编号匹配。"""
    if not isinstance(d,dict):
        raise ValueError('请核对索引操作')
    with _LOCK:
        folder=s.DATA
        target=folder/'catalog.json'
        corrections=folder/'catalog-corrections.json'
        stamp=library.source_stamp()
        if stamp is None:
            if 'correction' in d:
                raise ValueError('请先配置本机参考库')
            return _report(dict(notes=0,images=[],remote=0,seconds=0),{})
        token=[_VERSION,*stamp]
        if any(p.resolve().parent != folder for p in (target,target.with_suffix('.tmp'),corrections,corrections.with_suffix('.tmp'))):
            raise ValueError('索引文件路径无效')
        base={} if d.get('rebuild') else _read(target,{})
        if base.get('token')!=token:
            base=_build(token)
            _save(target,base)
            library._snapshot.cache_clear()
        changes=_read(corrections,{})
        if 'correction' in d:
            edit=d['correction']
            if not isinstance(edit,dict):
                raise ValueError('更正格式无效')
            key=edit.get('id')
            if not any(r['id']==key and not r['missing'] for r in base['images']):
                raise ValueError('请选择有效的本地素材')
            if edit.get('reset') is True:
                changes.pop(key,None)
            else:
                from designer import _PRIVATE
                k=edit.get('kind')
                reason=edit.get('reason')
                if type(k)!=int or not 1<=k<=8:
                    raise ValueError('请选择 1–8 中的一类')
                if not isinstance(reason,str) or not 1<=len(reason.strip())<=120 or _PRIVATE.search(reason):
                    raise ValueError('请填写 1–120 字的结构依据，不要包含身份、联系方式或路径')
                changes[key]=dict(kind=k,reason=reason.strip())
            _save(corrections,changes)
        return _report(base,changes)


def suggest(kind,ratio):
    if type(kind)!=int or not 1<=kind<=8:
        return []
    try:
        rows=index({})['images']
    except (OSError,ValueError):
        return []
    pool=[r for r in rows if r['kind']==kind and not r['missing']]
    pool.sort(key=lambda r:(r['ratio']!=ratio,r['low'],r['original']!=ratio,not r['manual'],-r['margin']))
    result=[]
    notes=set()
    for item in pool:
        if item['noteKey'] in notes:
            continue
        notes.add(item['noteKey'])
        result.append({k:item[k] for k in ('id','kind','reason','name','usage')})
        if len(result)==3:
            break
    return result
