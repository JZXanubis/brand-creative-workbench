"""离线核对本项目的 PSD v1 和 SVG。解析器不引用写入模块，也不重用压缩算法。"""
import base64
from io import BytesIO
import re
import struct
from xml.etree import ElementTree as ET

from PIL import Image, ImageChops, ImageColor

# 独立按契约比对，避免从生成器读回同一个错误名称。
_LAYER_NAMES = ('01_原始底图或拼版照片层','02_光影与底衬层','03_人物或主体透明层','04_装饰线框与色块层',
                '05_主标题文字层','06_正文或宫格干货文字层','07_日期详情文字层','08_官方品牌Logo层')


def require(value,message):
    if not value:
        raise ValueError(message)


class Reader:
    def __init__(self,data):
        self.buf=memoryview(data)
        self.pos=0

    def take(self,n):
        end=self.pos+n
        require(n>=0 and end<=len(self.buf),'工程数据截断或长度错误')
        data=self.buf[self.pos:end]
        self.pos=end
        return data

    def unpack(self,fmt):
        layout=struct.Struct('>'+fmt)
        return layout.unpack(self.take(layout.size))

    def section(self):
        return Reader(self.take(self.unpack('I')[0]))

    def done(self):
        require(self.pos==len(self.buf),'存在多余的通道或区段数据')


def _decode(reader,w,h,count):
    require(reader.unpack('H')==(1,),'图像必须逐行使用 PackBits RLE')
    lengths=reader.unpack('H'*(h*count))
    result=[]
    for channel in range(count):
        output=bytearray()
        for line in lengths[channel*h:(channel+1)*h]:
            require(0<line<=2*w+1,'压缩行长度越界')
            payload=reader.take(line).tobytes()
            i=0
            start=len(output)
            while i<line:
                marker=payload[i]
                i+=1
                if marker<=127:
                    end=i+marker+1
                    require(end<=line,'字面包跨越行尾')
                    output.extend(payload[i:end])
                    i=end
                elif marker!=128:
                    require(i<line,'重复包缺少数据')
                    output.extend(payload[i:i+1]*(257-marker))
                    i+=1
                require(len(output)-start<=w,'压缩行超过真实宽度')
            require(len(output)-start==w,'行数据不足')
        result.append(Image.frombytes('L',(w,h),bytes(output)))
    reader.done()
    return result


def _record(reader,width,height):
    y,x,b,r,count=reader.unpack('iiiiH')
    require(0<=x<r<=width and 0<=y<b<=height,'图层边界无效')
    require(count==4,'图层须包含透明通道')
    channels=[reader.unpack('hI') for _ in range(count)]
    require({c for c,_ in channels}=={-1,0,1,2},'通道编号无效')
    require(reader.take(8)==b'8BIMnorm','混合模式无效')
    opacity,clip,flags,filler=reader.unpack('BBBB')
    require(opacity==255 and clip==filler==0 and flags in (0,2),'透明度、可见性或剪贴参数无效')
    extra=reader.section()
    extra.section().done()
    extra.section().done()
    size=extra.unpack('B')[0]
    extra.take(size+(-(size+1))%4)
    name=''
    while extra.pos<len(extra.buf):
        require(extra.take(4)==b'8BIM','附加信息签名错误')
        key=extra.take(4)
        block=extra.section()
        if key==b'luni':
            n=block.unpack('I')[0]
            name=block.take(2*n).tobytes().decode('utf-16be')
            require(not any(block.take(len(block.buf)-block.pos)),'中文名填充无效')
    require(re.match(r'^0[1-8]_[^\x00]+$',name) and re.search('[\u3400-\u9fff]',name),'缺少中文图层名')
    canonical=_LAYER_NAMES[int(name[:2])-1]
    visibility='（参考·隐藏）' if flags&2 else ''
    require(re.fullmatch(canonical+'(?:_[0-9]{2,})?'+visibility,name),'中文层名或可见性与规则不符')
    require(not flags&2 or name[:2] in ('05','06','07'),'仅允许整稿文字参考默认隐藏')
    return dict(name=name,left=x,top=y,size=(r-x,b-y),channels=channels,visible=not bool(flags&2))


def parse_psd(raw):
    doc=Reader(raw)
    require(doc.take(4)==b'8BPS' and doc.unpack('H')==(1,) and not any(doc.take(6)),'PSD 头无效')
    count,height,width,depth,space=doc.unpack('HIIHH')
    require((count,depth,space)==(3,8,3) and 0<width*height<=48000000 and max(width,height)<=30000,'PSD 尺寸或 RGB 格式无效')
    doc.section().done()
    doc.section()
    masks=doc.section()
    stacked=masks.section()
    n=stacked.unpack('h')[0]
    require(0<n<=4096,'图层数无效')
    layers=[_record(stacked,width,height) for _ in range(n)]
    names=[t['name'] for t in layers]
    require(len(set(names))==n and names==sorted(names,key=lambda x:x[:2]),'图层重名或顺序异常')
    require(names[0].startswith('01') and sum(t.startswith('08') for t in names)<=1,'底图缺失或标识重复')
    for t in layers:
        bands={}
        for c,length in t.pop('channels'):
            bands[c]=_decode(Reader(stacked.take(length)),*t['size'],1)[0]
        require(bands[-1].getbbox(),'不可交付全透明空图层')
        t['image']=Image.merge('RGBA',[bands[c] for c in (0,1,2,-1)])
    stacked.done()
    masks.section().done()
    masks.done()
    merged=Image.merge('RGB',_decode(doc,width,height,3))
    return merged,layers


def compare(a,b):
    require(a.size==b.size and a.mode==b.mode,'像素尺寸或颜色模式不一致')
    return max(high for low,high in ImageChops.difference(a,b).getextrema())


def compose(size,layers,skip=None):
    output=Image.new('RGBA',size)
    for i,layer in enumerate(layers):
        if layer['visible'] and i!=skip:
            output.alpha_composite(layer['image'],(layer['left'],layer['top']))
    return output


def verify_psd(raw,image,expected=None):
    merged,layers=parse_psd(raw)
    require(compare(merged,image.convert('RGB'))==0,'PSD 合成图与对应高清 PNG 像素不一致')
    if expected is not None:
        require(len(layers)==len(expected),'图层数量与真实绘制清单不同')
        for got,want in zip(layers,expected):
            require(all(got[k]==want[k] for k in ['name','visible','left','top']),'图层名、位置或显示状态与清单不符')
            require(compare(got['image'],want['image'])==0,'图层像素与独立绘制内容不同')
    composed=compose(merged.size,layers)
    require(composed.getchannel('A').getextrema()==(255,255),'可见图层重组后存在透明空洞')
    worst=compare(composed.convert('RGB'),merged)
    require(worst<=3,'独立图层重组与画面偏差过大，最大通道差 '+str(worst))
    for t in layers:
        if len(layers)>1 and t['visible'] and t['image'].size==merged.size and t['image'].getchannel('A').getextrema()==(255,255):
            require(compare(merged,t['image'].convert('RGB'))>0,'检测到整张成图充当分层底图')
    return layers,worst


def verify_svg(data,size,layers,expected=None):
    root=ET.fromstring(data)
    w,h=size
    ns='{http://www.w3.org/2000/svg}'
    require(root.tag==ns+'svg' and root.get('viewBox')==f'0 0 {w} {h}' and (root.get('width'),root.get('height'))==(str(w),str(h)),'SVG 画布不一致')
    groups=root.findall(ns+'g')
    require(len(groups)==len(layers)==len(root),'SVG 图层数量与 PSD 不符')
    texts=[]
    for i,(g,layer) in enumerate(zip(groups,layers)):
        require(g.findtext(ns+'title')==layer['name'] and (g.get('display')!='none')==layer['visible'],'SVG 图层名或可见性错误')
        require(g.get('{http://www.inkscape.org/namespaces/inkscape}label')==layer['name'],'SVG 分层标签不匹配')
        require(len(g)==2,'SVG 图层缺失或重复')
        item=g[1]
        t=expected[i] if expected is not None else {}
        if t:
            tag=t['type'] if t['type'] in ('line','rect','text') else 'image'
            require(item.tag==ns+tag,'SVG 图元与绘制记录不一致')
            if tag!='image':
                color=t['color']
                rgb=ImageColor.getrgb(color) if isinstance(color,str) else tuple(color)
                require(ImageColor.getrgb(item.get('stroke' if tag=='line' else 'fill',''))==rgb[:3],'SVG 图元颜色不符')
        if item.tag==ns+'image':
            ref=item.get('{http://www.w3.org/1999/xlink}href','')
            require(ref.startswith('data:image/png;base64,'),'图片未嵌入')
            require((int(item.get('x')),int(item.get('y')))==(layer['left'],layer['top']),'SVG 图片位置错误')
            require((int(item.get('width')),int(item.get('height')))==layer['image'].size,'SVG 图片尺寸错误')
            with Image.open(BytesIO(base64.b64decode(ref.split(',',1)[1],validate=True)),formats=['PNG']) as im:
                require(compare(im.convert('RGBA'),layer['image'])==0,'SVG 图像与 PSD 图层不同')
            require(layer['name'][:2] not in ('05','06','07'),'文字不得烘焙成图片')
        elif item.tag==ns+'text':
            value=''.join(item.itertext())
            texts.append(value)
            require(layer['name'][:2] in ('05','06','07') and value.strip(),'SVG 文字为空或分组错误')
            require(all(item.get(k) is not None for k in ('x','y','font-family','font-weight','font-size','letter-spacing','fill')),'缺少文字格式或坐标')
            if t:
                require(t['text']==value and float(item.get('y'))==t['baseline'],'SVG 文字或基线与原稿不符')
                xx=list(map(float,item.get('x').split()))
                require(xx==(t.get('positions') or [t['x']]),'SVG 逐字横坐标不符')
                require(float(item.get('font-size'))==t['size'] and float(item.get('font-weight'))==t.get('weight',400)
                        and float(item.get('letter-spacing'))==t.get('tracking',0)
                        and item.get('text-anchor')=='start' and item.get('font-kerning')=='none'
                        and item.get('font-family')==(t.get('family') or 'sans-serif'),
                        'SVG 字体、字重、间距或对齐不符')
        else:
            require(item.tag in (ns+'line',ns+'rect') and layer['name'][:2]=='04','未知 SVG 图元')
            if t:
                keys=('x1','y1','x2','y2') if item.tag==ns+'line' else ('x','y','width','height')
                require(all(float(item.get(k))==t[k] for k in keys),'SVG 装饰线框尺寸不符')
                if item.tag==ns+'line':
                    require(float(item.get('stroke-width'))==t.get('width',1),'SVG 装饰线宽不符')
    return texts


def validate(psd,svg,image,expected=None):
    layers,worst=verify_psd(psd,image,expected)
    texts=verify_svg(svg,image.size,layers,expected)
    return dict(size=image.size,count=len(layers),compositeMax=0,recombinedMax=worst,lines=len(texts))


def packet(path):
    """离线打开现成 ZIP。逐页用独立解析器和 Pillow 两条路径核对，无需工作台数据库。"""
    from hashlib import sha256
    from zipfile import ZipFile
    pages=[]
    with ZipFile(path) as archive:
        names=archive.namelist()
        require('缺失引用清单.txt' not in names,'有缺失引用，请先恢复')
        ids=sorted(int(m[1]) for n in names if (m:=re.fullmatch('初稿/([0-9]{2})[.]png',n)))
        require(1<=len(ids)<=18 and ids==list(range(1,len(ids)+1)),'初稿页序异常')
        expected={f'工程源文件/{i:02}.{ext}' for i in ids for ext in ('psd','svg')}
        actual=[n for n in names if n.lower().endswith(('.psd','.svg'))]
        require(expected==set(actual) and len(expected)==len(actual),'工程文件未按页配对')
        for i in ids:
            name=f'工程源文件/{i:02}'
            try:
                with Image.open(BytesIO(archive.read(f'初稿/{i:02}.png')),formats=['PNG']) as f:
                    image=f.convert('RGB')
                psd=archive.read(name+'.psd')
                layers,worst=verify_psd(psd,image)
                with Image.open(BytesIO(psd),formats=['PSD']) as f:
                    require(f.tobytes()==image.tobytes(),'Pillow 解码合成图不一致')
                words=verify_svg(archive.read(name+'.svg'),image.size,layers)
                test=next((n for n in reversed(range(len(layers))) if layers[n]['visible']),None)
                changed=False
                moved=False
                if test is not None:
                    base=compose(image.size,layers)
                    changed=base.tobytes()!=compose(image.size,layers,test).tobytes()
                    replacement=list(layers)
                    replacement[test]={**layers[test],'left':layers[test]['left']+9}
                    moved=base.tobytes()!=compose(image.size,replacement).tobytes()
                    require(changed and moved,'关闭或移动图层后重组画布完全不变')
                pages.append(dict(page=i,size=image.size,master=sha256(image.tobytes()).hexdigest(),
                                  compositeMax=0,recombinedMax=worst,textRows=len(words),
                                  layers=[t['name'] for t in layers],hidden=[t['name'] for t in layers if not t['visible']],
                                  moved=moved,toggled=changed))
            except (ValueError,KeyError,OSError,ET.ParseError) as exc:
                raise ValueError(f'第 {i:02} 页 · {exc}') from exc
    return dict(pages=pages,validated=len(pages),failed=0)


if __name__=='__main__':
    import argparse
    import json
    parser=argparse.ArgumentParser(description='只读核验设计包内高清 PNG、PSD 和 SVG')
    parser.add_argument('zip')
    print(json.dumps(packet(parser.parse_args().zip),ensure_ascii=False,indent=2))
