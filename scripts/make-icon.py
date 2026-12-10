"""Genera el ícono de FPS Check: semáforo sobre fondo oscuro, en varios tamaños."""

from PIL import Image, ImageDraw, ImageFilter

SIZES = [16, 24, 32, 48, 64, 128, 256]
BG = (16, 20, 28, 255)
HOUSING = (7, 9, 13, 255)
LAMPS = [
    ((62, 224, 122, 255), (62, 224, 122, 90)),
    ((255, 193, 74, 255), (255, 193, 74, 70)),
    ((255, 91, 110, 255), (255, 91, 110, 70)),
]


def draw_icon(size: int) -> Image.Image:
    image = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(image)
    margin = max(1, round(size * 0.04))
    radius = max(2, round(size * 0.22))
    draw.rounded_rectangle((margin, margin, size - margin - 1, size - margin - 1), radius=radius, fill=BG)
    if size <= 24:
        colors = [item[0] for item in LAMPS]
        radius_dot = max(1, round(size * 0.16))
        cx = size / 2
        for index, color in enumerate(colors):
            cy = size * (0.24 + index * 0.26)
            draw.ellipse((cx - radius_dot, cy - radius_dot, cx + radius_dot, cy + radius_dot), fill=color)
        return image

    hx0, hx1 = size * 0.32, size * 0.68
    hy0, hy1 = size * 0.14, size * 0.86
    draw.rounded_rectangle((hx0, hy0, hx1, hy1), radius=size * 0.14, fill=HOUSING)
    glow = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    glow_draw = ImageDraw.Draw(glow)
    for index, (color, halo) in enumerate(LAMPS):
        cy = hy0 + (hy1 - hy0) * ((index + 0.5) / 3)
        cx = (hx0 + hx1) / 2
        radius_lamp = size * 0.075
        glow_draw.ellipse((cx - radius_lamp * 1.8, cy - radius_lamp * 1.8, cx + radius_lamp * 1.8, cy + radius_lamp * 1.8), fill=halo)
        draw.ellipse((cx - radius_lamp, cy - radius_lamp, cx + radius_lamp, cy + radius_lamp), fill=color)
        draw.ellipse(
            (cx - radius_lamp * 0.55, cy - radius_lamp * 0.7, cx - radius_lamp * 0.05, cy - radius_lamp * 0.2),
            fill=(255, 255, 255, 80),
        )
    image = Image.alpha_composite(image, glow.filter(ImageFilter.GaussianBlur(radius=max(1, size // 48))))
    # Las luces tienen que quedar nítidas por encima del glow.
    sharp = ImageDraw.Draw(image)
    for index, (color, _halo) in enumerate(LAMPS):
        cy = hy0 + (hy1 - hy0) * ((index + 0.5) / 3)
        cx = (hx0 + hx1) / 2
        radius_lamp = size * 0.075
        sharp.ellipse((cx - radius_lamp, cy - radius_lamp, cx + radius_lamp, cy + radius_lamp), fill=color)
    return image


def main() -> None:
    images = [draw_icon(size) for size in SIZES]
    images[-1].save("build/icon.png")
    images[-1].resize((32, 32), Image.Resampling.LANCZOS).save("src/renderer/public/favicon.png")
    images[-1].save(
        "build/icon.ico",
        format="ICO",
        sizes=[(size, size) for size in SIZES],
        append_images=images[:-1],
    )


if __name__ == "__main__":
    main()
