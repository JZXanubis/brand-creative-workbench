"""待确认的逐页计划。原话、结构建议、人工决定与实际排版字段分别保留。"""
from copy import deepcopy
from math import gcd, isfinite
import re

import brief
import catalog
import studio as s

_RATIOS=('4:3','3:4','1:1','2:3','9:16')
_STYLES=('dark','sun','minimal','gallery','magazine','lesson','collage','story','countdown')
_CORNERS={'右上':'tr','左上':'tl','右下':'br','左下':'bl'}
_VARIANTS={'grid':'宫格|亮点|虚线|网格','wire':'几何|线框|场地线','map':'地图|导览|路线|图例',
           'illustration':'节日|节庆|插画|手绘|商业平面|贺卡|节气'}
_KINDS={6:'[二两三23]联|拼版|拼图|分段|段落|叙事|游记|行程|[二两三23]张.*上下|collage',
        4:'|'.join(_VARIANTS.values()),7:'宣言|金句|语录|纯字|纯文字|文字海报|大字报',
        5:'干货|要点卡|教学卡|图解|分步|步骤|技巧|教程|技术动作|攻略',
        3:'人物|师资|形象照|个人介绍|名片|真人|肖像|讲师',
        8:'plog|快发|现场|实拍|纪实|记录|花絮|日常|照片合集',
        2:'课程|课表|系列分页|产品|商品|系列|单品|课时',
        1:'主海报|官宣|倒计时|发布|公告|封面|大数字|招募|预告'}
_N=r'[零一二两三四五六七八九十\d]{1,6}'
_TOTAL=re.compile(rf'(?:共计|一共|总共|共|合计|总计|总数|总张数|总页数|张数|页数|数量|需求量)[为是：:\s]*({_N})\s*(?:张|幅|页)?')
_QTY=re.compile(rf'(?<!第)(?<!\d)({_N})\s*(?:张|幅|页)(?!原片|图片槽|照片上下|图拼|素材)')
_UNIT=re.compile(rf'第\s*({_N})\s*(?:张|页|幅)|(?<![\w])P\s*(\d{{1,3}})(?![\d:：])',re.I)
_RATIO=re.compile(r'(?<!\d)(\d{1,6})\s*[:：xX×/]\s*(\d{1,6})(?!\d)')
_META='价格|费用|课时|报名费|报名入口|报名方式|开课地点|开课时间|详细地址|具体地址|时段|地址|时间|地点|场地|日期|人数|课程时长|时长|建议水平|电话'
_LABELS='项目名|项目名称|主题|口号|主标题|副标题|标题|主标|副标|姓名|文案|正文|说明|简介|设计说明|配图|构图|动作|画面|风格|底图|背景|目的|目标|单位|数字|'+_META
_FIELD=re.compile(r'('+_META+r')\s*(?:[：:]|为|是|在|用)?\s*(.*)')
_PENDING=re.compile(r'待定|待提供|待补|待上传|待.{0,2}确认|未定|未给|未知|暂无|没定|未提供|不确定|^\s*[-？?—]*\s*$')
_SKIP=re.compile(r'不(?:要|用|需|再)?(?:上图|放|上画面|写|显示|展示|印|加|上|填)|跳过|省略|去掉|不上画面')
_SLOTS={'id':'','x':50,'y':50,'zoom':100}


def _number(value):
    return max(0,brief._number(value.replace('两','二')))


def _size(text):
    seen=[]
    for m in _RATIO.finditer(text):
        w,h=map(int,m.groups())
        unit=gcd(w,h) or 1
        size=f'{w//unit}:{h//unit}'
        if size in _RATIOS and (max(w,h)<=16 or min(w,h)>=100):
            seen.append(size)
    if not seen:
        for match,shape in (('方图|方形|方版|正方','1:1'),('横版|横板|横图','4:3'),('长竖','2:3'),('(?<!长)竖版|竖板|竖图','3:4')):
            if re.search(match,text):
                seen.append(shape)
    return list(dict.fromkeys(seen))


def _quantity(text):
    match=_TOTAL.search(text)
    if match:
        return _number(match[1])
    total=re.search(rf'({_N})\s*[张页幅]\s*(?:[：:（(]|分别|包括|其中)',text)
    if total and _QTY.search(text,total.end()):
        return _number(total[1])
    counts=[]
    for match in _QTY.finditer(text):
        prefix=text[max(0,match.start()-5):match.start()]
        after=text[match.end():match.end()+12]
        if re.search(r'第\s*$',prefix) or re.match(r'(?:照片|图片|相片|图)?(?:拼成|合成|上下拼|拼在|做成一)',after):
            continue
        if re.match('原图|照片|图片|图|实拍',after) and re.search('拼版|[二两三23]联|图片槽',text) and not re.match('图文',after):
            continue
        counts.append(_number(match[1]))
    return sum(counts) if counts else 0


def _value(text,labels):
    # 只抽取有明确引导词的原文。引号内可包含中文逗号，保留原有空格与标点。
    m=re.search(r'(?<!副)(?:'+labels+r')\s*(?:[：:]|写(?:成)?|是|为|用|叫|放)\s*'
                r'(?:[“「『"]([^”」』"]*)[”」』"]|([^\n;；]+))',text)
    if not m:
        return ''
    if m[1] is not None:
        return m[1]
    return re.split(r'[，,]\s*(?:(?:'+_LABELS+r')\s*[:：为是用写放不待还都先暂]|(?:不要|不用|不显示|不放|省略|跳过)|第'+_N+r'[页张]|(?:[一二三两四五六七八九十\d]+)[张页])',m[2])[0].strip()


def _kind(text):
    for k,pattern in _KINDS.items():
        if re.search(pattern,text,re.I):
            return k
    return 0


def _interpret(row,context):
    """仅识别通用结构，缺内容的页面保留空白。"""
    role=row['role']
    evidence=row.get('source') or ''
    kind=row.get('kind') or {'人物介绍':3,'系列分页':2}.get(role) or _kind(evidence) or _kind(context) or 1
    text=evidence or context
    if role=='主海报' and re.search('系列|课程|产品',text):
        kind=2
    variant=next((name for name,pat in _VARIANTS.items() if re.search(pat,text)),'illustration') if kind==4 else ''
    number=re.search(r'(?:倒计时|大数字|还剩|还有|倒数)\s*[:：为]?\s*(\d+(?:\.\d+)?)\s*(天|日|小时|分钟|秒|周|个月|月|年|%|次)?',text)
    if number and kind==1:
        row.setdefault('number',number[1])
        row.setdefault('unit',number[2] or '')
    row.setdefault('number','')
    row.setdefault('unit','')
    row.setdefault('core','A' if kind==4 else 'C' if kind==8 else 'B')
    row.setdefault('variant','schedule' if kind==2 and '课表' in text else variant)
    row['kind']=kind
    row.setdefault('slots',[])
    row.setdefault('steps',[])
    row.setdefault('refs',{})
    row.setdefault('ratio','')
    row.setdefault('pose','')
    row.setdefault('instruction','')
    pos=re.search('右上|左上|右下|左下',text) or re.search('右上|左上|右下|左下',context)
    row.setdefault('corner',_CORNERS[pos[0]] if pos else 'tr')
    row['requiredPhoto']=kind in (3,8) or bool(re.search('原片|本人照片|产品(?:照|图)|实物|指定人物|原照|保真换景',text))
    if kind==6:
        story=not row['slots'] and re.search('分段|叙事|行程|游记|段落',text)
        if not story and not row['slots']:
            n=3 if re.search(r'[三3]\s*(?:联|张|槽)',text) else 2
            row['slots']=[dict(_SLOTS) for _ in range(n)]
        style='story' if story else 'collage'
    else:
        style={1:'countdown' if row['number'] or '倒计时' in text else 'magazine',
               2:'lesson' if '课表' in text else 'magazine',3:'magazine',4:'dark',
               5:'lesson',7:'minimal',8:'gallery'}[kind]
    row.setdefault('style',style)
    return row


def _pairs(text):
    snippets=re.split(r'[\n；;，,。]',text)
    for i,source in enumerate(snippets):
        source=source.strip()
        if not source:
            continue
        match=_FIELD.search(source)
        if not match or re.search('课程时长|时段',source[:match.start()]):
            continue
        label,value=match.groups()
        next_part=snippets[i+1].strip() if i+1<len(snippets) else ''
        follow=re.match('^(?:先|请|都|本次|这个|此项|暂时)?'+_SKIP.pattern,next_part) and not _FIELD.search(next_part)
        skip=bool(_SKIP.search(source) or follow)
        labels=list(dict.fromkeys(re.findall(_META,source)))
        if skip and len(labels)>1:
            for name in labels:
                yield dict(label=name,value='',source=source,status='skip',show=not bool(brief._DIRECT.search(name)))
            continue
        if follow:
            source+='，'+next_part
        if not skip and match.start() and not re.search('[:：]',match[0]) and not _PENDING.search(value):
            continue
        if not skip and not value and match.start():
            continue
        if skip:
            value=re.split(_SKIP,value)[0].strip(' ，,。')
        if '保留' in value or '上图' in value or re.fullmatch('待填|要不要|上不上|都|先|暂时|都先|都暂时',value):
            value=''
        if _PENDING.search(value):
            value=''
        yield dict(label=label,value=value,source=source,status='skip' if skip else 'confirmed' if value else 'pending',
                   show=not bool(brief._DIRECT.search(label)))


def _steps(text):
    entries=[]
    step=re.compile(rf'^\s*(步骤\s*{_N}|(?:NO\.?|第)\s*{_N}\s*(?:步|项|段|天|点)?|周[一二三四五六日天])\s*[：:.、\s-]*(.+)',re.I)
    for line in re.split(rf'[\n；;]|[，,](?=\s*(?:周[一二三四五六日天]|步骤\s*{_N}|第{_N}[段步项]|NO\.\d))',text):
        m=step.match(line)
        if not m or re.match('[张页幅]',m[2]):
            continue
        a,b=m.groups()
        if re.match('周',a):
            entries.append(dict(title=a,body=b))
        else:
            parts=re.split(r'[｜|]|[：:](?!\d)',b,maxsplit=1)
            entries.append(dict(title=parts[0].strip(),body=parts[1].strip() if len(parts)>1 else ''))
    return entries


def _segments(text,expected,warnings):
    markers=list(_UNIT.finditer(text))
    if markers:
        positions=[_number(m[1] or m[2]) for m in markers]
        prefix=text[:markers[0].start()]
        initial=[]
        if positions[0]==2 and re.search('封面|主海报',prefix):
            initial=[prefix]
            prefix=''
        if positions!=list(range(len(initial)+1,len(markers)+len(initial)+1)):
            warnings.append('原文的逐页序号有跳号或重复。已保留各段原句，请核对页序。')
        starts=[m.start() for m in markers]+[len(text)]
        return prefix,initial+[text[a:b].strip(' \n，,；;。') for a,b in zip(starts,starts[1:])]
    if expected>1 and expected<=18:
        matches=list(_QTY.finditer(text))
        if len(matches)>1 and _number(matches[0][1])==expected:
            matches=matches[1:]
        if len(matches)>1:
            groups=[]
            for i,m in enumerate(matches):
                stop=matches[i+1].start() if i+1<len(matches) else len(text)
                piece=text[m.start():stop].strip(' ，,、+＋;；。')
                k=_number(m[1])
                if not 1<=k<=18 or len(groups)+k>18:
                    groups=[]
                    break
                groups.extend([piece]*k)
            if len(groups)==expected:
                return text[:matches[0].start()],groups
        terms=[part.strip() for part in re.split('[，,、；;＋+\\n]',text) if _kind(part)]
        if len(terms)==expected:
            return '',terms
        return text,['']*expected
    return '',[text]


def _local(text,brand):
    parsed=brief.parse(text,brand)
    explicit=bool(re.search(r'(?m)^\s*(?:[（(][一二三四五六七八九十0-9]+[）)])?(?:.{0,7}主海报|共用字段|共用信息|系列海报|系列分页|人物介绍页|人物或产品介绍|自由单页|封面主图)(?:内容)?[：:]?\s*$',text))
    if explicit and '\n' in text and parsed.get('pages'):
        sizes=_size(text)
        parsed['ratio']=sizes[0] if len(sizes)==1 else ''
        if len(sizes)>1:
            parsed['warnings'].append('原话有多个比例，请指定全套及逐页画幅。')
        for f in parsed['fields']:
            if _SKIP.search(f['value']):
                f['status']='skip'
            elif _PENDING.search(f['value']):
                f.update(status='pending',value='')
            else:
                f['status']='confirmed'
        for row in parsed['pages']:
            _interpret(row,text)
        if parsed['ratio']:
            parsed['warnings']=[w for w in parsed['warnings'] if not w.startswith(('请手动选择可用画幅','缺少有效画幅'))]
        return parsed

    warnings=[]
    count=_quantity(text)
    common,pieces=_segments(text,count,warnings)
    if not count and len(pieces)>1:
        count=len(pieces)
    if not 0<=count<=18:
        warnings.append('一套最多 18 页，请调整张数或拆成多套。未自动截断原话。')
    shapes=_size(common) or _size(text)
    ratio=shapes[0] if len(shapes)==1 else ''
    if len(shapes)>1:
        warnings.append('存在多个比例，请选择全套画幅并确认逐页设置。')
    fields=[]
    pages=[]

    def add(item):
        for i,f in enumerate(fields):
            if (item['label'],item['value'],item['status'])==(f['label'],f['value'],f['status']):
                return i
        fields.append(item)
        return len(fields)-1

    shared=[add(f) for f in _pairs(common)]
    name=_value(text,'项目名称|项目名')
    for i,part in enumerate(pieces,1):
        local=part or common
        evidence=_UNIT.sub('',local,count=1).strip(' ：:')
        title=_value(evidence,'主标题|主标|标题|姓名|主题|口号')
        body=_value(evidence,'副标题|副标|正文|文案|简介')
        if not title and not body:
            quoted=re.search('[“「]([^”」]+)[”」]',evidence)
            if quoted and not _SKIP.search(evidence):
                title=quoted[1]
        sizes=_size(part)
        specific=sizes[0] if len(sizes)==1 and sizes[0]!=ratio else ''
        indices=list(dict.fromkeys(shared+[add(f) for f in _pairs(part)]))
        role='封面主图' if re.search('封面|主海报',evidence) else '人物或产品介绍' if _kind(evidence)==3 else '自由单页'
        row=dict(role=role,name='第 '+str(i)+' 页',group=str(i),fields=indices,source=local,
                 ratio=specific,title=title,body=body,steps=_steps(evidence),
                 instruction=_value(evidence,'设计说明|配图|画面|底图|背景|风格'),
                 pose=_value(evidence,'构图|动作'))
        _interpret(row,common)
        pages.append(row)
    return dict(raw=text,brand=brand,name=name or next((row['title'] for row in pages if row['title']),''),ratio=ratio,
                expected=count,fields=fields,pages=pages,warnings=warnings,campaign='')


def _online(text,brand,item):
    """仅接受可回指当前原话的结构建议，资产、配置和确认状态不从模型获取。"""
    if not isinstance(item,dict) or item.get('raw')!=text or item.get('confirmed'):
        raise ValueError('拆解建议与需求原话不匹配，请本地核对')
    pages=item.get('pages')
    fields=item.get('fields')
    if not isinstance(pages,list) or not isinstance(fields,list) or any(not isinstance(q,dict) for q in pages+fields):
        raise ValueError('拆解结构异常，请本地核对')
    expected=item.get('expected')
    if type(expected)!=int or len(pages)!=expected or not 1<=expected<=18:
        raise ValueError('拆解页数与结构不符，请本地核对')
    raw_count=brief.parse(text,brand).get('expected') or _quantity(text)
    if raw_count and raw_count!=expected:
        raise ValueError('拆解页数与需求不符，请本地核对')
    sizes=_size(text)
    if item.get('ratio') not in _RATIOS or (len(sizes)==1 and sizes[0]!=item['ratio']):
        raise ValueError('拆解比例与原话不符，请本地核对')
    def exact(v):
        if not isinstance(v,str) or len(v)>12000 or any(x.strip() not in text for x in v.splitlines()):
            raise ValueError('在线建议含无法核实的值，已保留原话，请本地核对')
        return v
    result=dict(raw=text,brand=brand,name=exact(item.get('name','')),ratio=item['ratio'],expected=expected,
                fields=[],pages=[],warnings=[],campaign='')
    if not sizes:
        result['warnings'].append('画幅为在线建议，请按实际用途确认。')
    if not raw_count:
        result['warnings'].append('页数为在线建议，请按实际需求确认。')
    for field in fields:
        label=field.get('label','')
        if not isinstance(label,str) or not label or len(label)>50 or type(field.get('show'))!=bool:
            raise ValueError('在线建议含无效字段')
        value=exact(field.get('value'))
        if field['show']:
            exact(label)
        status='pending' if _PENDING.search(value) else 'confirmed'
        if any(f['label']==label and f['status']=='skip' for f in _pairs(text)):
            status='skip'
        result['fields'].append(dict(label=label,value=value if status!='pending' else '',show=field['show'],source=value,status=status))
    for i,q in enumerate(pages,1):
        row={k:deepcopy(q.get(k)) for k in ('role','kind','core','variant','ratio','group','fields','slots','corner','order')}
        for key in ('title','body','instruction','number','unit'):
            row[key]=exact(q.get(key,''))
        row['steps']=[dict(title=exact(t.get('title','')),body=exact(t.get('body',''))) for t in q.get('steps',[])]
        row['source']='\n'.join(row[k] for k in ('title','body','instruction') if row[k])
        row['name']=q.get('name') or f'第 {i} 页'
        if row['name']!=f'第 {i} 页':
            exact(row['name'])
        if type(row['kind'])!=int or row['kind'] not in _KINDS:
            raise ValueError('拆解建议类型无效')
        _interpret(row,text)
        _check_row(row,i,len(fields))
        result['pages'].append(row)
    return result


def plan(d):
    if not isinstance(d,dict) or not isinstance(d.get('text'),str) or not 1<=len(d['text'].strip())<=30000:
        raise ValueError('请输入 1 到 30000 字的需求')
    text=d['text']
    brand=deepcopy(d.get('brand') or s.BCW)
    if not isinstance(brand,dict) or not brand.get('id'):
        raise ValueError('请先选择品牌')
    if 'online' in d:
        try:
            p=_online(text,brand,d['online'])
        except (TypeError,KeyError,AttributeError,IndexError):
            raise ValueError('建议结构无效，请改在本机核对') from None
    else:
        p=_local(text,brand)
    p['goal']=_value(text,'目的|目标')
    if not p['name']:
        p['name']=next((q['title'] for q in p['pages'] if q['title']),'')
    p['refs']={}
    p['missing']=[]
    if not p['expected'] or p['expected']!=len(p['pages']):
        p['missing'].append(dict(label='张数',reason='请核对总张数与当前页序。'))
    if not p['ratio']:
        p['missing'].append(dict(label='画幅',reason='请确认全套比例。'))
    if len(set(f['label'] for f in p['fields']))!=len(p['fields']):
        p['warnings'].append('同名字段有不同值，请检查各页的适用范围。')
    selected={}
    for i,row in enumerate(p['pages'],1):
        row['order']=i
        key=(row['kind'],row['ratio'] or p['ratio'])
        if key not in selected:
            selected[key]=catalog.suggest(*key) if brand['id']==s.BCW['id'] else []
        row['suggestions']=deepcopy(selected[key])
    for f in p['fields']:
        if f['status']=='pending':
            p['missing'].append(dict(label=f['label'],reason='原话中此项未定，请补填、留待确认或选择跳过。'))
    if any(r['kind'] in (1,2) for r in p['pages']) and re.search('活动|课程|开课|报名|发布会',text):
        for label,pattern in (('时间','时间|日期|时段'),('地址','地点|地址|场馆|场地')):
            if not any(re.search(pattern,f['label']) for f in p['fields']) and not re.search(pattern,text):
                p['missing'].append(dict(label=label,reason='原话未明确，是否需要上图？'))
    return p


def _check_row(q,i,length):
    if not isinstance(q,dict) or type(q.get('order'))!=int or q['order']!=i:
        raise ValueError('页序须从 1 起连续且唯一')
    if type(q.get('kind'))!=int or q['kind'] not in _KINDS or q.get('core') not in ('A','B','C'):
        raise ValueError('请确认创作类型与制作方式')
    if q.get('variant','') not in (tuple(_VARIANTS) if q['kind']==4 else ('','schedule') if q['kind']==2 else ('',)):
        raise ValueError('请确认平面子类型')
    if q.get('ratio','') not in ('',*_RATIOS) or q.get('style') not in _STYLES or q.get('corner') not in _CORNERS.values():
        raise ValueError('请确认本页比例、版式和标识角落')
    if not isinstance(q.get('group'),str) or not re.fullmatch(r'[\u4e00-\u9fffA-Za-z0-9 _\-]{1,50}',q['group']) or not q['group'].strip():
        raise ValueError('系列组号请用文字、数字、空格或短横线')
    if not isinstance(q.get('role'),str) or not re.fullmatch(r'[\u4e00-\u9fffA-Za-z0-9 _\-]{1,40}',q['role']):
        raise ValueError('请确认页面角色')
    slots=q.get('slots',[])
    if not isinstance(slots,list) or len(slots) not in ((2,3) if q['style']=='collage' else (0,)):
        raise ValueError('仅上下拼版允许 2 或 3 个图片槽')
    for a in slots:
        if not isinstance(a,dict) or a.get('id') or set(a)-set(_SLOTS):
            raise ValueError('首次建项的图片槽应为空')
        for k,lo,hi in (('x',0,100),('y',0,100),('zoom',100,400)):
            v=a.get(k,_SLOTS[k])
            if type(v) not in (float,int) or not isfinite(v) or not lo<=v<=hi:
                raise ValueError('图片槽裁切参数无效')
    steps=q.get('steps',[])
    if not isinstance(steps,list) or len(steps)>80 or any(not isinstance(t,dict) or
            any(not isinstance(t.get(k,''),str) for k in ('title','body')) for t in steps):
        raise ValueError('请检查课程行或步骤内容')
    fields=q.get('fields')
    if not isinstance(fields,list) or any(type(k)!=int or not 0<=k<length for k in fields) or len(set(fields))!=len(fields):
        raise ValueError('页面字段归属有重复或越界')


def _string(d,key,n=30000):
    t=d.get(key,'')
    if not isinstance(t,str) or len(t)>n or '\x00' in t:
        raise ValueError('请核对计划原文长度与格式')
    return t


def _references(obj,allowed):
    if not isinstance(obj,dict) or len(obj)>1000 or any(k not in allowed or use not in ('构图','光影','字体','人物','配色')
                                                    for k,use in obj.items()):
        raise ValueError('请核对所选历史参考的品牌、来源和用途')
    return dict(obj)


def build(draft):
    """仅转换明确确认的项目。SQLite 快照由工作台统一保存。"""
    if not isinstance(draft,dict) or type(draft.get('expected'))!=int or not 1<=draft['expected']<=18:
        raise ValueError('请确认 1–18 的整数页数')
    count=draft['expected']
    pages=draft.get('pages')
    if not isinstance(pages,list) or len(pages)!=count:
        raise ValueError('总张数和实际页数不符')
    if draft.get('ratio') not in _RATIOS:
        raise ValueError('请选择有效画幅')
    brand=deepcopy(draft.get('brand'))
    if not isinstance(brand,dict) or not isinstance(brand.get('id'),str) or not brand['id']:
        raise ValueError('请先选定品牌')
    raw=_string(draft,'raw')
    if not raw.strip():
        raise ValueError('请保留原始需求')
    fields=draft.get('fields')
    if not isinstance(fields,list) or len(fields)>300:
        raise ValueError('请核对共用字段')
    active=[]
    remap={}
    all_fields=[]
    for i,f in enumerate(fields):
        if not isinstance(f,dict) or f.get('status') not in ('pending','confirmed','skip') or type(f.get('show'))!=bool:
            raise ValueError('字段状态无效')
        label=_string(f,'label',120)
        value=_string(f,'value')
        item=dict(label=label,value=value,source=_string(f,'source',60000),status=f['status'],show=f['show'])
        all_fields.append(item)
        if item['status']=='confirmed':
            if not label.strip() or not value.strip() or brief._PENDING.fullmatch(value.strip()):
                raise ValueError('确认上图需完整字段名与原文')
            remap[i]=len(active)
            active.append(dict(item))
    refs=draft.get('refs') or {}
    has_refs=refs or any(isinstance(q,dict) and q.get('refs') for q in pages)
    allowed=set(catalog.library.paths()) if has_refs and brand['id']==s.BCW['id'] else set()
    refs=_references(refs,allowed)
    clean=[]
    used=set()
    for i,q in enumerate(pages,1):
        _check_row(q,i,len(fields))
        item={k:_string(q,k) for k in ('role','group','title','body','instruction','source','pose','number','unit')}
        item.update(name=_string(q,'name',500) or f'第 {i} 页',order=i,kind=q['kind'],core=q['core'],variant=q.get('variant',''),
                    ratio=q.get('ratio',''),corner=q['corner'],style=q['style'],mode='photo',
                    requiredPhoto=q['kind'] in (3,8) or q.get('requiredPhoto') is True,
                    intakeFields=q['fields'][:],fields=[remap[k] for k in q['fields'] if k in remap],
                    slots=[dict(_SLOTS,**a) for a in q.get('slots',[])],
                    steps=[dict(title=_string(v,'title'),body=_string(v,'body')) for v in q.get('steps',[])],
                    refs=_references(q.get('refs',{}),allowed))
        if item['kind']==8 and item['core']=='C': item['plog']=True
        current=[active[k] for k in item['fields']]
        if len({f['label'] for f in current})!=len(current):
            raise ValueError(f'第 {i} 页存在同名共用字段，请逐项核对适用范围')
        used.update(item['fields'])
        refs.update(item['refs'])
        clean.append(item)
    if len(used)!=len(active):
        raise ValueError('已确认字段尚未分配页面，请设置适用范围或跳过')
    p=dict(name=_string(draft,'name',500) or '未命名项目',brand=brand,raw=raw,goal=_string(draft,'goal'),
           ratio=draft['ratio'],expected=count,confirmed=True,fields=active,intakeFields=all_fields,
           refs=refs,pages=clean,warnings=[],pending=[f['label'] for f in all_fields if f['status']=='pending'])
    s.initialize(p)
    for q in p['pages']:
        for layout in q['layout'].values():
            layout['style']=q['style']
    return p
