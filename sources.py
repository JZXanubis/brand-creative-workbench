"""把高清画布的独立绘制记录写为 PSD 1 和离线分层 SVG。"""
import base64
from collections import Counter
from io import BytesIO
import struct
import xml.etree.ElementTree as ET

from PIL import Image, ImageColor, ImageDraw

import source_audit

NAMES = ('01_原始底图或拼版照片层', '02_光影与底衬层', '03_人物或主体透明层',
         '04_装饰线框与色块层', '05_主标题文字层', '06_正文或宫格干货文字层',
         '07_日期详情文字层', '08_官方品牌Logo层')
SVG = 'http://www.w3.org/2000/svg'
INK = 'http://www.inkscape.org/namespaces/inkscape'
XLINK = 'http://www.w3.org/1999/xlink'
for _prefix, _namespace in [('',SVG),('inkscape',INK),('xlink',XLINK)]:
    ET.register_namespace(_prefix,_namespace)


def _size(data):
    return struct.pack('>I',len(data)) + data


def _rle(band):
    """逐行编码，单包至多 128 个样本。连续色区使用重复包，细节区域使用字面包。"""
    w, h = band.size
    raw = band.tobytes()
    rows = []
    lengths = []
    for start in range(0,len(raw),w):
        row = raw[start:start+w]
        compressed = bytearray()
        for off in range(0,w,128):
            block = row[off:off+128]
            n = len(block)
            if n > 1 and block.count(block[:1]) == n:
                compressed.extend((257-n,block[0]))
            else:
                compressed.append(n-1)
                compressed.extend(block)
        lengths.append(len(compressed))
        rows.append(compressed)
    if sum(lengths) % 2:
        rows[-1].append(128)  # PackBits 空操作，纳入最后一行计数，保持通道起点偶对齐
        lengths[-1] += 1
    return struct.pack('>'+str(h)+'H', *lengths), b''.join(rows)


def _tag(code,data):
    return b'8BIM'+code+_size(data+b'\0'*(-len(data)%4))


def _layer(layer, number):
    frame = layer['image']
    x,y = layer['left'],layer['top']
    data = bytearray()
    record = bytearray(struct.pack('>iiiiH',y,x,y+frame.height,x+frame.width,4))
    for channel, component in zip((0,1,2,-1),'RGBA'):
        lengths, payload = _rle(frame.getchannel(component))
        record.extend(struct.pack('>hI',channel,2+len(lengths)+len(payload)))
        data.extend(b'\0\1')
        data.extend(lengths)
        data.extend(payload)
    record.extend(b'8BIMnorm')
    record.extend((255,0,0 if layer['visible'] else 2,0))
    fallback = f"{layer['name'][:2]} Layer {number:03}".encode('ascii')
    pascal = bytes([len(fallback)]) + fallback
    unicode_name = layer['name'].encode('utf-16be')
    fields = b'\0'*8+pascal+b'\0'*(-len(pascal)%4)
    fields += _tag(b'luni',struct.pack('>I',len(unicode_name)//2)+unicode_name)
    fields += _tag(b'lyid',struct.pack('>I',number))
    record.extend(_size(fields))
    return record,data


def psd(image, layers):
    """通道 ID 为 R、G、B、透明度。普通混合，记录自底向上。"""
    w,h = image.size
    if not layers or len(layers)>32767 or max(w,h)>30000:
        raise ValueError('PSD 图层数或画布尺寸超限')
    stream = BytesIO()
    stream.write(struct.pack('>4sH6xHIIHH',b'8BPS',1,3,h,w,8,3))
    stream.write(b'\0'*8)
    records = bytearray(struct.pack('>h',len(layers)))
    channels = bytearray()
    for n, layer in enumerate(layers,1):
        entry, data = _layer(layer,n)
        records.extend(entry)
        channels.extend(data)
    size = len(records)+len(channels)
    stream.write(struct.pack('>II',size+8,size))
    stream.write(records)
    stream.write(channels)
    del records,channels
    stream.write(b'\0'*4)  # 全局图层蒙版
    stream.write(b'\0\1')
    payloads = []
    for channel in 'RGB':
        table,payload = _rle(image.getchannel(channel))
        stream.write(table)
        payloads.append(payload)
    for payload in payloads:
        stream.write(payload)
    return stream.getvalue()


def _hex(color):
    if isinstance(color,str):
        color = ImageColor.getrgb(color)
    return '#%02x%02x%02x'%tuple(color[:3])


def _image_node(group,layer):
    buf=BytesIO()
    frame=layer['image'].copy()
    frame.info.clear()
    frame.save(buf,'PNG',compress_level=2)
    attrs=dict(x=str(layer['left']),y=str(layer['top']),width=str(frame.width),height=str(frame.height))
    attrs['{'+XLINK+'}href']='data:image/png;base64,'+base64.b64encode(buf.getvalue()).decode('ascii')
    ET.SubElement(group,'image',attrs)


def _text_node(group,t):
    family=t.get('family') or 'sans-serif'
    if any(c in family for c in ('/', '\\', ':', '\n', '\r')):
        raise ValueError('SVG 仅接受字体家族名')
    attrs={'x':str(t['x']),'y':str(t['baseline']),'font-family':family,
           'font-size':str(t['size']),'font-weight':str(t.get('weight',400)),
           'letter-spacing':str(t.get('tracking',0)),'fill':_hex(t['color']),
           'text-anchor':'start','font-kerning':'none','xml:space':'preserve'}
    if t.get('positions'):
        attrs['x']=' '.join(map(str,t['positions']))
    ET.SubElement(group,'text',attrs).text=t['text']


def _shape_node(group,t):
    color=_hex(t['color'])
    if t['type']=='line':
        attrs={k:str(t[k]) for k in ('x1','y1','x2','y2')}
        attrs.update({'stroke':color,'stroke-width':str(t.get('width',1))})
        ET.SubElement(group,'line',attrs)
    else:
        attrs={k:str(t[k]) for k in ('x','y','width','height')}
        attrs.update({'fill':color})
        ET.SubElement(group,'rect',attrs)


def svg(image,layers):
    w,h=image.size
    root=ET.Element('svg',xmlns=SVG,version='1.1',width=str(w),height=str(h),viewBox=f'0 0 {w} {h}')
    for n,layer in enumerate(layers,1):
        attrs={'id':f'layer-{n:03}','{'+INK+'}groupmode':'layer','{'+INK+'}label':layer['name']}
        if not layer['visible']:
            attrs['display']='none'
        group=ET.SubElement(root,'g',attrs)
        ET.SubElement(group,'title').text=layer['name']
        if layer['type']=='text':
            _text_node(group,layer)
        elif layer['type'] in ('line','rect'):
            _shape_node(group,layer)
        else:
            _image_node(group,layer)
    return ET.tostring(root,encoding='utf-8',xml_declaration=True)


def _group(record):
    kind,key=record['type'],record.get('key','')
    if kind=='text':
        if key in ('theme','title','number','unit','main','headline'):
            return 5
        if key in ('date','place','info','details','location','time'):
            return 7
        return 6
    return {'photo':1,'subject':3,'effect':2,'line':4,'rect':4,'logo':8}[kind]


def _positions(t):
    coords=t.get('positions') or []
    return [v[0] if isinstance(v,(tuple,list)) else v for v in coords]


def _raster(t):
    """仅栅格化 PSD 专用的单行文字或单个矢量，不动 SVG 文字。"""
    from engine import font, FONT_FAMILY
    if t.get('image') is not None:
        return t['image'].convert('RGBA'),round(t.get('x',0)),round(t.get('y',0))
    kind=t['type']
    if kind=='text':
        t['family']=FONT_FAMILY
        f=font(round(t['size']),int(t.get('weight',400)))
        xx=t['x']
        positions=[]
        for c in t['text']:
            positions.append(xx)
            xx+=f.getlength(c)+t.get('tracking',0)
        t['positions']=_positions(t) or positions
        bounds=[f.getbbox(c,anchor='ls') for c in t['text']]
        x=min(a[0]+v for a,v in zip(bounds,t['positions']))
        y=t['baseline']+min(a[1] for a in bounds)
        right=max(a[2]+v for a,v in zip(bounds,t['positions']))
        bottom=t['baseline']+max(a[3] for a in bounds)
        pad=2
    elif kind=='line':
        x,right=sorted((t['x1'],t['x2']))
        y,bottom=sorted((t['y1'],t['y2']))
        pad=int(t.get('width',1))+1
    elif kind=='rect':
        x,y=t['x'],t['y']
        right,bottom=x+t['width'],y+t['height']
        pad=1
    else:
        raise ValueError('图层缺少透明像素 '+str(kind))
    u,v=int(x)-pad,int(y)-pad
    frame=Image.new('RGBA',(round(right)-u+pad+2,round(bottom)-v+pad+2))
    draw=ImageDraw.Draw(frame)
    if kind=='text':
        for c,at in zip(t['text'],t['positions']):
            draw.text((at-u,t['baseline']-v),c,font=f,anchor='ls',fill=t['color'])
    elif kind=='line':
        draw.line((t['x1']-u,t['y1']-v,t['x2']-u,t['y2']-v),width=t.get('width',1),fill=t['color'])
    else:
        draw.rectangle((x-u,y-v,right-u-1,bottom-v-1),fill=t['color'])
    return frame,u,v


def _normalize(size,records):
    result=[]
    w,h=size
    for original in records:
        item=dict(original)
        if item['type']=='text' and not item.get('text','').strip():
            continue
        frame,x,y=_raster(item)
        box=frame.getchannel('A').getbbox()
        if not box:
            continue
        l,t,r,b=box
        l,t,r,b=max(l,-x),max(t,-y),min(r,w-x),min(b,h-y)
        if r<=l or b<=t:
            raise ValueError('绘制内容位于画布外，请调整版式')
        if (l,t,r,b)!=(0,0,*frame.size):
            frame=frame.crop((l,t,r,b))
        item.update(image=frame,left=x+l,top=y+t,visible=item.get('visible',True),group=_group(item))
        result.append(item)
    result.sort(key=lambda item:item['group'])
    totals=Counter(item['group'] for item in result)
    indices=Counter()
    for item in result:
        idx=item['group']
        indices[idx]+=1
        suffix=f"_{indices[idx]:02}" if totals[idx]>1 else ''
        if not item['visible']:
            suffix+='（参考·隐藏）'
        item['name']=NAMES[idx-1]+suffix
    return result


def build(image,records):
    """同一套记录生成两种文件。独立解码成功后才交给打包器。"""
    normalized=_normalize(image.size,records)
    if not normalized:
        raise ValueError('缺少可交接的真实绘制图层')
    psd_bytes=psd(image,normalized)
    svg_bytes=svg(image,normalized)
    result=source_audit.validate(psd_bytes,svg_bytes,image,normalized)
    result['groups']=sorted({t['group'] for t in normalized})
    result['layers']=[t['name'] for t in normalized]
    return psd_bytes,svg_bytes,result


def _guided(rows, literal, guides, size):
    """将用户框选的原文按现有字号比例放进指定框，未标注项保持原有位置。"""
    import engine
    lines=[s for s in literal.splitlines() if s.strip()]
    if not guides or len(guides)!=len(lines):
        return rows
    for line,rect in zip(lines,guides):
        if not rect:
            continue
        for start in range(len(rows)):
            if not line.startswith(rows[start]['text']):
                continue
            joined=''
            end=start
            while end<len(rows) and len(joined)<len(line):
                joined+=rows[end]['text']
                end+=1
            if joined==line:
                break
        else:
            raise ValueError('未找到标注对应的完整文字，请复核整稿原文和排版')
        w,h=size
        x,y=round(w*rect['x']/100),round(h*rect['y']/100)
        width,height=round(w*rect['w']/100),round(h*rect['h']/100)
        if min(x,y)<0 or min(width,height)<1 or x+width>w+1 or y+height>h+1:
            raise ValueError('整稿文字标注超出画布')
        first=rows[start]
        # 参考字与标注框接近时保留原有换行、字距和字号层级，只按框缩放、定位。
        selected=rows[start:end]
        if all(t.get('bbox') and t.get('positions') for t in selected):
            left,top,right,bottom=zip(*(t['bbox'] for t in selected))
            l,b=min(left),min(top)
            bw,bh=max(1,max(right)-l),max(1,max(bottom)-b)
            sx,sy=width/bw,height/bh
            if .7<=sx/sy<=1.45:
                sx=1 if abs(width-bw)<=6 else sx
                sy=1 if abs(height-bh)<=6 else sy
                dx,dy=x+(width-bw*sx)/2,y+(height-bh*sy)/2
                for row in selected:
                    row.update(x=round(dx+(row['x']-l)*sx),
                               baseline=round(dy+(row['baseline']-b)*sy),
                               size=max(1,round(row['size']*min(sx,sy))),
                               tracking=row.get('tracking',0)*sx,
                               positions=[round(dx+(v-l)*sx) for v in _positions(row)])
                continue
        stroke=first.get('weight',400)
        lo,hi=1,max(1,min(height,1200))
        while lo<hi:
            mid=(lo+hi+1)//2
            f=engine.font(mid,stroke)
            parts=engine.wrap(line,f,0,width,0)
            if mid*(1+(len(parts)-1)*1.14)<=height and max(map(f.getlength,parts))<=width:
                lo=mid
            else:
                hi=mid-1
        parts=engine.wrap(line,engine.font(lo,stroke),0,width,0)
        rows[start:end]=[dict(first,text=text,x=x,baseline=y+round(lo*(.88+k*1.14)),size=lo,
                              tracking=0,positions=None) for k,text in enumerate(parts)]
    return rows


def _placed_guides(guides,original,size):
    """选框以原始整稿为准。长竖等比置入后，文字相应平移到画面内。"""
    if not guides:
        return guides
    sw,sh=original
    w,h=size
    if not sw or not sh or sw*h==sh*w:
        return guides
    factor=min(w/sw,h/sh)
    tw,th=round(sw*factor),round(sh*factor)
    dx,dy=(w-tw)//2,(h-th)//2
    return [dict(x=(dx*100+g['x']*tw)/w,y=(dy*100+g['y']*th)/h,
                 w=g['w']*tw/w,h=g['h']*th/h) if g else None for g in guides]


def _references(p,i,size):
    """整稿的参考文字按本地同画幅布局缩放，画内已有的字不再显示第二遍。"""
    import engine
    from studio import SIZES
    from copy import deepcopy
    local=deepcopy(p)
    q=local['pages'][i]
    q.update(printMode='',core='B',mode='photo',photo=q['direct'])
    q['slots']=[]
    src=next(t for t in p['assets'] if t['id']==q['direct'])
    sw,sh=src.get('w'),src.get('h')
    if sw and sh:
        source_ratio=next((r for r,(w,h) in SIZES.items() if sw*h==sh*w),None)
        if source_ratio in q['layout']:
            q['ratio']=local['ratio']=source_ratio
    layout=q['layout'][q.get('ratio') or p['ratio']]
    if layout.get('style') in ('minimal','collage'):
        layout['style']='magazine'
    master,_,records=engine.layers(local,i)
    scale=min(size[0]/master.width,size[1]/master.height)
    width,height=round(master.width*scale),round(master.height*scale)
    dx,dy=(size[0]-width)//2,(size[1]-height)//2
    sx,sy=width/master.width,height/master.height
    refs=[]
    for row in records:
        if row['type']!='text':
            continue
        t=dict(row,visible=False)
        t.pop('image',None)
        t.update(x=dx+round(t['x']*sx),baseline=dy+round(t['baseline']*sy),
                 size=max(1,round(t['size']*sy)),tracking=t.get('tracking',0)*sx)
        if t.get('positions'):
            t['positions']=[dx+round(n*sx) for n in _positions(t)]
        if t.get('bbox'):
            t['bbox']=tuple(dy+round(v*sy) if k%2 else dx+round(v*sx) for k,v in enumerate(t['bbox']))
        refs.append(t)
    guides=_placed_guides(q.get('directGuides'),(src.get('w'),src.get('h')),size)
    return _guided(refs,q.get('directText',''),guides,size)


def build_page(p,i,im,info,records):
    import brief
    q=p['pages'][i]
    ratio=q.get('ratio') or p['ratio']
    direct=q.get('printMode') in ('direct','repair') and q.get('directRatio')==ratio
    if any('缺字' in reason for reason in info.get('warnings',())):
        raise ValueError('字体缺字，请核对文字与字库')
    if direct:
        if q.get('directText')!=brief.literal(p,q):
            raise ValueError('整稿逐字内容已变，请先重新确认')
        if not any(t['type']=='logo' for t in records):
            raise ValueError('未分离官方标识，请先使用官方 Logo 修正')
        if not any(t['type']=='text' for t in records):
            records=[*records,*_references(p,i,im.size)]
        if any(t['type']=='text' and t.get('visible',True) for t in records):
            raise ValueError('整稿文字参考必须默认隐藏')
        content=''.join(t['text'] for t in records if t['type']=='text')
        hard=Counter(x for x in q.get('directText','').splitlines() if x.strip())
        if any(content.count(value)<n for value,n in hard.items()):
            raise ValueError('整稿文字参考与确认原文不完整，请调整本地版式或补齐原文位置')
    if (brief.literal(p,q).strip() and q.get('core')!='C' and
            not any(t['type']=='text' for t in records)):
        raise ValueError('缺少文字绘制记录，无法交接可编辑文字')
    if q['layout'][ratio].get('style')=='collage' and not direct and q.get('core')!='C':
        slots=[t.get('key') for t in records if t['type']=='photo' and t.get('key','').startswith('slot')]
        if len(q.get('slots') or []) not in (2,3) or slots!=[f'slot{n+1}' for n in range(len(q['slots']))]:
            raise ValueError('部分拼版照片未独立分层')
    return build(im,records)
