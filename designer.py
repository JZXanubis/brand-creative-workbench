"""设计师内部执行单。预览与 ZIP 共用清单，只收录当前选择，绝不序列化项目快照。"""
from base64 import b64encode
from hashlib import sha256
from html import escape
from io import BytesIO
import math
import re
from zipfile import ZIP_DEFLATED, ZipFile

from PIL import Image, ImageOps

import brief
import studio as s


_PRIVATE = re.compile(
    r'(?i)(?:(?<![A-Z])[A-Z]:[\\/]|\\\\[^\\]+\\|file[:]//|/(?:home|Users|mnt|var|private|tmp)/|'
    r'api[ _-]?key|bearer\s|authorization\s*[:=]|(?:token|password|secret|密钥|密码)\s*[:=：]|'
    r'\b(?:sk[-]|gh[pousr]_|github_pat_)[a-z0-9_-]{8,}|AI[z]a[0-9a-z_-]{16,}|[\w.+-]+@[\w.-]+\.[a-z]{2,}|'
    r'(?<!\d)1[3-9]\d{9}(?!\d)|(?<!\d)(?:\d{1,3}\.){3}\d{1,3}(?!\d))'
)
_STYLE = dict(dark='暗调静奢大片', sun='温润日光画报', minimal='极简纯字海报', gallery='居中画廊展签',
              magazine='纪实杂志', lesson='白框插图与要点', collage='上下拼版', story='分段横线叙事', countdown='大数字官宣')
_FORM = dict(illustration='主题插画',grid='亮点宫格',wire='几何线框',map='复古导览',schedule='课表')
_DENSITY = dict(tight='紧凑', normal='舒适', airy='大气')
_FX = dict(spot='聚光', cx='中心横向', cy='中心纵向', radius='半径', side='侧光', window='窗影',
           temp='色温', green='品牌色', vignette='暗角', grain='颗粒', space='底衬', edge='覆盖', soft='过渡')
_USE = {'光影','字体','构图','人物','配色'}
_CSS = """
*{box-sizing:border-box}body{margin:0;background:#f6f5f0;color:#1d352e;font:15px/1.72 'Microsoft YaHei UI',sans-serif;overflow-wrap:anywhere}
main{max-width:1160px;margin:auto;padding:clamp(12px,3vw,36px)}header{background:#173c33;color:#fffcef;padding:clamp(16px,4vw,42px)}
h1,h2{font-family:'Noto Serif SC',SimSun,serif;font-weight:600;line-height:1.4}h1{font-size:clamp(26px,4vw,38px);margin:6px 0}header p{color:#e4d7b6;margin:6px 0}
h2{font-size:23px;margin:0 0 16px}h2 span{color:#a3814d;padding-right:12px}h3{font-size:15px;margin:16px 0 5px}small,.muted{font-size:13px;color:#61736b}p{margin:5px 0}
section{padding:clamp(14px,2.6vw,29px);margin:16px 0;background:white;border:1px solid #dedfd5}
a{color:#176255;text-underline-offset:4px}nav{display:flex;gap:6px 16px;flex-wrap:wrap;margin-top:14px}
.warn{color:#924724;background:#fff3e4;padding:10px 14px;margin:9px 0}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,305px),1fr));gap:10px 24px}
.grid>div{min-width:0}.copy{background:#f1f5ef;padding:13px 16px;border-left:3px solid #3d7761;font-weight:500}
.copy,.note{white-space:pre-wrap}.note{margin-bottom:6px}figure{margin:0 0 10px;position:relative;background:#edece3}img{display:block;width:100%;height:auto}
.pin{display:grid;place-items:center;position:absolute;transform:translate(-50%,-50%);background:#b82e28;color:white;border-radius:50%;font:700 12px/1 sans-serif;width:23px;height:23px;border:2px solid white;box-shadow:0 1px 6px #241d1559}
.refs{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(195px,100%),1fr));gap:18px}.refs img{height:148px;object-fit:contain;background:#f1f2ec;margin-bottom:9px}
.line{border-top:1px solid #e1e6dd;padding:8px 0}.stamp{display:inline-block;color:#7d5529;font-size:13px;margin-bottom:5px}
@media print{body{background:white}main{padding:0}nav{display:none}section.page{break-before:page}figure,.note,.copy{break-inside:avoid}*{print-color-adjust:exact}}
"""


def _safe(value):
    text = str(value if value is not None else '')
    return '〔含敏感信息，已省略〕' if _PRIVATE.search(text) else text


def _h(value):
    return escape(_safe(value))


def _percent(value):
    x = float(value)
    if not math.isfinite(x) or not 0 <= x <= 100:
        raise ValueError()
    return f'{x:g}'


def _preview_image(image, bound):
    sample = ImageOps.exif_transpose(image)
    sample.thumbnail(bound)
    data = BytesIO()
    sample.save(data, 'WEBP', quality=88)
    return 'data:image/webp;base64,' + b64encode(data.getvalue()).decode('ascii')


def _print_mode(p, q):
    mode = q.get('printMode')
    return mode if mode in ('direct','repair') and q.get('directRatio') == (q.get('ratio') or p['ratio']) else ''


def _direction(p, q):
    printed = _print_mode(p, q)
    if printed:
        text = '整张直出 · 沿用整稿的构图、光影与排版，文字和标识不重复叠加。'
        if printed == 'repair':
            rect = q.get('logoRect') or dict(x=78,y=1,w=20,h=17)
            text += '已使用官方 Logo 修正。'
            if q.get('logoClean'):
                text += '原图已留白，仅叠加标识。'
            else:
                text += ('原图修标区域以左上角为原点，'
                         f"横向 {rect.get('x')}%，纵向 {rect.get('y')}%，"
                         f"宽 {rect.get('w')}%，高 {rect.get('h')}%。检查旧标残影及边缘。")
            text += f"标识位置为{brief.corner(p,q)}，宽度 {q.get('markSize',11)}%，边距 {q.get('margin',4)}%。"
        return '<p>'+_h(text)+'</p>'
    ratio = q.get('ratio') or p['ratio']
    group = p['groups']['g'+q['group']][ratio]
    layout = q['layout'][ratio]
    fx = group['fx']
    style = layout.get('style', 'dark')
    whole = q.get('mode') == 'photo'
    form = _FORM.get(q.get('variant'))
    items = (['实拍快发'] if q.get('core')=='C' else
             [form or _STYLE.get(style, '自定义版式'), _DENSITY.get(layout.get('density'), '舒适')])
    if style=='collage' and q.get('core')!='C':
        for n,slot in enumerate(q.get('slots') or [],1):
            items.append(f"第 {n} 格取景 {slot.get('x',50)}% / {slot.get('y',50)}%，缩放 {slot.get('zoom',100)}%")
    elif form and not q.get('photo'):
        items.append('按确认内容绘制，未使用外部照片')
    elif style != 'minimal' or q.get('core')=='C':
        items.append('整张照片' if whole else '背景与人物或产品分层')
        crop = (layout if whole else group).get('crop', {})
        items.append(f"取景中心 {crop.get('x',50)}% / {crop.get('y',50)}%，缩放 {crop.get('zoom',100)}%")
        if not whole and q.get('fg'):
            if style == 'magazine' and q.get('role') == '人物或产品介绍':
                items.append('主体偏左，保留真实方向与姿态，按初稿避开文字区')
            else:
                pos = layout['subject']
                items.append(f"主体锚点 {pos['x']}% / {pos['y']}%，缩放 {pos['zoom']}%" +
                             ('，水平翻转' if pos.get('flip') else ''))
    sign = layout.get('logo', {})
    if q.get('corner'):
        corner={'tl':'左上','tr':'右上','bl':'左下','br':'右下'}.get(q['corner'],'右上')
        items.append(f"标识{corner}，宽度 {q.get('markSize',11)}%，边距 {q.get('margin',4)}%")
    else:
        items.append(f"标识右上锚点 {sign.get('x',94)}% / {sign.get('y',6)}%，缩放 {sign.get('zoom',100)}%")
    colors = q.get('palette') or p.get('brand', {}).get('palette') or []
    if colors:
        items.append('配色 ' + ' '.join(colors[:5]))
    lights = ['柔白底衬' if fx.get('light') else '暗部底衬']
    if q.get('core')=='C':
        lights = ['保留实拍光向与细节']
    elif style == 'magazine' and q.get('role') == '人物或产品介绍':
        lights = ['保留原照光向和材质' if whole else '暖米白建筑空间与自然斜影']
    lights += [name+' '+str(fx[key]) for key, name in _FX.items() if key in fx]
    return '<p>'+_h(' · '.join(items))+'</p><p class="muted">'+_h(' · '.join(lights))+'</p>'


class _Packet:
    def __init__(self, p, archive=None):
        self.p = p
        self.archive = archive
        self.brand = p.get('brand') or {}
        self.assets = {a['id']: a for a in p.get('assets', [])
                       if (not a.get('projectId') or a['projectId'] == p.get('id'))
                       and (not a.get('brandId') or a['brandId'] == self.brand.get('id'))}
        self.missing = []
        self.notes = []
        self.loaded = {}

    def missing_item(self, message):
        self.missing.append(_safe(message))
        return '<p class="warn">'+_h(message)+'</p>'

    def file(self, key, stem, label, *, thumbnail=False):
        """所有路径从固定前缀、序号与解码格式生成，外部文件名仅显示在文字说明里。"""
        if not isinstance(key, str) or not re.fullmatch(r'a[0-9a-f]{64}', key):
            return self.missing_item(label+' · 待补原图')
        try:
            cache_key = stem.split('/')[0], key
            if cache_key not in self.loaded:
                path = s.asset(key)
                raw = path.read_bytes()
                digest = sha256(raw).hexdigest()
                if key != 'a'+digest:
                    raise ValueError()
                with Image.open(BytesIO(raw), formats=['JPEG','WEBP','PNG']) as im:
                    if im.width * im.height > 48000000:
                        raise ValueError()
                    im.load()
                    metadata = list(im.info.values()) + list(im.getexif().values())
                    if 0x8825 in im.getexif() or any(_PRIVATE.search(v) for v in metadata if isinstance(v, str)):
                        return self.missing_item(label+' · 图片元数据需脱敏后重新导入')
                    suffix = {'PNG':'.png', 'JPEG':'.jpg', 'WEBP':'.webp'}[im.format]
                    target = stem + suffix
                    if self.archive is not None:
                        self.archive.writestr(target, raw)
                        src = target
                    else:
                        src = _preview_image(im, (360, 260)) if thumbnail else ''
                    self.loaded[cache_key] = (target, src, f'{im.width} × {im.height}')
            target, src, size = self.loaded[cache_key]
        except (OSError, ValueError, Image.DecompressionBombError, SyntaxError):
            return self.missing_item(label+' · 原图缺失或不可读，请重新定位')
        content = ('<img src="'+src+'" alt="'+_h(label)+'">' if thumbnail else '') + _h(label)
        if self.archive is not None:
            content = '<a href="'+target+'">'+content+'</a>'
        return '<div>'+content+'<div class="muted">'+target+' · '+size+'</div></div>'

    def references(self):
        items = []
        for image in self.p.get('inspiration', []):
            if ((image.get('brandId') and image['brandId'] != self.brand.get('id')) or
                    (image.get('projectId') and image['projectId'] != self.p.get('id'))):
                continue
            uses = [x for x in image.get('uses', []) if x in _USE]
            if uses:
                items.append((image.get('id'), image.get('name') or '外部灵感', uses))
        blocks = []
        for j, (key, name, uses) in enumerate(items, 1):
            number = f'{j:02}'
            part = self.file(key, '参考/'+number, '参考 '+number+' · '+name, thumbnail=True)
            blocks.append('<div>'+part+'<strong>借鉴'+_h('、'.join(uses))+'</strong></div>')
        return ('<section id="refs"><h2>整套参考</h2><p class="muted">按标注用途借鉴。参考图不可直接代替已授权的成品素材。</p>'
                '<div class="refs">'+(''.join(blocks) or '未选参考')+'</div></section>')

    def annotations(self, q, number):
        ratio = q.get('ratio') or self.p['ratio']
        pins, notes, count = [], [], {}
        for a in self.p.get('annotations', []):
            if a.get('uid') != q['uid'] or not a.get('note'):
                continue
            r = a.get('ratio', ratio)
            count[r] = count.get(r, 0) + 1
            k = count[r]
            try:
                x, y = _percent(a['x']), _percent(a['y'])
            except (ValueError, KeyError, TypeError):
                self.missing_item(f'第 {number} 页 · 批注 {k} 位置无效')
                x = y = '未知'
            else:
                if r == ratio:
                    pins.append(f'<span class="pin" style="left:{x}%;top:{y}%">{k}</span>')
            other = '' if r == ratio else ' · 其他画幅'
            notes.append(f"红点 {k} · {r}{other} · 横向 {x}% / 纵向 {y}% · 基于 v{a.get('rev',0)}\n{a['note']}")
        feedback = [f"满意、保留　{q.get('keep') or '未填写'}", f"待改　{q.get('change') or '未填写'}"]
        if q.get('keep') or q.get('change'):
            feedback.insert(0, f"页面意见 · 基于 v{q.get('feedbackRev', self.p.get('rev',0))}")
        lines = feedback + notes
        self.notes.append('第 '+number+' 页 · '+_safe(q['name'])+'\n'+'\n'.join(map(_safe,lines)))
        return ''.join(pins), ''.join('<div class="note line">'+_h(x)+'</div>' for x in lines)

    def materials(self, q, number):
        printed = _print_mode(self.p, q)
        layout = q['layout'][q.get('ratio') or self.p['ratio']]
        if printed:
            entries = [('整张直出', q.get('direct'))]
        elif q.get('core')=='C':
            entries = [('实拍原片',q.get('photo'))]
        elif layout.get('style')=='collage' and q.get('slots'):
            entries = [(f'拼版照片{n}',slot.get('id')) for n,slot in enumerate(q['slots'],1)]
        elif not q.get('photo') and (q.get('kind')==4 or q.get('variant')=='schedule' or
                                     layout.get('style') in ('story','countdown')):
            return '本页根据已确认内容直接排版，无外部照片。'
        elif layout.get('style') == 'minimal':
            return '本页采用纯文字版式。'
        elif q.get('mode') == 'photo':
            role = '重塑照片' if self.assets.get(q.get('photo'),{}).get('aiPortrait') else '整张照片'
            entries = [(role, q.get('photo'))]
        else:
            entries = [('背景', self.p['groups']['g'+q['group']].get('bg'))]
            if q.get('fg'):
                entries.append(('主体', q.get('fg')))
        blocks = []
        prefix = f'第 {number} 页 · '
        for role, key in entries:
            meta = self.assets.get(key, {})
            original = meta.get('original')
            if meta.get('aiPortrait') and not original:
                blocks.append(self.missing_item(prefix+'重塑照片请关联获准原照'))
                continue
            if meta.get('checked') is not True:
                blocks.append(self.missing_item(prefix+role+'原图缺失或待审核，请确认素材授权'))
                continue
            if original:
                source = self.assets.get(original,{})
                if source.get('checked') is not True or original == key:
                    blocks.append(self.missing_item(prefix+role+'原照未关联或待审核，请重新确认'))
                    continue
                title = role+'原照'
                blocks.append(self.file(original, '素材/'+number+'-'+title,
                                        prefix+title+' · '+source.get('name','')))
            blocks.append(self.file(key, '素材/'+number+'-'+role, prefix+role+' · '+meta.get('name', '')))
        return ''.join(blocks)

    def draft(self, i, number, pins):
        from server import render
        import engine
        import sources
        q=self.p['pages'][i]
        printed=_print_mode(self.p,q)
        links=''
        project=dict(self.p,ratio=q.get('ratio') or self.p['ratio'])
        if printed=='direct':
            reason=f'第 {number} 页 · 请先在画布选择「用官方 Logo 修正」，清理原标并核准后再导出工程。'
            if self.archive is not None:
                raise ValueError(reason)
            links=self.missing_item(reason)
        try:
            if self.archive is None:
                im,info=render(project,i)
            else:
                im,info,records=engine.layers(project,i)
        except (ValueError, OSError, KeyError, Image.DecompressionBombError):
            return self.missing_item('第 '+number+' 页 · 无法生成初稿，请检查素材、标识与版式')
        if self.archive is not None:
            try:
                psd,svg,audit=sources.build_page(project,i,im,info,records)
            except (ValueError,KeyError,TypeError,OSError,OverflowError) as err:
                raise ValueError(f'第 {number} 页 · 工程源文件校验未通过 · '+_safe(str(err))) from None
            stem='工程源文件/'+number
            for suffix,data in (('.psd',psd),('.svg',svg)):
                self.archive.writestr(stem+suffix,data,compress_type=ZIP_DEFLATED,compresslevel=1)
            absent='、'.join(name for j,name in enumerate(sources.NAMES,1) if j not in audit['groups'])
            links=(f'<p><a href="{stem}.psd">分层 PSD</a>　<a href="{stem}.svg">可编辑 SVG</a></p>'
                   f'<p>{im.width} × {im.height} px · {audit["count"]} 个独立图层</p>'
                   f'<p class="muted">本页不适用　{_h(absent or "无")}</p>')
            if printed:
                marked=sum(bool(t) for t in q.get('directGuides') or [])
                links+=('<p class="warn">主视觉保留画内原字，已分离标识。文字参考默认隐藏。'
                        f'已标注 {marked} 条原文的位置，其余参考使用同画幅精排位置。'
                        '请先清除画内旧字、核准参考文字位置，再逐层开启替换，避免双字。画内原字本身无法双击编辑。</p>')
            src = '初稿/'+number+'.png'
            buf = BytesIO()
            im.save(buf,'PNG',compress_level=2)
            self.archive.writestr(src,buf.getvalue())
        else:
            src = _preview_image(im, (920,920))
        img = '<img alt="第 '+number+' 页初稿" src="'+src+'">'
        if self.archive is not None:
            img = '<a href="'+src+'">'+img+'</a>'
        alerts = ''.join('<p class="warn">'+_h(v)+'</p>' for v in info.get('warnings', []))
        return '<figure>'+img+pins+'</figure>'+alerts+links

    def page(self, i, q, logo_ok):
        number = f'{i+1:02}'
        pins, feedback = self.annotations(q, number)
        start = len(self.missing)
        files = self.materials(q, number)
        literal = brief.literal(self.p,q)
        if _PRIVATE.search(literal):
            self.missing_item('第 '+number+' 页 · 上图文字须先脱敏')
        has_sources = len(self.missing) == start
        if has_sources and logo_ok:
            draft = self.draft(i, number, pins)
        else:
            draft = self.missing_item('第 '+number+' 页 · 初稿待补，请先处理下列缺项')
        printed = _print_mode(self.p, q)
        reshaped = (not printed and q.get('mode') == 'photo' and
                    self.assets.get(q.get('photo'),{}).get('aiPortrait'))
        if q.get('core')=='C' and not printed:
            instruction = '无字实拍，无需补充文字。保留拍摄现场与主体，复核原照取景、统一调色和角落标识。'
        elif not printed and q.get('variant') in _FORM:
            instruction = _FORM[q['variant']]+'按当前确认内容校对，检查顺序、字形、留白与对齐。'
            if q['variant']=='map':
                instruction += '未提供路线和详细地址，不推断实际地理位置。'
        elif printed:
            instruction = ('以初稿为本次完整设计，素材保留原始整稿。逐字校对本页锁定内容并检查指定角落只留一枚官方标识。'
                           '如有错字、残影或误绘，请修正后再确认。')
        elif reshaped:
            instruction = ('保真重塑照片由工作台精排。请对照获准原照，核实主体、姿态、材质、用色与细节。'
                           '按当前页构图与光影精修，不重绘主体。')
        else:
            instruction = '。'.join(x for x in (q.get('instruction'),q.get('pose')) if x)
        if not printed and q.get('core')!='C' and q['layout'][q.get('ratio') or self.p['ratio']].get('style') == 'magazine':
            instruction += ' 依据纪实杂志初稿保留自然受光、材质、左上细引导线和底部信息层级。'
        approved = q.get('final') and len(self.missing) == start and logo_ok and (
            not printed or (q.get('directText') and q['directText'] == literal))
        state = '已定稿' if approved else '待审改'
        mode = {'direct':'整张直出','repair':'整张直出 · 官方修标'}.get(
            printed, '重塑照片 · 工作台精排' if reshaped else '工作台精排')
        heading = '逐字锁定内容' if self.p.get('confirmed') else '上图文字 · 待核对'
        if q.get('core')=='C' and not printed:
            heading,mode,literal='文字安排','实拍快发','无字实拍，无需补充文字'
        return (f'<section class="page" id="p{number}"><h2><span>{number}</span>{_h(q["name"])}</h2>'
                f'<div class="grid"><div><div class="stamp">当前初稿 · {mode} · {state}</div>{draft}'
                f'<h3>本页素材</h3>{files}<h3>构图与光影</h3>{_direction(self.p,q)}</div>'
                f'<div><h3>{heading}</h3><div class="copy">{_h(literal) or "待补充"}</div>'
                f'<h3>执行要求 · 不上图</h3><p>{_h(instruction) or "按当前构图精修，遵循整套标识要求。"}</p>'
                f'<h3>修改意见 · 不上图</h3>{feedback}</div></div><nav><a href="#top">返回页序</a></nav></section>')

    def document(self):
        p = self.p
        ratio = p['ratio']
        width, height = s.SIZES[ratio]
        ratios=list(dict.fromkeys(q.get('ratio') or ratio for q in p.get('pages',[])))
        size = (f'工作台精排 {width} × {height} px，整稿以逐页输出尺寸为准'
                if any(_print_mode(p,q) for q in p.get('pages', [])) else f'{width} × {height} px')
        if len(ratios)>1 or ratios and ratios[0]!=ratio:
            ratio='、'.join(ratios)
            size='混合画幅，像素见逐页初稿'
        brand = self.brand
        goal = p.get('goal') or p.get('name') or '待补充'
        pending = [] if all(q.get('core')=='C' for q in p['pages']) else [k for k,v in brief.gaps(p).items() if not v]
        if not p.get('confirmed'):
            pending.append('上图文字与页序')
        if not p.get('pages'):
            self.missing_item('尚未添加页面')
        logo = (self.file(brand['logo'], '品牌/官方标识', '官方透明 Logo')
                if brand.get('logo') else '本项目未设置品牌标识')
        logo_ok = 'class="warn"' not in logo
        refs = self.references()
        pages = ''.join(self.page(i,q,logo_ok) for i,q in enumerate(p['pages']))
        links = ''.join(f'<a href="#p{i:02}">{i:02} {_h(q["name"])}</a>' for i,q in enumerate(p['pages'],1))
        missing = ''
        if self.missing:
            missing = '<section><h2>缺失引用与待处理事项</h2>'+''.join('<p class="warn">'+_h(x)+'</p>' for x in self.missing)+'</section>'
        note = '待业务确认 · '+'、'.join(pending) if pending else '未发现待确认字段'
        spec = '按本页定位使用当前品牌标识。保留原色和比例，未提供时不代画。'
        from engine import FONT_FAMILY
        return f"""<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none';img-src 'self' data:;style-src 'unsafe-inline';base-uri 'none'">
<title>设计执行需求单</title><style>{_CSS}</style></head><body data-missing="{len(self.missing)}">
<main id="top"><header><p>内部精修用 · 基于 v{_h(p.get('rev',0))} 的当前画布</p>
<h1>设计执行需求单</h1><strong>{_h(brand.get('name') or '品牌待填写')}</strong>
<p>{_h(ratio)}　{size}　共 {len(p['pages'])} 页</p></header>
<section><h2>任务目标</h2><p>{_h(goal)}</p>
<p>行业　{_h(brand.get('industry') or '未填写')}　　调性　{_h(brand.get('tone') or '未填写')}　　主色　{_h(brand.get('color') or '未填写')}</p>
<p class="{'warn' if pending else 'muted'}">{_h(note)}</p><h3>标识要求</h3>{logo}<p>{spec}</p>
<p class="muted">红点以画面左上角为起点，横向向右、纵向向下。编号按页和画幅独立排列。初稿原文件不含批注。</p>
<p class="muted">解压后按页码打开工程源文件。PSD 的文字为独立像素层，改字请打开配套 SVG。
渲染字体为 {_h(FONT_FAMILY)}，字体文件另行安装。请检查替换字形。
SVG 中图片已内嵌，文字按实际换行分层。请在导出前复核文字、行距和字重。</p>
<nav><a href="#refs">整套参考</a>{links}</nav></section>{missing}{refs}{pages}</main></body></html>"""


def preview(p):
    return _Packet(p).document()


def bundle(p):
    target = BytesIO()
    with ZipFile(target, 'w') as archive:
        packet = _Packet(p, archive)
        archive.writestr('设计执行需求单.html', packet.document().encode('utf-8'))
        notes = f"精修意见 · {p['ratio']} · 基于 v{p.get('rev',0)}\n左上角为原点，横向向右，纵向向下。\n\n"
        archive.writestr('批注/逐页精修意见.txt', (notes+'\n\n'.join(packet.notes)).encode('utf-8-sig'))
        if packet.missing:
            entries=sorted(packet.missing,key=lambda t:not t.startswith('第 '))
            raise ValueError('工程材料未齐，请刷新执行单查看缺失清单 · '+' / '.join(entries))
        count=len(p.get('pages',[]))
        if count<1 or count>18 or any(len([n for n in archive.namelist() if n.endswith('.'+ext)])!=count for ext in ('psd','svg')):
            raise ValueError('工程源文件须与 1–18 页高清画面逐一配对。')
    return target.getvalue()
