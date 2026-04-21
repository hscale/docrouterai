#!/usr/bin/env python3
"""
Generate title card images for DocRoute AI submission video.
Uses Pillow to create clean title slides that can be composited with ffmpeg.

Usage:
    pip3 install Pillow
    python3 video/generate_title_cards.py

Outputs PNG files in video/cards/ directory.
"""

from pathlib import Path

try:
    from PIL import Image, ImageDraw, ImageFont
except ImportError:
    print("Install Pillow: pip3 install Pillow")
    exit(1)

CARDS_DIR = Path(__file__).parent / "cards"
CARDS_DIR.mkdir(exist_ok=True)

W, H = 1920, 1080

# Colors
BG_DARK = (15, 23, 42)       # slate-900
BG_MEDIUM = (30, 41, 59)     # slate-800
ACCENT = (59, 130, 246)      # blue-500
WHITE = (255, 255, 255)
GRAY = (148, 163, 184)       # slate-400
GREEN = (34, 197, 94)        # green-500


def get_font(size, bold=False):
    """Try system fonts, fall back to default."""
    font_paths = [
        "/System/Library/Fonts/Helvetica.ttc",
        "/System/Library/Fonts/SFNSText.ttf",
        "/System/Library/Fonts/SFCompact.ttf",
        "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
    ]
    if bold:
        font_paths = [
            "/System/Library/Fonts/HelveticaNeue.ttc",
            "/System/Library/Fonts/SFNSText-Bold.ttf",
        ] + font_paths

    for fp in font_paths:
        try:
            return ImageFont.truetype(fp, size)
        except (OSError, IOError):
            continue
    return ImageFont.load_default()


def draw_centered(draw, y, text, font, fill=WHITE):
    bbox = draw.textbbox((0, 0), text, font=font)
    tw = bbox[2] - bbox[0]
    draw.text(((W - tw) // 2, y), text, font=font, fill=fill)


def card_intro():
    """Title card: DocRoute AI"""
    img = Image.new("RGB", (W, H), BG_DARK)
    draw = ImageDraw.Draw(img)

    # Accent line
    draw.rectangle([(W // 2 - 200, 300), (W // 2 + 200, 304)], fill=ACCENT)

    draw_centered(draw, 340, "DocRoute AI", get_font(72, bold=True))
    draw_centered(draw, 440, "AI-Powered Document Intelligence", get_font(32))
    draw_centered(draw, 490, "for Vietnamese Government Agencies", get_font(32))

    # Bottom
    draw_centered(draw, 650, "Qwen AI Hackathon  |  Public Sector Track", get_font(24), GRAY)
    draw_centered(draw, 700, "Powered by Qwen 3.5  |  Memorix  |  DuraDX", get_font(20), GRAY)

    img.save(CARDS_DIR / "01_intro.png")
    print("  Created: 01_intro.png")


def card_problem():
    """The Problem slide"""
    img = Image.new("RGB", (W, H), BG_DARK)
    draw = ImageDraw.Draw(img)

    draw_centered(draw, 150, "The Problem", get_font(56, bold=True))
    draw.rectangle([(W // 2 - 100, 220), (W // 2 + 100, 224)], fill=ACCENT)

    items = [
        ("3,000+", "documents per month per province"),
        ("6 steps", "manual classification & routing"),
        ("5-7 days", "average processing time"),
        ("Misrouting", "causes delays & lost documents"),
    ]
    y = 300
    for num, desc in items:
        draw.text((400, y), num, font=get_font(36, bold=True), fill=ACCENT)
        draw.text((650, y + 5), desc, font=get_font(28), fill=WHITE)
        y += 70

    img.save(CARDS_DIR / "02_problem.png")
    print("  Created: 02_problem.png")


def card_solution():
    """Solution Architecture slide"""
    img = Image.new("RGB", (W, H), BG_DARK)
    draw = ImageDraw.Draw(img)

    draw_centered(draw, 100, "The Solution", get_font(56, bold=True))
    draw.rectangle([(W // 2 - 100, 170), (W // 2 + 100, 174)], fill=ACCENT)

    # Pipeline steps
    steps = [
        ("1", "Upload", "PDF, Image, Text"),
        ("2", "Qwen OCR", "Extract Vietnamese text"),
        ("3", "Qwen Classify", "7 types + 4 security levels"),
        ("4", "Auto-Route", "Rule-based department assignment"),
        ("5", "Qwen Summarize", "Structured Vietnamese summary"),
        ("6", "Memorix Learn", "Store corrections, get smarter"),
    ]
    y = 250
    for num, title, desc in steps:
        # Circle with number
        cx, cy = 350, y + 20
        draw.ellipse([(cx - 20, cy - 20), (cx + 20, cy + 20)], fill=ACCENT)
        draw.text((cx - 7, cy - 14), num, font=get_font(22, bold=True), fill=WHITE)
        # Text
        draw.text((420, y), title, font=get_font(30, bold=True), fill=WHITE)
        draw.text((420, y + 38), desc, font=get_font(22), fill=GRAY)
        y += 90

    img.save(CARDS_DIR / "03_solution.png")
    print("  Created: 03_solution.png")


def card_memorix():
    """Memorix Learning Loop slide"""
    img = Image.new("RGB", (W, H), BG_DARK)
    draw = ImageDraw.Draw(img)

    draw_centered(draw, 120, "Memorix: Institutional Memory", get_font(48, bold=True))
    draw_centered(draw, 185, "The AI That Learns From Officers", get_font(28), ACCENT)

    # Before/After
    draw.text((250, 320), "BEFORE correction:", font=get_font(28, bold=True), fill=GRAY)
    draw.text((250, 365), '"general_inquiry"  —  65% confidence', font=get_font(32), fill=(239, 68, 68))

    draw.rectangle([(250, 430), (1670, 432)], fill=ACCENT)

    draw.text((250, 470), "AFTER correction:", font=get_font(28, bold=True), fill=GRAY)
    draw.text((250, 515), '"land_use_request"  —  82% confidence', font=get_font(32), fill=GREEN)

    draw_centered(draw, 640, "Officers' expertise stays in the system forever.", get_font(26), GRAY)

    img.save(CARDS_DIR / "04_memorix.png")
    print("  Created: 04_memorix.png")


def card_tech_stack():
    """Tech stack slide"""
    img = Image.new("RGB", (W, H), BG_DARK)
    draw = ImageDraw.Draw(img)

    draw_centered(draw, 100, "Built With", get_font(48, bold=True))

    cols = [
        ("AI", ["Qwen 3.5-Plus (OCR)", "Qwen 3.5-Plus (Classify)", "Qwen 3.5-Plus (Summarize)", "DashScope API"]),
        ("Backend", ["Go 1.25", "PostgreSQL", "JWT + RBAC", "GraphQL"]),
        ("Memory", ["Memorix (Rust)", "LanceDB Vectors", "384-dim Embeddings", "Semantic Search"]),
        ("Frontend", ["React 19", "ReactFlow", "Recharts", "TypeScript"]),
    ]

    x = 180
    for title, items in cols:
        draw.text((x, 220), title, font=get_font(28, bold=True), fill=ACCENT)
        draw.rectangle([(x, 260), (x + 120, 263)], fill=ACCENT)
        y = 290
        for item in items:
            draw.text((x, y), item, font=get_font(20), fill=WHITE)
            y += 35
        x += 420

    img.save(CARDS_DIR / "05_tech.png")
    print("  Created: 05_tech.png")


def card_closing():
    """Closing slide"""
    img = Image.new("RGB", (W, H), BG_DARK)
    draw = ImageDraw.Draw(img)

    draw_centered(draw, 200, "DocRoute AI", get_font(64, bold=True))
    draw.rectangle([(W // 2 - 150, 280), (W // 2 + 150, 284)], fill=ACCENT)

    checks = [
        "Automated Ingestion & OCR",
        "Intelligent Classification (7 types, 4 security levels)",
        "Auto-Routing to Correct Department",
        "AI Summarization in Vietnamese",
        "Human-in-the-Loop Workflow Engine",
        "Memorix Institutional Memory",
    ]
    y = 330
    for item in checks:
        draw.text((500, y), f"  {item}", font=get_font(24), fill=WHITE)
        draw.ellipse([(478, y + 6), (494, y + 22)], fill=GREEN)
        y += 45

    draw_centered(draw, 650, "docroute.isobpms.com", get_font(28), ACCENT)
    draw_centered(draw, 700, "Thank You", get_font(36, bold=True))

    img.save(CARDS_DIR / "06_closing.png")
    print("  Created: 06_closing.png")


if __name__ == "__main__":
    print("Generating title cards...")
    card_intro()
    card_problem()
    card_solution()
    card_memorix()
    card_tech_stack()
    card_closing()
    print(f"\nAll cards saved to: {CARDS_DIR}/")
    print("\nTo compose with screen recording, use produce_full.sh")
