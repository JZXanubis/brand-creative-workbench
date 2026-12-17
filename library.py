"""按需读取用户配置的本机参考库。只使用公开标题、标签、统计数及本机图片。"""
from collections import Counter
from datetime import date
from functools import lru_cache
from hashlib import sha256
import json
import os
from pathlib import Path, PureWindowsPath
import re
from statistics import median, quantiles

from PIL import Image


def _folder():
    location = os.environ.get("BCW_LIBRARY", "").strip()
    if not location:
        return None
    path = Path(location)
    if path.drive.startswith("\\\\") or (path.root and not path.drive):
        return None
    try:
        path = path.resolve(strict=True)
        if path.is_dir() and not path.drive.startswith("\\\\"):
            return path
    except (OSError, ValueError, RuntimeError):
        pass
    return None


ROOT = _folder()
JSON_FILE = ROOT / "notes.json" if ROOT else None
TOPIC = {
    "品牌视觉": "视觉|美学|设计|插画",
    "产品介绍": "新品|产品|发布|上市",
    "课程教学": "课程|培训|课堂|教学|教程",
    "人物故事": "人物|对话|专访|访谈",
    "社群活动": "社群|社区|活动|招募|公开日|聚会",
    "空间与场景": "场馆|场地|装修|开业|空间",
}


def _topic(note):
    for text in (note["title"], " ".join(note["tags"])):
        for label, terms in TOPIC.items():
            if re.search(terms, text, re.I):
                return label
    return "其他"


def _asset_id(*parts):
    return sha256(json.dumps(parts, ensure_ascii=False).encode()).hexdigest()[:16]


def source_stamp():
    if not JSON_FILE:
        return None
    try:
        if JSON_FILE.resolve(strict=True) != JSON_FILE or not JSON_FILE.is_file():
            return None
        stat = JSON_FILE.stat()
        if stat.st_size <= 16 * 1024 * 1024:
            return [_asset_id(str(ROOT)), stat.st_mtime_ns, stat.st_size]
    except (OSError, RuntimeError, ValueError):
        pass
    return None


def allowed(file):
    if ROOT is None or file.suffix.lower() not in (".jpg", ".jpeg", ".png", ".webp"):
        return False
    try:
        return (file.is_relative_to(ROOT / "images") and file.resolve(strict=True) == file
                and file.is_file())
    except (OSError, RuntimeError, ValueError):
        return False


def _image(relative):
    """仅允许 images/ 下的相对路径。拒绝设备名、替代数据流、回退及外部链接。"""
    if not ROOT or not isinstance(relative, str):
        return None
    path = PureWindowsPath(relative)
    if path.anchor or path.parts[:1] != ("images",):
        return None
    for part in path.parts:
        if (part.rstrip(". ") != part or re.search(r'[:*?"<>|\x00-\x1f]', part)
                or re.match(r"(?i)^(?:CON|PRN|AUX|NUL|COM[1-9¹²³]|LPT[1-9¹²³])(?:\.|$)", part)
                or getattr(os.path, "isreserved", lambda _: False)(part)):
            return None
    file = ROOT.joinpath(*path.parts)
    if not allowed(file):
        return None
    try:
        with Image.open(file, formats=["JPEG", "PNG", "WEBP"]) as image:
            if image.width * image.height <= 48000000:
                return file, image.width * 3 == image.height * 4
    except (OSError, SyntaxError, ValueError, Image.DecompressionBombError):
        pass
    return None


def _number(x):
    return x if type(x) is int and x >= 0 else 0


def read_notes():
    """只取允许的字段，不处理账号、评论、在线图片地址及用户信息。"""
    if not source_stamp():
        return {"notes": []}
    try:
        raw = json.loads(JSON_FILE.read_text(encoding="utf-8-sig"))
        rows = raw.get("notes") if isinstance(raw, dict) else None
        if not isinstance(rows, list):
            raise ValueError
        notes = []
        for seq, row in enumerate(rows, 1):
            if not isinstance(row, dict):
                raise ValueError
            title, paths = row.get("title"), row.get("local_images")
            tags, stats = row.get("tags", []), row.get("metrics", {})
            if (not isinstance(title, str) or not isinstance(paths, list) or not isinstance(tags, list)
                    or not isinstance(stats, dict) or not all(isinstance(v, str) for v in paths + tags)):
                raise ValueError
            stamp = row.get("publish_time")
            stamp = date.fromisoformat(stamp).isoformat() if stamp else ""
            metrics = {k: _number(stats.get(k)) for k in ("liked", "collected", "comment_count", "shared")}
            notes.append(dict(account="本机参考", note_id=_asset_id(seq, title, paths), seq=seq,
                              title=title, tags=tags, publish_time=stamp, metrics=metrics,
                              type="video" if row.get("type") == "video" else "image",
                              local_images=paths, image_urls=[]))
        return {"notes": notes}
    except (OSError, TypeError, ValueError, RecursionError):
        raise ValueError("请核对本机参考库的 notes.json 格式") from None


def _build(data):
    notes, files, counts = [], {}, Counter()
    for n in data["notes"]:
        key = "n" + _asset_id(n["account"], n["note_id"])
        m = n["metrics"]
        row = dict(key=key, account=n["account"], kind="视频" if n["type"] == "video" else "图文",
                   seq=n["seq"], topic=_topic(n), title=n["title"], date=n["publish_time"],
                   likes=m["liked"], saves=m["collected"], comments=m["comment_count"],
                   shares=m["shared"], total=sum(m.values()), images=[], missing=0,
                   remote=0, unmapped=0, sample=0, first=0, replies=0, questions={})
        for value in n["local_images"]:
            match = _image(value)
            if not match:
                row["missing"] += 1
                continue
            file, horizontal = match
            asset = "x" + _asset_id(key, value)
            files[asset] = file
            row["images"].append(asset)
            counts["横版 4:3"] += horizontal
        counts[row["kind"]] += 1
        counts["本地映射"] += len(n["local_images"])
        notes.append(row)
    stats = {"笔记": len(notes), "图文": counts["图文"], "视频": counts["视频"],
             "本地映射": counts["本地映射"], "本地可用": len(files), "横版 4:3": counts["横版 4:3"],
             "缺图或不可读": sum(n["missing"] for n in notes), "页面评论": sum(n["comments"] for n in notes)}
    return {"enabled": True, "notes": notes, "stats": stats}, files


@lru_cache(maxsize=1)
def _snapshot(stamp=None):
    hint = "未配置参考库，可直接导入自己的素材"
    if stamp:
        try:
            return _build(read_notes())
        except ValueError as error:
            hint = str(error)
    elif ROOT:
        hint = "请检查参考库目录下的 notes.json"
    return {"enabled": False, "notes": [], "stats": {"素材库": hint}}, {}


def catalog():
    return _snapshot(tuple(source_stamp() or ()))[0]


def paths():
    return _snapshot(tuple(source_stamp() or ()))[1]


def analysis(keys):
    """按当前筛选集合汇总本机文件中的计数。"""
    keep = set(keys)
    notes = [n for n in catalog()["notes"] if n["key"] in keep]
    if not notes:
        return {"笔记": 0, "提示": "暂无匹配笔记，请调整筛选条件"}
    result = {"笔记": len(notes)}
    warnings = []
    for field, label in (("account", "账号"), ("topic", "主题"), ("kind", "类型")):
        groups = Counter(n[field] for n in notes)
        result[label] = "、".join(f"{k} {v} 篇" for k, v in groups.items())
        if len(groups) > 1:
            warnings.append(label)
    times = [n["date"] for n in notes if n["date"]]
    if times:
        first, last = min(times), max(times)
        result["发布时间"] = first if first == last else f"{first} 至 {last}"
        if (date.fromisoformat(last) - date.fromisoformat(first)).days > 93:
            warnings.append("时期")
    hints = []
    if warnings:
        hints.append(f"跨{'、'.join(warnings)}，建议缩小范围再比较")
    if len(notes) < 5:
        hints.append("少于 5 篇，样本较少，仅作线索")
    vals = [n["total"] for n in notes]
    q1, _, q3 = quantiles(vals, method="inclusive") if len(vals) > 1 else vals * 3
    result.update({
        "样本提示": "。".join(hints) or "互动仅供参考，不能代替视觉判断或推算转化",
        "总互动": sum(vals), "每篇互动中位数": median(vals),
        "每篇互动范围": f"{min(vals)} 至 {max(vals)}，中间 50% 在 {q1:g} 至 {q3:g}",
        "赞 / 藏 / 页面评 / 转": " / ".join(str(sum(n[k] for n in notes)) for k in ("likes", "saves", "comments", "shares")),
        "统计口径": "总互动按本机参考库的赞、藏、评论数和转发相加。缺失计数按零处理。",
    })
    return result
