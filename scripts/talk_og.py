"""Link-preview cards (1200x630 JPEG) for talk posts, shown when a post's
share page (/talks/<no>/) is posted on LinkedIn, Slack, KakaoTalk, X.

    python3 scripts/talk_og.py            # needs Pillow; writes public/talks/og/<id>.jpg

Each card is the talk's cover photo under a dark gradient with the event, the
paper title and the series number. A cover with a coverPosition (a person on the
left) keeps its top left, and the text goes on the right instead of over them.
A talk with textSide "left" (a person on the right) has the whole photo fitted to
the right of the card and the text on the left, as on the site's banner.
Re-run after adding a talk or changing a title or cover.
"""
import json
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter, ImageFont, ImageOps

ROOT = Path(__file__).resolve().parent.parent
FONTS = ROOT / 'cv' / 'fonts'
W, H, PAD = 1200, 630, 64


def font(name, size):
    return ImageFont.truetype(str(FONTS / name), size)


def wrap(draw, text, fnt, width):
    lines, line = [], ''
    for word in text.split():
        trial = f'{line} {word}'.strip()
        if draw.textlength(trial, font=fnt) <= width or not line:
            line = trial
        else:
            lines.append(line); line = word
    return lines + [line]


def side_card(talk, cover):
    img = cover.crop((0, 0, W, H))
    # dark panel fading in from the left, as on the site's banner
    shade = Image.new('L', (W, 1))
    for x in range(W):
        t = max(0.0, (x - W * 0.3) / (W * 0.3))
        shade.putpixel((x, 0), int(255 * min(0.92, t)))
    img = Image.composite(Image.new('RGB', (W, H), (8, 10, 18)), img, shade.resize((W, H)))

    side_text(ImageDraw.Draw(img), talk, round(W * 0.5), round(W * 0.5) - PAD)
    return img


def side_text(d, talk, x, width):
    """The event, the title and the series line, centred vertically in a column of the card."""
    eyebrow = ' · '.join(y for y in (talk['event'], talk['type'], talk.get('location', '').split(',')[0]) if y).upper()
    title_font = font('SourceSans3-Bold.ttf', 42)
    lines = wrap(d, talk['title'], title_font, width)
    y = (H - (30 + 16 + len(lines) * 50 + 18 + 58)) // 2
    d.text((x, y), eyebrow, font=font('SourceSans3-Semibold.ttf', 24), fill=(255, 255, 255, 230)); y += 30 + 16
    for line in lines:
        d.text((x, y), line, font=title_font, fill='white'); y += 50
    y += 18
    small = font('SourceSans3-Regular.ttf', 24)
    d.text((x, y), f"Presentation Notes #{talk['no']}", font=small, fill=(215, 218, 226)); y += 29
    d.text((x, y), 'Jongmin Choi  ·  cjmin.me', font=small, fill=(215, 218, 226))


def left_text_card(talk, cover):
    """Text on the left: the whole photo at the right of the card, fading on its left edge into a
    blurred copy of itself, under a dark panel that fades out toward the photo."""
    img = ImageOps.fit(cover, (W, H), Image.LANCZOS).filter(ImageFilter.GaussianBlur(28))
    photo = cover.resize((round(cover.width * H / cover.height), H), Image.LANCZOS)
    feather = Image.new('L', (photo.width, 1))
    for x in range(photo.width):
        feather.putpixel((x, 0), int(255 * min(1.0, x / (photo.width * 0.13))))
    img.paste(photo, (W - photo.width, 0), feather.resize(photo.size))

    shade = Image.new('L', (W, 1))
    for x in range(W):
        t = max(0.0, (W * 0.58 - x) / (W * 0.26))
        shade.putpixel((x, 0), int(255 * min(0.9, t)))
    img = Image.composite(Image.new('RGB', (W, H), (8, 10, 18)), img, shade.resize((W, H)))
    side_text(ImageDraw.Draw(img), talk, PAD, round(W * 0.46) - PAD)
    return img


def card(talk):
    cover = Image.open(ROOT / 'public' / talk['cover'].lstrip('/')).convert('RGB')
    if talk.get('textSide') == 'left':
        return left_text_card(talk, cover)
    scale = max(W / cover.width, H / cover.height)
    cover = cover.resize((round(cover.width * scale), round(cover.height * scale)), Image.LANCZOS)
    if talk.get('coverPosition'):
        return side_card(talk, cover)
    left, top = (cover.width - W) // 2, (cover.height - H) // 2
    img = cover.crop((left, top, left + W, top + H))

    # dark gradient rising from the bottom so the text reads on any photo
    shade = Image.new('L', (1, H))
    for y in range(H):
        t = max(0.0, (y - H * 0.04) / (H * 0.96))
        shade.putpixel((0, y), int(255 * min(0.9, 0.22 + 0.78 * t ** 0.85)))
    img = Image.composite(Image.new('RGB', (W, H), (8, 10, 18)), img, shade.resize((W, H)))

    d = ImageDraw.Draw(img)
    eyebrow = ' · '.join(x for x in (talk['event'], talk['type'], talk.get('location', '').split(',')[0]) if x).upper()
    title_font = font('SourceSans3-Bold.ttf', 50)
    lines = wrap(d, talk['title'], title_font, W - 2 * PAD)[:3]
    y = H - PAD - 34 - 18 - len(lines) * 60 - 16 - 30
    d.text((PAD, y), eyebrow, font=font('SourceSans3-Semibold.ttf', 26), fill=(255, 255, 255, 230)); y += 30 + 16
    for line in lines:
        d.text((PAD, y), line, font=title_font, fill='white'); y += 60
    y += 18
    d.text((PAD, y), f"Presentation Notes #{talk['no']}  ·  Jongmin Choi  ·  cjmin.me",
           font=font('SourceSans3-Regular.ttf', 26), fill=(215, 218, 226))
    return img


def main():
    out = ROOT / 'public' / 'talks' / 'og'
    out.mkdir(parents=True, exist_ok=True)
    for talk in json.loads((ROOT / 'src' / 'data' / 'talks.json').read_text()):
        if not talk.get('published') or not talk.get('cover'):
            continue
        path = out / f"{talk['id']}.jpg"
        card(talk).save(path, 'JPEG', quality=86, optimize=True, progressive=True)
        print(path.relative_to(ROOT), f'{path.stat().st_size // 1024} KB')


if __name__ == '__main__':
    main()
