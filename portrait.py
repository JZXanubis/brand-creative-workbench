"""Prepare user-supplied transparent foregrounds without model calls."""
from io import BytesIO

from PIL import Image, ImageOps


def separate(data: bytes, matte: Image.Image | None = None) -> Image.Image:
    """Preserve embedded alpha, or apply a full-size grayscale mask to an oriented photo."""
    with Image.open(BytesIO(data), formats=["JPEG", "PNG", "WEBP"]) as source:
        if source.width * source.height > 48_000_000:
            raise ValueError("请先缩小原图。")
        layer = ImageOps.exif_transpose(source).convert("RGBA")
    if matte is not None:
        if layer.size != matte.size:
            raise ValueError("蒙版尺寸须与旋转校正后的原图一致。")
        layer.putalpha(matte.convert("L"))
    low, high = layer.getchannel("A").getextrema()
    if low == 255 or high == 0:
        raise ValueError("请导入带透明背景的主体图，或另行提供灰度蒙版。")
    layer.info.clear()
    return layer


def daylight(image: Image.Image) -> Image.Image:
    """Apply a subtle warm tone while preserving alpha."""
    r, g, b, alpha = image.convert("RGBA").split()
    return Image.merge("RGBA", (r.point(lambda x: x * 1.035), g,
                                b.point(lambda x: x * 0.975), alpha))
