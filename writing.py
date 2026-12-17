"""本地生成可编辑的文案，复制与下载共用同一份净稿。"""
import re

import brief

KEYS = ("title", "body", "tags", "comment")
PENDING = r"(?:待(?:业务)?确认|待补充?|待定|待填写|未确认|请填写|待核实|暂未确认)"
MARKER = re.compile(rf"[\[【][^]】\n]{{0,40}}{PENDING}[^]】\n]{{0,40}}[\]】]|{PENDING}")
LEADING = re.compile(r"^[·•●\s\-—]+")
GAP = re.compile(r"(?:时间|日期|地点|地址|电话|价格|费用|方式|入口)\s*[:：]?\s*$")
ONLY_LABEL = re.compile(r"[^\s：:，。；]{1,20}\s*[:：]\s*$")


def _remove_unconfirmed(line):
    """保留已确认地点及与占位符分隔的独立事实，去掉空括号、孤立标签和空项目符号。"""
    line = line.strip()
    if not line or ONLY_LABEL.fullmatch(LEADING.sub("",line)):
        return ""
    if not MARKER.search(line):
        return line
    line = re.sub(r"[（(][^()（）]*[）)]", lambda m: "" if MARKER.search(m[0]) else m[0], line)
    if not MARKER.search(line):
        return line.rstrip("，,、/ ｜:：")
    parts = re.split(r"([，,；;。｜|])", line)
    result = ""
    for i in range(0,len(parts),2):
        segment = parts[i].strip()
        if MARKER.search(segment):
            start = MARKER.search(segment).start()
            head = segment[:start].strip()
            if not head or GAP.search(head) or head.endswith(("：",":")):
                continue
            segment = MARKER.sub("",segment).rstrip(" ：:、/·")
        if not segment or ONLY_LABEL.fullmatch(LEADING.sub("",segment)):
            continue
        if result:
            result += parts[i-1]
        result += segment
    return result.strip(" ｜/·")


def _public(text):
    output = []
    for line in text.splitlines():
        if not line.strip():
            if output and output[-1]:
                output.append("")
            continue
        value = _remove_unconfirmed(line)
        if value:
            output.append(value)
    return "\n".join(output).strip()


STYLES = {
    "info": ("信息梳理", "优先展示已确认字段，再按页面顺序整理内容。"),
    "story": ("主题故事", "从主题展开，按页面顺序叙述，最后补充细节。"),
    "question": ("读者提问", "用提问引出主题，在正文中给出已确认的信息。"),
}


def angles(project):
    result = dict(angles=[], gaps=[], notice="")
    if not project.get("confirmed") or not project.get("pages"):
        return result
    theme = brief.copywriting(project, "信息梳理")["title"]
    if not theme:
        return result
    for key, (label, why) in STYLES.items():
        draft = brief.copywriting(project, label)
        titles = [draft.pop("title"), f"一文了解「{theme}」", f"「{theme}」有哪些要点？"]
        result["angles"].append(dict(id=key, label=label, titles=titles, **draft,
                                     hook="", why=why, placeholders=[]))
    result["notice"] = "根据当前项目生成，请核对后再发布。"
    return result


def select(project, preset, index=0):
    """保留各写作角度下的编辑记录。"""
    item = next((x for x in angles(project)["angles"] if x["id"] == preset),None)
    if not item or not 0 <= index < len(item["titles"]):
        raise ValueError("当前需求与所选文案不匹配，请重新选稿。")
    draft = project.setdefault("copyDrafts",{}).setdefault(preset,
        {k:item[k] for k in ("titles","body","tags","comment","hook")})
    draft["index"] = index
    draft.setdefault("useHook",False)
    comment = draft["comment"]
    if draft["useHook"] and draft["hook"]:
        comment = "\n\n".join(filter(None,[comment,draft["hook"]]))
    project.update(copyPreset=preset,copySource="preset",copyApproved=False,
                   copyHook=draft["hook"] if draft["useHook"] else "",
                   copy=dict(title=draft["titles"][index],body=draft["body"],
                             tags=draft["tags"],comment=comment))
    return project


def clean(project):
    if not project.get("confirmed"):
        raise ValueError("请先核对需求。")
    if project.get("copySource") == "preset" and project.get("copyPreset") not in STYLES:
        raise ValueError("需求已变化，请重新选择文案。")
    return {k:_public((project.get("copy") or {}).get(k,"")) for k in KEYS}


def text(project):
    return "\n\n".join(filter(None,clean(project).values()))
