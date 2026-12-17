"""从用户提供的文本提取字段、画幅和页面，并生成逐页提示词。"""

import io
import re
from collections import Counter
from math import gcd
from xml.etree import ElementTree
from zipfile import BadZipFile, ZipFile

GENERAL = ("封面主图", "系列分页", "人物或产品介绍", "自由单页")


# 兼容旧工程的预设字段。此版本不绑定任何内置品牌或活动。
CAMP = "disabled"


def is_bcw(project):
    return False


def campaign(project):
    return ""


def gaps(project):
    """只列出用户标记为待确认的项目，跳过的项目不加入发稿。"""
    return {str(label): "" for label in project.get("pending", []) if label}


def docx_text(data: bytes) -> str:
    """只读 Word 正文，不展开附件、不处理外链。保留段落、制表符和手动换行。"""
    try:
        with ZipFile(io.BytesIO(data)) as doc:
            info = doc.getinfo("word/document.xml")
            if info.file_size > 16 * 1024 * 1024:
                raise ValueError("Word 正文过大，请分段粘贴文字。")
            xml = doc.read(info)
            if b"<!DOCTYPE" in xml.replace(b"\0", b""):
                raise ValueError("不支持带外部声明的文档，请粘贴正文。")
            tree = ElementTree.fromstring(xml)
    except (BadZipFile, KeyError, ElementTree.ParseError, RuntimeError, LookupError) as exc:
        raise ValueError("无法读取 Word 正文，请另存为未加密的 DOCX 或粘贴文字。") from exc

    def paragraph(p):
        for node in p:
            tag = node.tag.split("}")[-1]
            if tag == "t":
                yield node.text or ""
            elif tag in ("br", "cr"):
                yield "\n"
            elif tag == "tab":
                yield "\t"
            elif tag != "p":
                yield from paragraph(node)

    def paragraphs(node):
        return ["".join(paragraph(p)) for p in node.iterfind(".//{*}p")]

    def blocks(node):
        for child in node:
            kind = child.tag.split("}")[-1]
            if kind == "p":
                yield "".join(paragraph(child))
                yield from paragraphs(child)
            elif kind == "tr":
                cells = ["\n".join(paragraphs(c)) for c in child.findall("{*}tc")]
                yield "\t".join(cells)
            else:
                yield from blocks(child)

    try:
        text = "\n".join(blocks(tree))
    except RecursionError as exc:
        raise ValueError("Word 嵌套结构过深，请粘贴正文。") from exc
    if not text.strip():
        raise ValueError("未读取到 Word 正文，请检查是否为图片文档，或粘贴文字。")
    return text


_NUM = r"[\d一二三四五六七八九十两]+"
_BULLET = re.compile(rf"^(?:{_NUM}[、．.](?!\d)|[-•*]\s+)\s*")
_PAIR = re.compile(r"^([^\s：:，。；]{1,20}) *(?:[:：]|\t)\s*(.*)$")
_COUNT = re.compile(rf"({_NUM})\s*[张页幅]")
_PICTURE = re.compile(r"^(?:底图|配图|摄影|背景|构图|图片|人物照片|指定人物|视觉|设计说明|画面|素材|风格|用图|标识|[Ll][Oo][Gg][Oo])")
_TITLE = re.compile(r"(?:主题|名称|标题|主旨)$")
_DIRECT = re.compile(r"(?:日期|时间|地点|场馆|场地|姓名)$")
_PENDING = re.compile(r"(?:待定|待补充?|待(?:业务)?确认|未确认|未定|未知|暂无|[—\-?？]+)")


def _number(s):
    if s.isdecimal():
        return int(s) if len(s) <= 6 else 0
    digits = "零一二三四五六七八九"
    left, split, right = s.replace("两", "二").partition("十")
    if split:
        return digits.find(left or "一") * 10 + digits.find(right or "零")
    return digits.find(left)


def _section(line):
    """返回页面角色及标题。仅在明确分节时移除结构性前缀。"""
    heading = re.sub(r"^#{1,6}\s*", "", line).rstrip("：:").strip("【】[]")
    heading = re.sub(rf"^[（(]{_NUM}[）)]\s*", "", heading)
    heading = _BULLET.sub("", heading)
    numbered = re.fullmatch(rf"第\s*{_NUM}\s*(?:页|张)(?:\s*[:：、.．｜\- ]\s*(.+))?", heading)
    if numbered:
        title = numbered[1]
        return (_section(title) if title else None) or (GENERAL[3], title or "")
    if re.fullmatch(r"(?:公共|共用|通用|共享)(?:字段|信息|内容|文案|部分)?", heading):
        return "共用", ""
    if heading in GENERAL:
        return heading, ""
    if re.fullmatch(r"(产品|人物|单品)(介绍|简介)(页)?",heading):
        return GENERAL[2], ""
    if re.fullmatch(r"系列(页|分页)(\s*\d+)?",heading):
        return GENERAL[1], ""
    if re.fullmatch(r"(?:[\u4e00-\u9fffA-Za-z]{0,8})?(主海报|主图|封面|主视觉)(内容|页|文案)?", heading):
        return GENERAL[0], ""
    other = re.fullmatch(r"([\u4e00-\u9fffA-Za-z]{1,12})(?:海报|页)(?:内容|文案)?", heading)
    if other:
        return other[1], ""
    return None


def _count(line):
    parts = _COUNT.findall(line)
    if not parts:
        return 0
    # 已标注总数时不再叠加分项。
    if re.match(rf"(?:共|合计|总计)?\s*{_NUM}\s*[张页幅]\s*[(（，,:：]", line):
        return _number(parts[0])
    return sum(map(_number, parts))


def _split(text, warnings):
    """把上下文和各节分开，所有未识别的行仍可通过原文定位。"""
    sections, header, sizes, shapes, roles = [], [], [], [], {}
    name = ""
    for source in text.splitlines():
        line = source.strip()
        if not line:
            continue
        pair = _PAIR.fullmatch(_BULLET.sub("", line))
        key, value = pair.groups() if pair else ("", line)
        if key in ("版块", "板块", "项目", "项目名称"):
            name = value
        elif re.fullmatch(r"(?:海报|图片|设计|需求)?(?:需求量|张数|页数|数量|总数)", key) or (
            not sections and re.match(rf"^(?:共|合计|总计)?\s*{_NUM}\s*[张页幅]", line)
        ):
            demand = line if _COUNT.search(key) else value
            size = _count(demand) or (_number(demand) if re.fullmatch(_NUM, demand) else 0)
            if size:
                sizes.append(size)
            else:
                warnings.append(f"请核对需求量：{line}")
            for quantity, label in re.findall(rf"({_NUM})\s*[张页幅]\s*([^+＋，,、()（）\d]+)", demand):
                if section := _section(label.strip()):
                    role = section[0]
                    roles[role] = roles.get(role, 0) + _number(quantity)
        elif key.endswith(("比例", "画幅", "尺寸")) or re.fullmatch(r"\d{1,6}\s*[:：/×xX]\s*\d{1,6}", line):
            spec = value if not key.isdecimal() else line
            shape = re.search(r"(?<!\d)(\d{1,6})\s*[:：/×xX]\s*(\d{1,6})(?!\d)", spec)
            w, h = map(int, shape.groups()) if shape else (0, 0)
            scale = gcd(w, h) or 1
            if (w // scale, h // scale) in ((4, 3), (3, 4), (1, 1), (2, 3), (9, 16)):
                shapes.append(f"{w // scale}:{h // scale}")
                if (w >= h and "竖" in spec) or (h >= w and "横" in spec) or (w != h and "方" in spec):
                    warnings.append(f"画幅与方向有冲突，请核对：{line}")
            elif not shape and re.search(r"方图|方形|方版", spec):
                shapes.append("1:1")
            elif not shape and re.search(r"[横竖][版板]", spec):
                shapes.append("4:3" if "横" in spec else "3:4")
            else:
                warnings.append(f"请手动选择可用画幅：{line}")
        elif re.fullmatch(r"(具体需求|设计需求|海报需求|需求详情)[:：]?", _BULLET.sub("", line)):
            continue
        elif re.search("logo|标识", line, re.I) and re.search("所有|全部|统一|每张|右上角", line):
            if "右上角" not in line:
                warnings.append("请核对原文的标识位置，当前默认在右上角。")
        elif heading := _section(line):
            sections.append((*heading, [source]))
        elif sections:
            sections[-1][-1].append(source)
        else:
            header.append(source)

    if len(set(sizes)) > 1:
        warnings.append("原文的需求量有冲突，请核对。")
    if len(set(shapes)) > 1:
        warnings.append("原文的画幅有冲突，请核对。")
    if not shapes and text.strip():
        warnings.append("缺少有效画幅，当前按横版预览，请确认。")
    if not sections and header:
        sections.append((GENERAL[3], "", ["", *header]))
        warnings.append("未识别到分节，已按单页整理，可手动拆分。")
    elif header:
        # 分节前的“主题”代表整个需求的背景，不自动印在所有页面上。
        for line in header:
            pair = _PAIR.fullmatch(line.strip())
            if pair and pair[1] == "主题":
                name = name or pair[2]
            else:
                warnings.append(f"分节前有未分配内容，请核对：{line}")
    return name, sizes[0] if sizes else 0, shapes[0] if shapes else "4:3", sections, roles


def parse(text: str, brand=None) -> dict:
    warnings, fields, pages, shared = [], [], [], []
    name, expected, ratio, sections, role_totals = _split(text, warnings)
    role_counts = Counter()

    def field(label, value, source):
        for i, f in enumerate(fields):
            if f["label"] == label:
                if f["value"] == value:
                    f["source"] += "\n" + source
                    return i
                warnings.append(f"同名字段「{label}」值不一致，请逐页核对。")
        if not value or _PENDING.fullmatch(value):
            warnings.append(f"「{label}」需要确认，请补充或标记为跳过。")
        fields.append(dict(label=label, value=value,
                           show=not (_TITLE.search(label) or _DIRECT.search(label)),
                           source=source))
        return len(fields) - 1

    for role, title, lines in sections:
        indices, instructions, parts = [], [], []
        listing = False
        body, sources = [], [lines[0]]
        for source in lines[1:]:
            line = source.strip()
            entry = re.match(rf"^[（(]{_NUM}[）)]\s*(.+)$", line)
            plain = _BULLET.sub("", line)
            pair = _PAIR.fullmatch(plain)
            key, value = pair.groups() if pair else ("", plain)
            if re.fullmatch(r"(主题|标题|内容)(分别)?(如下|为)?", key) and not value:
                listing = True
            elif entry and (listing or role == GENERAL[1]):
                if title or body:
                    parts.append((title, body, sources))
                title, body, sources = entry[1], [], [source]
            elif _PICTURE.search(plain) or re.search(r"底图一样|同一底图|风格一致|共用背景|更换.*人物", plain):
                instructions.append(plain)
            elif key in ("标题", "主题", "主标题", "名称", "姓名", "品名") and role != "共用":
                if title:
                    if role != GENERAL[1]:
                        warnings.append(f"「{role}」有多个标题，请核对分张。")
                    parts.append((title, body, sources))
                    body, sources = [], []
                title = value
                sources.append(source)
            elif key in ("说明", "正文", "文案", "介绍", "内容", "副标题", "简介", "描述"):
                body.append(value)
                sources.append(source)
            elif key and not key.isdecimal():
                index = field(key, value, source)
                if index not in indices:
                    indices.append(index)
            else:
                body.append(plain)
                sources.append(source)
        if role == "共用":
            shared.extend(indices)
            if body or title or instructions:
                warnings.append("共用区域有未分配的段落，请在原文中核对。")
            continue
        parts.append((title, body, sources))
        for title, body, sources in parts:
            role_counts[role] += 1
            number = role_counts[role]
            group = role if number == 1 or role == GENERAL[1] else f"{role} {number}"
            page_name = f"{role} {number}" if role == GENERAL[1] else group
            if not (title or body or indices or shared):
                warnings.append(f"{page_name} 未提取到上图文字。")
            pages.append(dict(role=role, name=page_name, group=group, title=title,
                              body="\n".join(body), instruction="\n".join(instructions),
                              source="\n".join(s for s in sources if s), fields=indices.copy()))

    for page in pages:
        page["fields"] = list(dict.fromkeys(shared + page["fields"]))
    if expected and expected != len(pages):
        warnings.append(f"数量不符，需求 {expected} 页，解析出 {len(pages)} 页，请增删或重新分节。")
    for role, count in role_totals.items():
        if role_counts[role] != count:
            warnings.append(f"「{role}」数量不符，需求 {count} 页，解析出 {role_counts[role]} 页。")
    if not pages:
        warnings.append("尚无可用页面，请补充需求或手动分张。")
    name = name or next((f["value"] for f in fields if _TITLE.search(f["label"])), "")
    name = name or next((p["title"] for p in pages if p["title"]), "")
    project = dict(raw=text, name=name, ratio=ratio, expected=expected, fields=fields,
                   pages=pages, warnings=list(dict.fromkeys(warnings)), campaign="")
    if brand is not None:
        project["brand"] = brand
    return project


def _usable(field):
    value = field.get("value", "").strip()
    return (value and field.get("status") not in {"pending", "skip"}
            and not _PENDING.fullmatch(value))


def _active_fields(project):
    """只保留当前页面已分配的有效字段。"""
    indices = dict.fromkeys(i for p in project["pages"] for i in p.get("fields", []))
    fields = project.get("fields", [])
    return [fields[i] for i in indices if isinstance(i, int) and 0 <= i < len(fields)
            and _usable(fields[i])]


def _pose(page, branded=False, index=0):
    return (page.get("pose") or _subject(page.get("instruction", "")) or
            page.get("title") or "保留主体轮廓与自然姿态")


def _subject(instruction):
    # 多选底图取首项。不要把版式说明、标识位置或旧字要求带到摄影请求里。
    text = re.sub(r"^(底图内容|底图|配图|摄影|主体|图片|背景)\s*[:：]\s*", "", instruction)
    choices = re.split(r"[,，]\s*或|\n|[，。；;]", text)
    return next((s.strip() for s in choices if s.strip()
                 and not re.search("文字|排版|标识|水印|边框|logo", s, re.I)), "")


OPTICS = (
    "35mm 自然光纪实感。真实自然日光或真实建筑环境光与斜影，背景有空间层次，"
    "主体受光、色温和投影一致。柔和景深、细腻胶片颗粒。若有真人，保留自然未磨皮的哑光真实肤质、"
    "微风下自然发丝、天然棉质衣料褶皱，优先保持原照服饰与产品真实材质。产品或无人场景不凭空加人。"
    "禁止油腻高光肌肉、磨皮蜡像、3D/CGI 塑胶假脸、死黑假影棚、真人硬抠贴黑板、假边光和割裂阴影。"
)


def literal(project, page):
    fields = [project["fields"][i] for i in page.get("fields", [])]
    text = [(f["label"]+"：" if f.get("show") else "")+f["value"] for f in fields if _usable(f)]
    text.extend(page[k] for k in ("title", "body") if page.get(k))
    if page.get("number") not in ("",None): text.append(str(page["number"])+str(page.get("unit","")))
    for step in page.get("steps",[]):
        text.extend(step[k] for k in ("title","body") if step.get(k))
    return "\n".join(text)


GRAPHICS = {
    "illustration":"主题插画，主体轮廓明确，采用有呼吸感的色块与少量细线。",
    "grid":"虚线宫格按已确认条目顺序等距分栏，逐格保持编号与内容对应，不能补造条目。",
    "wire":"以简洁线条表现结构、轮廓及空间关系，保留清晰的标注区域。",
    "map":"复古导览拼贴，只使用已知地点、图例与路线，禁止补造地名与地理关系。",
    "type":"以纸张纹理、留白与创意字体构成主次节奏，保持阅读连贯。",
}
CORNERS={"tl":"左上角","tr":"右上角","bl":"左下角","br":"右下角"}


def graphic(q):
    return q.get("variant") in GRAPHICS or q.get("kind")==4 or q.get("art")=="graphic"


def corner(p,q):
    return CORNERS.get(q.get("corner", q.get("logoCorner")), "右上角")


def _brand_name(brand):
    name = brand.get("name", "").strip()
    return "" if name == "未命名品牌" else name


def magazine(p, i, mode="photo", portrait=False, background=False):
    q = p["pages"][i]
    brand = p.get("brand") or {}
    ratio = q.get("ratio") or p.get("ratio","4:3")
    product = bool(re.search("产品|实物|商品",q.get("instruction","")+q.get("title","")))
    warm = bool(re.search("温润|日光|窗影|暖", p.get("direction", "")))
    scene = ("自然窗影投在墙面与地面上，明暗连续" if warm else
             "侧面自然光透过建筑形成斜影，保留材质细节")
    if background:
        pose="仅拍无人空景，保留用于合成的空间"
    elif portrait:
        pose="原片实物保真换景" if product else "以附件中的本人或实物为准，仅调整环境与光向，真人保留真实发丝轮廓光"
    else:
        pose = _pose(q)
    position = ("主体在上半部，下方留白" if ratio in ("3:4", "2:3", "9:16") else
                "主体靠右，左侧中部与底部留白")
    if ratio=="1:1": position+="，四边预留方形安全区"
    palette = q.get("palette") or brand.get("palette") or [brand.get("color","")]
    details = " · ".join(filter(None,[_brand_name(brand),brand.get("industry"),brand.get("tone")," ".join(palette)]))
    result = [ratio+"　"+details, p.get("scene") or scene, pose, position]
    if graphic(q):
        subject = q.get("pose") or _subject(q.get("instruction","")) or q.get("title","")
        result=[ratio+"　"+details,GRAPHICS.get(q.get("variant"),GRAPHICS["illustration"]),subject]
        if q.get("steps"): result.append(f"按已确认的 {len(q['steps'])} 项安排版面，顺序不变。")
    if p.get("refs"):
        result.append("已选参考用途　"+"、".join(str(v) for v in p["refs"].values() if v not in ("exclude","excluded","排除")))
    for a in p.get("inspiration", []):
        if a.get("uses") and a.get("brandId",brand.get("id"))==brand.get("id") and a.get("projectId",p.get("id"))==p.get("id"):
            result.append("灵感用途　"+"、".join(a["uses"])+"　"+" ".join(a.get("colors",[])[:5]))
    return "\n".join(filter(None,result))


def magazine_rules(p, i, mode="photo", portrait=False, background=False):
    q=p["pages"][i]
    pos=corner(p,q)
    flat=graphic(q)
    lines=["商业平面构成。以品牌色、主题形象和层级组织留白、线宽、网格、比例与阅读顺序。"
           "不可虚构地点、路线、文案或人物。"+GRAPHICS.get(q.get("variant"),GRAPHICS["illustration"]) if flat else OPTICS]
    ratio=q.get('ratio') or p.get('ratio','4:3')
    lines.append("最终画幅 "+ratio+"，四边留足安全区。长竖版注意上下延展，不裁切主体、字标和关键内容。")
    if background and not flat:
        lines.append("只生成无人空景，严禁出现任何人物、人影、产品或近景遮挡。")
    if portrait and not flat:
        lines.append("获准原照是唯一身份或实物依据。仅换景与重塑光影。保持本人五官、神态、姿态、服饰不变，不重绘、不换脸。"
                     "产品保留原物形状、颜色、材质、标识和细节。环境参考只借用场景、光向与质感，不能移植参考人物。")
    if mode == "direct":
        lines.append(f"仅在提供授权标识时使用，在{pos}保留一枚，清除原背景旧标。")
        if not flat: lines.append("左上采用细引导线，主标题错落排布，底部以水平极细分割线组织信息。不遮挡人脸、手腕和主体。")
        lines.append("以下为本页唯一上图原文，逐字保留标点及数字，每项一次，不加序号或其他文字。")
        lines.append(literal(p,q))
    elif flat:
        lines.append(f"仅绘制无字插图或视觉底稿，预留文字区与{pos}标识位置。禁止文字、数字、Logo、水印。")
    else:
        lines.append("只生成一张高质感无字照片。去原背景旧标，无文字、无数字、无 Logo、无水印、无边框、无排版装饰，"
                     f"保留主标题、引导线、{pos}标识与底部信息栏留白，禁止拼图。")
    return "\n".join(lines)


def page_prompts(p):
    names=p.get("reference_names",{})
    items=[f"制作清单  /  共 {len(p['pages'])} 页"]
    seen=set()
    for i,q in enumerate(p['pages']):
        ratio=q.get('ratio') or p.get('ratio', '4:3')
        items.append(f"\n{i+1:02}　{q['role']}　{ratio}")
        if q.get("core")=="C":
            items.append("使用获准实拍原片，本地调色与加标，不生成。")
            continue
        refs=q.get('refs') or p.get('refs',{})
        local=dict(p,refs=refs)
        direct=q.get('core')=='A' and q.get('designMode','direct')=='direct'
        mode='direct' if direct else 'photo'
        portrait = bool(q.get("person") or q.get("kind") == 3)
        split = q.get("mode") == "layers" and not direct
        group = q.get("group") or f"第 {i+1} 页"
        if split and group not in seen:
            items.append("公共背景，仅一张 · "+magazine(local,i,'photo',False,True)+"\n"+magazine_rules(local,i,'photo',False,True))
            seen.add(group)
        if split and portrait:
            items.append("只使用获准原照，不生成独立人物。如需保真换景，请在本页面板指定原照。")
            continue
        items.append("AI 参考样图整图直出" if direct else "独立动作主体" if split else "整张照片直接用")
        if direct: items.append("请手动附上所选参考海报、官方透明标识及适用的本人或实物原照。")
        if portrait: items.append("请使用获准原照作为唯一依据，缺失时停止生成。")
        for k,v in refs.items():
            if v and v not in ('排除','exclude','excluded'):
                items.append(f"{names.get(k,k)}（{v}）")
        for a in p.get('inspiration',[]):
            if a.get('uses') and a.get('brandId')==(p.get('brand') or {}).get('id') and a.get('projectId')==p.get('id'):
                items.append(a['name']+'（'+'、'.join(a['uses'])+'）')
        items.append(magazine(local,i,mode,portrait)+"\n"+magazine_rules(local,i,mode,portrait))
    return "\n".join(items)


def prompts(project: dict) -> str:
    """整图按页生成，分层系列只请求一次公共环境。"""
    if not project.get("confirmed", True):
        return "请先核对并确认需求。"
    pages = project.get("pages") or []
    if not pages:
        return "请先添加页面。"
    return page_prompts(project)


def copywriting(project: dict, angle: str) -> dict:
    """根据已确认的字段和页面组织发稿文案。"""
    empty = dict(title="", body="", tags="", comment="")
    if not project.get("confirmed", True) or not project.get("pages"):
        return empty
    fields = _active_fields(project)
    pages = project["pages"]
    brand = project.get("brand") or {}
    theme = next((f["value"] for f in fields if _TITLE.search(f["label"])), "")
    theme = theme or next((p["title"] for p in pages if p.get("title")), "")
    lines = [s for p in pages for s in (p.get("title"),p.get("body")) if s and s != theme]
    info = [f["label"]+"："+f["value"] if f["label"] else f["value"] for f in fields if f["value"] != theme]
    if not (theme or info or lines):
        return empty
    title = theme or _brand_name(brand)
    if angle == "读者提问" and theme:
        title = f"关于「{theme}」，你想先了解什么？"
        lines.insert(0,theme)
    body = "\n\n".join((lines+info) if angle == "主题故事" else (info+lines))
    words = [re.sub(r"[\s#]+","",s) for s in (_brand_name(brand),brand.get("industry",""),theme) if s]
    tags = " ".join("#"+word for word in dict.fromkeys(words) if word and len(word)<=24)
    return dict(title=title,body=body,tags=tags,comment=f"「{theme}」中，哪一点让你印象最深？" if theme else "")
