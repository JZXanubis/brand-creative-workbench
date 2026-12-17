"""固定 sRGB 母版。归一化摄影构图、暗房、排字和标识均在本机渲染。"""
from functools import lru_cache
from contextvars import ContextVar
import re, math, json
from PIL import Image, ImageOps, ImageFont, ImageDraw, ImageChops, ImageFilter
from fontTools.ttLib import TTFont, TTLibError
import numpy as np
from studio import SIZES,asset,issues

from pathlib import Path
import os


def _font_file():
    """Prefer a locally configured font, then use the installed Windows fonts."""
    custom = os.environ.get("BCW_FONT", "").strip()
    if custom:
        return str(Path(custom).expanduser())
    folders = []
    if os.environ.get("LOCALAPPDATA"):
        folders.append(Path(os.environ["LOCALAPPDATA"]) / "Microsoft" / "Windows" / "Fonts")
    if os.environ.get("WINDIR"):
        folders.append(Path(os.environ["WINDIR"]) / "Fonts")
    for name in ("NotoSerifSC-VF.ttf", "NotoSerifSC-Regular.otf", "simsun.ttc",
                 "msyh.ttc", "simhei.ttf", "arial.ttf"):
        for folder in folders:
            path = folder / name
            if path.is_file():
                return str(path)
    return ""


FONT = _font_file()


def _font_info():
    if FONT:
        try:
            with TTFont(FONT, fontNumber=0, lazy=True) as face:
                family = face["name"].getBestFamilyName() or "serif"
                axes = tuple((a.axisTag, a.minValue, a.defaultValue, a.maxValue)
                             for a in face["fvar"].axes) if "fvar" in face else ()
                return family, axes
        except (OSError, KeyError, TTLibError):
            pass
    return "serif", ()


FONT_FAMILY, _AXES = _font_info()
LZ=Image.Resampling.LANCZOS

# 仅在导出工程时捕获本次排印指令。并发预览之间不共享可变记录。
_records = ContextVar('engine_records',default=None)

def _image(type_,key,image,x=0,y=0):
    if (records:=_records.get()) is not None:
        records.append(dict(type=type_,key=key,image=image.convert('RGBA'),x=x,y=y))

def _line(x1,y1,x2,y2,color,width,key='rule'):
    if (records:=_records.get()) is not None:
        records.append(dict(type='line',key=key,x1=x1,y1=y1,x2=x2,y2=y2,
                            color=color,width=width,bbox=(min(x1,x2),min(y1,y2),max(x1,x2)+1,max(y1,y2)+1)))

def _row(key,text,f,weight,gap,color,positions,bounds):
    if not positions or (records:=_records.get()) is None:
        return
    a,b,c,d=zip(*bounds)
    records.append(dict(type='text',key=key,text=text,family=FONT_FAMILY,size=f.size,weight=int(weight),
                        tracking=gap,color=color,x=positions[0][0],baseline=positions[0][1],
                        positions=positions,bbox=(min(a),min(b),max(c),max(d))))

def _over(base,target,matte=None):
    """把色调/明暗的实际差值分解为可开关的透明叠层，按 8 位 RGB 反算最小可行透明度。"""
    w,h = base.size
    result = Image.new('RGBA',(w,h))
    for y in range(0,h,160):
        box = 0,y,w,min(h,y+160)
        bg = np.asarray(base.crop(box),dtype=np.int32)
        diff = np.asarray(target.crop(box),dtype=np.int32)-bg
        span = np.maximum(1,np.where(diff>0,255-bg,bg))
        alpha = ((np.abs(diff)*255+span-1)//span).max(axis=2)
        if matte is not None:
            alpha = np.maximum(alpha,np.asarray(matte.crop(box)))
        div = np.maximum(1,alpha[:,:,None])
        rgb = bg+(diff*255+div//2)//div
        rgba = np.dstack((rgb,alpha)).astype('uint8')
        rgba[alpha==0] = 0
        result.paste(Image.fromarray(rgba),box)
    return result

def _visual(im,p,i,bg,fg,whole,layout,conf,style):
    """先记原始构图，再以无主体的暗房实渲结果重建底衬，最后独立保留前景。"""
    if _records.get() is None:
        return
    if style=='minimal':
        _image('photo','paper',im)
        return
    crop = layout['crop'] if whole else conf['crop']
    raw = photo(im.size,bg,'',crop,{},whole)
    _image('photo','base',raw)
    lit = im
    if fg:
        clone = dict(p,pages=list(p['pages']))
        clone['pages'][i] = dict(p['pages'][i],fg='')
        token = _records.set(None)
        try:
            lit,_ = render(clone,i,'plate')
        finally:
            _records.reset(token)
    if ImageChops.difference(raw,lit).getbbox():
        _image('effect','light',_over(raw,lit))
    if fg:
        subject = layout['subject']
        if style=='magazine' and p['pages'][i]['role'] == '人物或产品介绍':
            subject = _subject_anchor(im.size,subject)
        matte = Image.new('L',im.size)
        person,xy = _place_subject(Image.new('RGB',im.size),fg,subject)
        matte.paste(person.getchannel('A'),xy)
        layer = _over(lit,im,matte)
        box = layer.getbbox()
        if box:
            _image('subject','subject',layer.crop(box),*box[:2])


def layers(p,i):
    """返回与正式导出同源的母版、提示和从底到顶的可编辑元素。"""
    records=[]
    token=_records.set(records)
    try:
        im,info=render(p,i)
    finally:
        _records.reset(token)
    return im,info,records


def smooth(x):
    t=np.clip(x,0,1)
    return t*t*(3-2*t)

def mask(m,size):
    return Image.fromarray(np.clip(m*255,0,255).astype('uint8')).resize(size,Image.Resampling.BICUBIC)

@lru_cache(4)
def noise(size,seed):
    return Image.fromarray(np.random.default_rng(seed).integers(0,256,(size[1],size[0]),dtype='uint8'))

def darkroom(im,f):
    """低频光场用浮点计算。叠加亮度受保护的高光、暗部调色和原尺寸固定颗粒。"""
    w,h=im.size
    y,x=np.mgrid[0:1:361j,0:1:481j].astype(np.float32)
    d=((x-f['cx']/100)*(w/h))**2+(y-f['cy']/100)**2
    spot=np.exp(-d/max(.0001,(f['radius']/100)**2))
    edge=((x-.52)**2+(y-.49)**2)*1.8
    ray=x-.42*(1-y)
    side=smooth((ray-.06)/.84)*.8+.2*smooth((ray-.19)/.13)
    panes=smooth((np.sin((x+.38*y)*18.)+.34)*.8)*.78+.22
    panes*=.32+.68*smooth((y-.17*x+.12)*4)
    v=f['vignette']/100
    sf,win=f['side']/100,f['window']/100
    shadow=v*edge+sf*(1-side)*.46+win*panes*.6
    light=spot*f['spot']/100+sf*side*.48+win*(1-panes)*.66
    # Tone curves vary across channels. Greens are weighted toward the shadows.
    t=f['temp']/100
    g=f['green']/100
    a=np.linspace(0,1,256)
    curves=[]
    for warm,deep,lift in [(1,-.10,2),(.25,.04,5),(-.92,.012,4)]:
        curve=a+(.25*warm*t+deep*g)*a*(1-a)+lift/255*g*(1-a)
        curves+=np.clip(curve*255,0,255).astype('uint8').tolist()
    im=im.point(curves)
    low=im.point([int(4+n*.38) for n in range(256)]*3)
    im=Image.composite(low,im,mask(shadow,im.size))
    hi=im.point([round(255*(z+.88*z*(1-z))) for z in a]*3)
    im=Image.composite(hi,im,mask(light,im.size))
    span=max(.01,f['soft']/100)
    left=1-smooth((x-f['edge']/100+span)/2/span)
    if h>w:
        lower=smooth((y-.3)/.31)
        left=np.maximum(left*(1-smooth((y-.04)/.23)),lower)
    # Preserve the black point of low-key photos, using a soft toe for negative space.
    if f['light']:
        # The daylight print keeps the light direction in the negative space.
        pane_light=(1-panes)*win
        tint=np.stack([238+10*pane_light,229+14*pane_light,210+20*pane_light],axis=-1)
        shade=Image.fromarray(tint.astype('uint8')).resize(im.size,Image.Resampling.BICUBIC)
        if w>h:
            left=1-smooth((x-f['edge']/100+.47*span+.04*(y-.5))/(1.36*span))
            left=left**.72
            lift=im.point([round(b+z*(255-b)) for b in [62,53,40] for z in a])
            im=Image.composite(lift,im,mask((.35+.55*panes)*win,im.size))
    else:
        tone=[]
        for base,peak in [(3,6),(12,32),(10,26)]:
            tone+=np.rint(base+(peak-base)*(1-np.exp(-a*12))).astype('uint8').tolist()
        shade=im.convert('L').convert('RGB').point(tone)
        if h>w:
            shade=Image.composite(Image.new('RGB',im.size,(5,31,24)),shade,mask(lower,im.size))
    im=Image.composite(shade,im,mask(left*f['space']/100,im.size))
    if f['grain']:
        grain=noise(im.size,int(f['seed'])).point([128+round((i-128)*f['grain']/950) for i in range(256)])
        im=ImageChops.add(im,grain.convert('RGB'),offset=-128)
    return im

def photo(size,bg,fg,crop,subject,whole=False):
    w,h=size
    im=Image.new('RGB',size,(14,43,35))
    if bg:
        b=ImageOps.exif_transpose(Image.open(asset(bg))).convert('RGB')
        z=max(1,min(5,crop['zoom']/100))
        sx,sy=b.size
        height=min(h,round(w*sy/sx)) if whole and w<=h else h
        scale=max(w/sx,height/sy)*z
        u,v=w/scale,height/scale
        left,top=(sx-u)*crop['x']/100,(sy-v)*crop['y']/100
        part=b.resize((w,height),LZ,box=(max(0,left),max(0,top),min(sx,left+u),min(sy,top+v)))
        im.paste(part,(0,0))
        if height<h:
            base=part.crop((0,0,max(1,w//5),max(1,height//3))).resize((1,1)).getpixel((0,0))
            tail=Image.new('RGB',size,base)
            fade=smooth((np.linspace(0,h,600)[:,None]-height*.72)/max(1,height*.28))
            im=Image.composite(tail,im,mask(fade,size))
    if fg:
        _place_subject(im,fg,subject)
    return im

def _place_subject(im,fg,subject,daylight=False):
        w,h=im.size
        a=ImageOps.exif_transpose(Image.open(asset(fg))).convert('RGBA')
        if daylight:
            import portrait
            a=portrait.daylight(a)
        if subject['flip']: a=ImageOps.mirror(a)
        H=round(h*min(250,max(5,subject['zoom']))/100)
        W=round(H*a.width/a.height)
        if W*H>40000000 or W<1: raise ValueError('请减小主体缩放或更换画幅')
        a=a.resize((W,H),LZ)
        if subject['fade']:
            m=mask(smooth(np.linspace(0,100,512)[None,:]/subject['fade']),(W,H))
            a.putalpha(ImageChops.multiply(a.getchannel('A'),m))
        xy = round(w*subject['x']/100-W/2),round(h*subject['y']/100-H)
        im.paste(a,xy,a)
        return a,xy


@lru_cache(4)
def plate(size,bg,fg,params,raw):
    crop,subject,fx,whole=json.loads(params)
    im=photo(size,bg,fg,crop,subject,whole)
    return im if raw else darkroom(im,fx)

def _require_font():
    if not FONT or not Path(FONT).is_file():
        raise ValueError("请安装中文字体，或将 BCW_FONT 设为本机字体文件路径并重启。")
    return FONT


@lru_cache(1)
def glyphs():
    try:
        with TTFont(_require_font(), fontNumber=0) as face:
            return set(face.getBestCmap() or {})
    except (TTLibError, OSError, KeyError):
        raise ValueError("无法读取字体，请检查 BCW_FONT。") from None


@lru_cache(56)
def font(size, weight):
    try:
        f = ImageFont.truetype(_require_font(), size, layout_engine=ImageFont.Layout.BASIC)
        if _AXES:
            f.set_variation_by_axes([
                int(max(low, min(weight, high))) if tag == "wght" else int(default)
                for tag, low, default, high in _AXES
            ])
        return f
    except OSError:
        raise ValueError("字体不可用，请检查 BCW_FONT。") from None


def field_strings(p,q):
    parts=dict(place='',theme='',date='',info='')
    other=[]
    for idx in q['fields']:
        f=p['fields'][idx]
        value=(f['label']+'：' if f['show'] else '')+f['value']
        if not value: continue
        key=next((k for k,r in [('theme','主题|标题|活动名'),('place','地点|场馆|位置'),('date','时间|日期')] if re.search(r,f['label']) and not parts[k]),None)
        if key: parts[key]=value
        else: other.append(value)
    parts.update(info='\n'.join(other),title=q['title'],body=q['body'])
    return parts

def wrap(text,f,gap,maxwidth,cap):
    lines=[]
    for block in text.split('\n'):
        current=''
        for c in block:
            candidate=current+c
            if current and ((cap and len(candidate)>cap) or f.getlength(candidate)+gap*(len(candidate)-1)>maxwidth):
                tail=''
                if c in '，。！？：、；）”’％' or current[-1] in '（“‘':
                    current,tail=current[:-1],current[-1:]
                lines.append(current)
                current=tail
            current+=c
        lines.append(current)
    return lines

def compose(im,p,q,layout,fx,warnings):
    W,H=im.size
    vert=H>W
    ink='#132f24' if fx['light'] else '#fff9eb'
    accent='#344633' if fx['light'] else '#e8d5a8'
    rule='#7f826b' if fx['light'] else '#a29878'
    boxes=[]
    draw=ImageDraw.Draw(im)
    parts=field_strings(p,q)
    missing={c for c in ''.join(parts.values()) if ord(c) not in glyphs() and c!='\n'}
    if missing: warnings.append('字体缺字 '+''.join(sorted(missing))[:20])
    opts=layout['text']
    style=layout.get('style','dark')
    centered=style in ('minimal','gallery')
    density={'tight':-1,'airy':1}.get(layout.get('density'),0)
    whole=q.get('mode')=='photo'
    sq=W==H
    margin=(.055 if whole else .062)+density*.006+(.013 if style=='sun' else 0)
    width=.855 if vert else (.412 if whole else .515)
    factor=.77 if sq else 1
    def record(key,rect):
        x,y,r,b=rect
        if x<.018*W or y<.018*H or r>.982*W or b>.982*H:
            warnings.append('超出安全区，请调整排版')
        for box in boxes:
            xx,yy,ww,hh=[box[n]/100*s for n,s in zip('xywh',[W,H,W,H])]
            if min(r,xx+ww)-max(x,xx)>2 and min(b,yy+hh)-max(y,yy)>2:
                warnings.append('图层重叠，请调整位置或换行')
        boxes.append(dict(key=key,x=x/W*100,y=y/H*100,w=(r-x)/W*100,h=(b-y)/H*100))
    def block(key,top,sz,weight=500,track=1,leading=1.36,color=None,limit=width,split=False,scale=1):
        text=parts[key]
        if not text: return top
        o=opts.get(key,{})
        x=round((margin+o.get('x',0)/100)*W)
        y=round(top+H*o.get('y',0)/100)
        gap=track+o.get('tracking',0)+density*1.4
        leading+=density*.055
        size=round(sz*factor*o.get('zoom',100)/100)
        if style=='sun' and key in ('theme','title'): weight+=70
        if centered: limit=max(limit,.78)
        if key=='info' and not vert and whole:
            text='\n'.join(t.replace('（','\n（') if len(t)>15 else t for t in text.split('\n'))
        if size<W*.022: warnings.append('字号偏小，请放大')
        lines=[]
        if split and not o.get('wrap'):
            text=re.sub(r'^([A-Za-z]{2,}|[^：]{1,7}：)(?=[\u3400-\u9fff])',r'\1\n',text,count=1)
        for j,s in enumerate(text.split('\n')):
            f=font(max(10,min(490,round(size*(scale if j==0 else 1)))),int(o.get('weight') or weight))
            span=limit*W
            if whole and key=='body' and not o.get('wrap'):
                # 中文段落避免仅余一两个字掉到末行。
                n=len(wrap(s,f,gap,span,0))
                if n>1: span=min(span,(math.ceil(len(s)/n)+1)*(f.size+gap))
            for line in wrap(s,f,gap,span,int(o.get('wrap',0))):
                lines.append((f,line))
        rect=[]
        for f,line in lines:
            base=y+round(f.size*.87)
            xx=round((W-f.getlength(line)-gap*(len(line)-1))/2+o.get('x',0)*W/100) if centered else x
            positions=[]
            for c in line:
                positions.append((xx,base))
                rect.append(draw.textbbox((xx,base),c,font=f,anchor='ls'))
                draw.text((xx,base),c,font=f,anchor='ls',fill=color or ink)
                xx+=f.getlength(c)+gap
            _row(key,line,f,o.get('weight') or weight,gap,color or ink,positions,rect[-len(line):])
            y+=round(f.size*leading)
        if rect:
            a,b,c,d=zip(*rect)
            record(key,(min(a),min(b),max(c),max(d)))
        return y
    def line(y,length):
        start=(1-length)/2 if centered else margin
        draw.line((int(W*start),int(y),int(W*(start+length)),int(y)),fill=rule,width=2)
        _line(int(W*start),int(y),int(W*(start+length)),int(y),rule,2)
    series=q['role']=='系列分页' or (parts['title'] and parts['theme'])
    if q['role']=='人物或产品介绍':
        top=H*(.54 if vert else .29)
        end=block('title',top,190 if vert else 240,500,30,1.23)
        line(end+30,.38 if not vert else .75)
        end=block('body',max(end+105,H*(.715 if vert else .61)),77 if vert else 79,460,3,1.95)
        for k in ['theme','place','date','info']:
            end=block(k,end,61)
    elif series and whole and not vert:
        block('place',H*.058,55,550,9,1.2,accent,limit=.64)
        y=block('theme',H*.155,63,500,2,1.32)
        y=block('title',y+30,91,590,2,1.24,split=True)
        y=block('body',y+32,62,480,1,1.48,limit=.39)
        line(max(y+20,H*.638),.382)
        y=block('date',max(y+48,H*.663),64,530,3,1.32,accent)
        block('info',y+12,60,520,0,1.44)
    elif series:
        block('place',H*.059,49 if vert else 54,550,9,1.2,accent,limit=.64)
        y=block('theme',H*(.50 if vert else .172),66 if vert else 69,500,2,1.28)
        y=block('title',y+(12 if vert else 38),86 if vert else 110,590,3,1.22,split=True)
        y=block('body',y+(14 if vert else 42),56 if vert else 65,480,1,1.45,limit=.87 if vert else .488)
        line(max(y+16,H*(.79 if vert else .694)),.79 if vert else .45)
        y=block('date',max(y+42,H*(.805 if vert else .728)),58 if vert else 66,530,3,1.35,accent)
        block('info',y+8,52 if vert else 60,520,0,1.45)
    else:
        block('place',H*.063,50 if vert else 54,570,10,1.2,accent,limit=.68)
        y=H*(.49 if vert else .203 if whole else .224)
        for key in ['theme','title']:
            y=block(key,y,114 if vert else 101 if whole and sq else 108 if whole else 120,560,2,1.16,split=True,scale=1.54 if re.match('[a-zA-Z]{2,}[\u3400-\u9fff]',parts[key]) else 1)
        y=block('body',y+12,62,480,1)
        line(y+30,.81 if vert else .406 if whole else .445)
        y=block('date',y+68,69 if vert else 79,520,4,1.38)
        block('info',max(y+20,H*(.79 if vert else .718 if whole else .772)),60,500,0,1.45 if whole else 1.48)
    mark=_official_mark(p)
    if mark is None:
        return dict(boxes=boxes,warnings=list(dict.fromkeys(warnings)))
    conf=layout['logo']
    mw=round(W*(.135 if vert else .105)*conf['zoom']/100)
    mh=round(mw*mark.height/mark.width)
    mark=mark.resize((mw,mh),LZ)
    left,top=round(W*conf['x']/100)-mw,round(H*conf['y']/100)
    im.paste(mark,(left,top),mark)
    _image('logo','logo',mark,left,top)
    record('logo',(left,top,left+mw,top+mh))
    return dict(boxes=boxes,warnings=list(dict.fromkeys(warnings)))

def _official_mark(p, dark=False):
    """Use only the active brand's uploaded mark, without recoloring."""
    key = (p.get('brand') or {}).get('logo')
    if not key:
        return None
    with Image.open(asset(key)) as source:
        mark = source.convert('RGBA')
    bounds = mark.getbbox()
    if not bounds:
        raise ValueError('标识为空，请重新选择透明标识')
    return mark.crop(bounds)


def _clean_corner(im, box):
    """在选区边界内侧羽化。平滑墙面沿两侧取样，噪点和纹理取同一角落的邻域。"""
    x,y,u,v = box
    w,h = u-x,v-y
    # 按水平方向续接垂直纹理，按竖直方向续接明暗变化，避免矩形补丁边缘。
    raw = np.asarray(im.crop(box), dtype=np.float32)
    pad = max(2,min(w,h)//50)
    edge = np.asarray(im.crop(box).filter(ImageFilter.GaussianBlur(pad*.4)),dtype=np.float32)
    a = np.linspace(0,1,w,dtype=np.float32)[None,:,None]
    b = np.linspace(0,1,h,dtype=np.float32)[:,None,None]
    horiz = (1-a)*edge[:,0:1] + a*edge[:,-1:]
    vert = (1-b)*edge[:1] + b*edge[-1:]
    dx = np.minimum(a,1-a)*w
    dy = np.minimum(b,1-b)*h
    weight = dx**2 / np.maximum(1e-5,dx**2+dy**2)
    base = (1-weight)*horiz + weight*vert
    texture = im.crop((x-w,y,x,v))
    residual = np.asarray(texture,dtype=np.float32)-np.asarray(texture.filter(ImageFilter.GaussianBlur(1.2)))
    fill = base + np.clip(residual,-5,5)*.7
    strength = smooth(np.minimum(dx,dy)/max(1,pad))
    patch = raw*(1-strength) + fill*strength
    im.paste(Image.fromarray(np.rint(np.clip(patch,0,255)).astype('uint8')),(x,y))


def _print_candidate(p,q,mode,warnings):
    """保留整稿的本来分辨率，禁止在生成的文字上再次调光、缩放、排字。"""
    key = q.get('direct')
    if not key or not any(a.get('id')==key for a in p.get('assets',[])):
        raise ValueError('完整稿缺失，请重新选择本项目的图片')
    with Image.open(asset(key)) as source:
        im = ImageOps.exif_transpose(source).convert('RGB')
    w,h = im.size
    tw,th = SIZES[p['ratio']]
    def fit(source):
        if w*th == h*tw:
            return source
        if p['ratio'] not in ('2:3','9:16') or w>h:
            warnings.append('整稿画幅与当前比例不符，请切回匹配的画幅或更换候选稿')
            return source
        # 非原生长竖：完整置入、两端留白，原稿文字和标识不裁切、不重排。
        draft = ImageOps.contain(source,(tw,th),LZ)
        dx,dy = (tw-draft.width)//2,(th-draft.height)//2
        backing = Image.new('RGB',(tw,th),(244,240,230))
        backing.paste(draft,(dx,dy))
        return backing
    info = dict(boxes=[],warnings=warnings)
    if q.get('printMode')!='repair' or mode!='full':
        im = fit(im)
        _image('photo','direct',im)
        return im,info
    rect = q.get('logoRect') or (dict(x=81,y=2,w=17,h=9) if h>w else dict(x=78,y=1,w=20,h=17))
    try:
        x,y,u,v = [float(rect[k]) for k in 'xywh']
        if not (0<=x and 0<=y and 3<=u<=40 and 3<=v<=40 and x+u<=100 and y+v<=100):
            raise ValueError
    except (ValueError,TypeError,KeyError):
        raise ValueError('请框选完整旧标，留出少许干净背景')
    box = round(x*w/100), round(y*h/100), round((x+u)*w/100), round((y+v)*h/100)
    left,top,right,bottom = box
    if min(right-left,bottom-top)<16:
        raise ValueError('修标范围太小，请扩大选区')
    if not q.get('logoClean'):
        _clean_corner(im,box)
    im = fit(im)
    _image('photo','direct',im)
    record = _corner_logo(im,p,q)
    if not record:
        raise ValueError('请先为当前品牌设置官方标识')
    info['boxes'].append(record)
    return im,info


def _corner_logo(im,p,q):
    w,h = im.size
    corner = q.get('corner','tr')
    mark = _official_mark(p)
    if mark is None:
        return None
    scale = min(w*max(.035,min(.35,float(q.get('markSize',11))/100))/mark.width,h*.22/mark.height)
    mw,mh = max(1,round(mark.width*scale)),max(1,round(mark.height*scale))
    margin = max(.018,min(.25,float(q.get('margin',4))/100))
    x,y = round(w*margin),round(h*margin)
    if corner.endswith('r'): x = w-x-mw
    if corner.startswith('b'): y = h-y-mh
    mark = mark.resize((mw,mh),LZ)
    im.paste(mark,(x,y),mark)
    _image('logo','logo',mark,x,y)
    return dict(key='logo',x=x/w*100,y=y/h*100,w=mw/w*100,h=mh/h*100)


def _sun_field(size, fx, portrait):
    """低频斜影与软边窗框，光场以画面高度归一，切换画幅时不拉宽。"""
    w,h = size
    y,x = np.mgrid[0:1:500j,0:1:600j].astype(np.float32)
    x = x*w/h
    def band(point,start,end,penumbra):
        return smooth((point-start)/penumbra)*smooth((end-point)/penumbra)
    if portrait:
        plane = y-x*.47
        rays = band(plane,-.38,-.16,.05)+band(plane,-.125,.066,.042)+band(plane,.107,.346,.055)+band(plane,.395,.68,.071)
        panes = band(x,.048,.154,.028)+band(x,.214,.56,.038)+band(x,.616,1.2,.065)
        light = rays*panes*(1-smooth((x-.34)/.72))*(1-smooth((y-.53)/.42))
    else:
        light = (band(y+x*.16,.79,.91,.043)+band(y+x*.16,.94,1.1,.048))*smooth((y-.63)/.11)
    return mask(light*fx['window']/100,size)


def _subject_anchor(size,subject):
    w,h=size
    dx,dy,dz = (40,3,8) if w>h else (32,37,35) if h>w else (43,4,9)
    if w/h<.72:
        dx,dy,dz = (27,39,25) if w/h>.6 else (24,44,18)
    return dict(subject,x=subject['x']-dx,y=subject['y']+dy,zoom=subject['zoom']+dz)


def _magazine_plate(size,bg,fg,crop,subject,fx,whole,portrait,mode):
    """在副本上变换分层位置，保留旧比例原构图和所有原始像素。"""
    w,h = size
    if portrait and not whole:
        subject = _subject_anchor(size,subject)
    if mode=='raw':
        return photo(size,bg,fg,crop,subject,whole)
    # 保留实拍素材原有方向光，文字区只做柔和托底。
    adjusted = dict(fx,space=0,grain=0,light=False,window=0)
    if portrait and not whole:
        background = photo(size,bg,'',crop,subject)
        tone = background.convert('L').point([round(181+55*(1-math.exp(-n/42))) for n in range(256)])
        room = ImageOps.colorize(tone,(67,39,21),(255,246,230))
        shade = _sun_field(size,fx,True)
        room = Image.composite(Image.new('RGB',size,(255,249,237)),room,shade)
        if fg:
            _place_subject(room,fg,subject,daylight=True)
        im = darkroom(room,dict(adjusted,window=0,green=fx['green']*.22,vignette=fx['vignette']*.42))
    else:
        im = photo(size,bg,fg,crop,subject,whole)
        im = darkroom(im,adjusted)
        if not portrait and fx['window']:
            # 在深色区域保留纹理。高光、人物及浅色来图不叠加第二层强光。
            shade = _sun_field(size,fx,False)
            shade = ImageChops.multiply(shade,im.convert('L').point(
                [round(255*(1-smooth((n-32)/58))) for n in range(256)]))
            sun = im.point([min(255,round(n*1.34+v)) for v in [56,46,23] for n in range(256)])
            im = Image.composite(sun,im,shade)
    y,x = np.mgrid[0:1:361j,0:1:481j].astype(np.float32)
    strength = fx['space']/100
    edge,soft = fx['edge']/100,max(.04,fx['soft']/100)
    if portrait:
        right = smooth((x-.47)/.22)
        if whole:
            light = im.crop((round(w*.56),0,w,h)).convert('L').resize((1,1)).getpixel((0,0)) > 133
            tint = Image.new('RGB',size,(244,231,210) if light else (7,28,20))
            im = Image.composite(tint,im,mask(right*(.3+.46*strength),size))
    else:
        left = 1-smooth((x-edge+soft)/(2*soft))
        lower = smooth((y-.69)/.205)
        if h>w:
            lower = np.maximum(lower,smooth((y-.36)/.19))
        mix = np.maximum(left*.48*strength,lower*(.52+.27*strength))
        if fx['light']:
            mix = np.maximum(mix,1-smooth((x-.42)/.12))
            mix = np.maximum(mix,lower*.96)
            shadow = Image.new('RGB',size,(245,235,219))
        else:
            shadow = Image.new('RGB',size,(7,25,20))
        im = Image.composite(shadow,im,mask(mix,size))
    if fx['grain']:
        grain = noise(im.size,int(fx['seed'])).point([128+round((i-128)*fx['grain']/950) for i in range(256)])
        im = ImageChops.add(im,grain.convert('RGB'),offset=-128)
    return im


def _magazine_layout(im,p,q,layout,fx,portrait,warnings):
    """纪实杂志。按真实字段排印，不把参考稿上的额外字样带进来。"""
    W,H = im.size
    vert = H>W
    parts = field_strings(p,q)
    draw = ImageDraw.Draw(im)
    opts = layout['text']
    missing = {c for c in ''.join(parts.values()) if ord(c) not in glyphs() and c!='\n'}
    if missing:
        warnings.append('字体缺字 '+''.join(sorted(missing))[:20])
    dark = (im.crop((round(W*.56),0,W,H)).convert('L').resize((1,1)).getpixel((0,0))>133
            if portrait else fx['light'])
    ink = '#213a2c' if dark else '#fffdf4'
    accent = '#445844' if dark else '#f6eace'
    rule = '#667359' if dark else '#c2c5b0'
    density = {'tight':-1,'airy':1}.get(layout.get('density'),0)
    margin = .036+density*.004
    width = 1-margin*2
    footprints = {}
    def line(x,y,r,b,thickness=2):
        draw.line((round(x*W),round(y*H),round(r*W),round(b*H)),fill=rule,width=thickness)
        _line(round(x*W),round(y*H),round(r*W),round(b*H),rule,thickness)
    def put(key,s,x,y,size,span,weight=480,track=0,leading=1.32,color=None,center=False,flow=False):
        if not s:
            return y
        o = opts.get(key,{})
        cap = int(o.get('wrap',0))
        gap = track*W+o.get('tracking',0)+density*.65
        top = y*H+H*o.get('y',0)/100
        left = x*W+W*o.get('x',0)/100
        font_px = round(size*W)
        stroke = int(o.get('weight') or weight)
        if not flow and not cap:
            # 仅调整默认级差，用户放大文字后不自动缩回。
            size_test = font(font_px,stroke)
            measure = max(size_test.getlength(t)+gap*max(0,len(t)-1) for t in s.split('\n'))
            if measure>span*W:
                font_px = max(1,math.floor(font_px*span*W/measure))
        font_px = max(10,min(490,round(font_px*o.get('zoom',100)/100)))
        f = font(font_px,stroke)
        if font_px<.020*W:
            warnings.append('字号偏小，请放大')
        lines = wrap(s,f,gap,span*W,cap) if flow or cap else s.split('\n')
        if flow and not cap and len(lines)>1 and '\n' not in s:
            # 末两行均衡，优先在句读和完整短语边界换行。
            tail = ''.join(lines[-2:])
            candidates = [j for j in range(1,len(tail)) if tail[j] not in '，。！？、；：）'
                          and max(f.getlength(t)+gap*(len(t)-1) for t in [tail[:j],tail[j:]])<=span*W]
            if candidates:
                cut=min(candidates,key=lambda j:abs(j-len(tail)/2)-(3 if tail[j-1] in '，、。；' else 0))
                lines[-2:] = [tail[:cut],tail[cut:]]
        for value in lines:
            length = f.getlength(value)+gap*max(0,len(value)-1)
            xx = left+(.5*(span*W-length) if center else 0)
            base = round(top+font_px*.87)
            positions=[]
            for c in value:
                xy = (round(xx),base)
                positions.append(xy)
                footprints.setdefault(key,[]).append(draw.textbbox(xy,c,font=f,anchor='ls'))
                draw.text(xy,c,font=f,anchor='ls',fill=color or ink)
                xx += f.getlength(c)+gap
            if positions:
                _row(key,value,f,stroke,gap,color or ink,positions,footprints[key][-len(value):])
            top += font_px*(leading+density*.035)
        return top/H

    # 锁定地点字段即角标。没有字段只画引线。
    line(margin,.035,margin+.03 if parts['place'] else .184,.035,3)
    line(margin,.035,margin,.035+.03*W/H,3)
    if parts['place']:
        put('place',parts['place'],margin+.023,.054,.0208,.325,440,.0061,color=accent)
        line(.332,.067,.464 if vert else .594,.067)
    if portrait:
        x = .605 if W/H<.72 else .574 if vert else .568
        span = 1-margin-x
        put('title',parts['title'],x,.242 if vert else .215,.158,span,480,.018)
        y = .425 if vert else .439
        for s in parts['body'].splitlines() if parts['body'] else []:
            line(x,y,1-margin,y)
            y = max(y+(.096 if vert else .107),
                    put('body',s,x,y+.032,.029,span,540,.0008,1.18)+.015)
        y = put('theme',parts['theme'],x,y,.028,span,flow=True)
        if not parts['date'] and not parts['info']:
            line(x,max(.846,y+.01),1-margin,max(.846,y+.01))
    elif parts['title'] and parts['theme'] or q['role'] == '系列分页':
        x = margin
        span = width if vert else .419
        put('theme',parts['theme'],x,.467 if vert else .22,.032 if vert else .028,span,
            500,.0013,color=accent)
        title = parts['title']
        if not vert and not opts.get('title',{}).get('wrap'):
            title = re.sub(r'^([^：]{1,7}：)(?=.)',r'\1\n',title,count=1)
        y = put('title',title,x,.527 if vert else .316,.055 if vert else .044,span,530,.0008,1.25)
        put('body',parts['body'],x,max(.616 if vert else .512,y+.019),
            .039 if vert else .0273,span,480,.0004,1.51,flow=True)
    else:
        s = parts['theme'] or parts['title']
        key = 'theme' if parts['theme'] else 'title'
        x = margin
        if not opts.get(key,{}).get('wrap') and re.fullmatch('[A-Za-z]{2,}[\u3400-\u9fff]{7,12}',s):
            letters = re.match('[A-Za-z]+',s).group()
            idx = len(letters)+(len(s)-len(letters))//2
            put(key,s[:idx],x,.492 if vert else .425,.089 if vert else .061,.85 if vert else .457,320,-.0006)
            y = put(key,s[idx:],x,.58 if vert else .527,.113 if vert else .078,.84 if vert else .465,380,.008)
        else:
            y = put(key,s,x,.46 if vert else .34,.074,.86 if vert else .46,400,.0009,flow=True)
        put('body',parts['body'],x,y+.02,.028,.88 if vert else .43,flow=True)

    if parts['date'] or parts['info']:
        line(margin,.849,1-margin,.849)
        fields = ([('date',parts['date'])] if parts['date'] else [])+[('info',s) for s in parts['info'].splitlines()]
        units = [.278,.203,.224,.295] if len(fields)==4 else [1/len(fields)]*len(fields)
        x = margin
        for j,((key,s),fraction) in enumerate(zip(fields,units)):
            if j:
                line(x,.87,x,.961)
            txt = s.replace('（','\n（') if len(s)>15 else s
            side = .006 if j==len(fields)-1 else .009
            put(key,txt,x+side,.877 if '\n' in txt else .902,
                .0245 if key=='date' else .0228,width*fraction-side*2,530,0,1.34,center=True)
            x += width*fraction

    spec = layout['logo']
    mw = round(W*.113*spec['zoom']/100)
    x = round(W*spec['x']/100)-mw
    y = round(H*spec['y']/100)
    mark = _official_mark(p)
    if mark:
        mh = round(mw*mark.height/mark.width)
        mark = mark.resize((mw,mh),LZ)
        im.paste(mark,(x,y),mark)
        _image('logo','logo',mark,x,y)
        footprints['logo'] = [(x,y,x+mw,y+mh)]
    boxes = []
    for key,regions in footprints.items():
        xs,ys,rs,bs = zip(*regions)
        x,y,r,b = min(xs),min(ys),max(rs),max(bs)
        if x<.018*W or y<.018*H or r>.982*W or b>.982*H:
            warnings.append('超出安全区，请调整排版')
        for box in boxes:
            xx,yy,ww,hh=[box[n]/100*s for n,s in zip('xywh',[W,H,W,H])]
            if min(r,xx+ww)-max(x,xx)>2 and min(b,yy+hh)-max(y,yy)>2:
                warnings.append('图层重叠，请调整位置或换行')
        boxes.append(dict(key=key,x=x/W*100,y=y/H*100,w=(r-x)/W*100,h=(b-y)/H*100))
    return dict(boxes=boxes,warnings=list(dict.fromkeys(warnings)))


def render(p,i,mode='full'):
    q=p['pages'][i]
    r=q.get('ratio') or p['ratio']
    if r!=p['ratio']: p=dict(p,ratio=r)
    g=p['groups']['g'+q['group']]
    conf=g[r]
    layout=q['layout'][r]
    problems=issues(p,i)
    if q.get('directRatio')==r and q.get('printMode') in ('direct','repair'):
        return _print_candidate(p,q,mode,problems)
    if q.get('kind')==8 and q.get('core')=='C' and q.get('plog'):
        from plog import render as plog_render
        return plog_render(p,i,mode)
    import layouts
    if layout.get('style') in layouts.STYLES or q.get('variant') in layouts.GRAPHICS:
        return layouts.render(p,q,layout,conf,mode,problems)
    whole=q.get('mode')=='photo'
    bg=q['photo'] if whole else g['bg']
    fg='' if whole or mode=='bg' else q['fg']
    style=layout.get('style','dark')
    fx=conf['fx'].copy()
    if style=='sun' and mode!='bg': fx.update(light=True,space=100,edge=51,soft=20,temp=max(35,fx['temp']))
    if style=='gallery' and mode!='bg': fx.update(light=False,space=0)
    brand=p.get('brand',{})
    color=brand.get('color','#10372c')
    params=json.dumps([layout['crop'] if whole else conf['crop'],layout['subject'] if fg else {},fx,whole],sort_keys=True)
    if style=='magazine':
        portrait=q['role'] == '人物或产品介绍'
        im=_magazine_plate(SIZES[r],bg,fg,layout['crop'] if whole else conf['crop'],
                           layout['subject'],fx,whole,portrait,mode)
    elif style=='minimal' and mode=='full':
        fx['light']=True
        im=Image.new('RGB',SIZES[r],'#f2ead8')
    else:
        im=plate(SIZES[r],bg,fg,params,mode=='raw').copy()
    if mode!='raw':
        if style=='gallery' and mode=='full':
            im=Image.blend(im,Image.new('RGB',im.size,(10,18,18)),.62)
        palette=q.get('palette',brand.get('palette'))
        if palette is None and color:
            palette=[color]
        if palette:
            colors=sorted(palette,key=lambda c:Image.new('RGB',(1,1),c).convert('L').getpixel((0,0)))
            toned=ImageOps.colorize(im.convert('L'),colors[0] if len(colors)>1 else '#151515',
                                   colors[-1] if len(colors)>1 else '#fefaf5',colors[len(colors)//2])
            im=Image.blend(im,toned,.32)
    if mode!='full': return im,dict(boxes=[],warnings=problems)
    _visual(im,p,i,bg,fg,whole,layout,conf,style)
    if style=='magazine':
        return im,_magazine_layout(im,p,q,layout,fx,portrait,problems)
    return im,compose(im,p,q,layout,fx,problems)
