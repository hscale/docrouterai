#!/usr/bin/env python3
"""
DocRoute AI — Final Video with AI TTS Narration v4
Static frames + OpenAI-compatible TTS (onyx voice) + clean captions.
"""

import subprocess
import shutil
import requests
import time
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

BASE = Path(__file__).parent
CARDS = BASE / "cards"
CAPTURES = BASE / "captures"
TEMP = BASE / "_temp"
if TEMP.exists():
    shutil.rmtree(TEMP)
TEMP.mkdir()
OUTPUT = BASE / "docroute-ai-submission.mp4"

TTS_URL = "https://aiproxies.win/v1/audio/speech"
TTS_KEY = "apwin_prod_7f3k9m2x8n4p1q6w"
TTS_VOICE = "onyx"
TTS_MODEL = "tts-1-hd"

SEGMENTS = [
    (CARDS / "01_intro.png",
     "DocRoute AI. AI-powered document intelligence for Vietnamese government agencies. Built for the Qwen AI Hackathon, Public Sector Track.",
     "DocRoute AI — AI-Powered Document Intelligence",
     "Qwen AI Hackathon | Public Sector Track"),

    (CARDS / "02_problem.png",
     "Vietnamese government agencies receive over three thousand documents every month per province. Each document goes through six manual steps, taking five to seven days.",
     "3,000+ documents per month per province",
     "6 manual steps — 5 to 7 days processing time"),

    (CAPTURES / "01_dashboard.png",
     "DocRoute AI automates this entire pipeline. Here's our command center. 35 documents processed, 97 percent average AI confidence. Real-time charts show document types, department workload, and security levels.",
     "Command center: 35 documents | 97% AI confidence",
     "Real-time charts — type distribution, department workload"),

    (CARDS / "03_solution.png",
     "Upload any document. Qwen AI performs OCR extraction, classifies the type and security level, routes to the correct department, and generates a Vietnamese summary. All in under sixty seconds.",
     "Upload → OCR → Classify → Route → Summarize → Learn",
     "Qwen AI handles the full pipeline in under 60 seconds"),

    (CAPTURES / "10_after_processing.png",
     "An urgent citizen complaint was just uploaded. Qwen classified it as Citizen Complaint with Confidential security and 98 percent confidence. Auto-routed to the Citizen Reception department.",
     "Classified: Citizen Complaint | Confidential | 98%",
     "Auto-routed to Phong Tiep cong dan (Citizen Reception)"),

    (CAPTURES / "11_complaint_detail.png",
     "The DuraDX workflow engine orchestrates the full lifecycle. When AI confidence exceeds 80 percent, the document auto-routes. Below that, it pauses for officer review. Officers approve, reject, or escalate from this interface.",
     "DuraDX workflow with branching logic",
     "Confidence > 80% auto-routes | Below → manual review"),

    (CAPTURES / "14_complaint_bottom.png",
     "Every step is tracked. OCR extraction, classification, security check, routing, and summary generation. Officers see the complete pipeline at a glance.",
     "Full audit trail of every processing step",
     "OCR → Classify → Security Check → Route → Summarize"),

    (CAPTURES / "04_workflows_tab.png",
     "Three workflow templates. Citizen complaints use confidence-based branching. Construction permits fork to three parallel reviews, Zoning, Fire Safety, and Environmental, then rejoin for final approval.",
     "3 templates: complaint, construction permit, default",
     "Construction permits: 3 parallel reviews then rejoin"),

    (CAPTURES / "08_security_filter_mat.png",
     "Four security levels: Unclassified, Confidential, Secret, and Top Secret. Each enforced with role-based access control. Here we filter Confidential documents only.",
     "4 security levels with role-based access control",
     "Unclassified | Confidential | Secret | Top Secret"),

    (CAPTURES / "16_routing_rules.png",
     "Seven document types auto-route to the correct department. Configurable rules. No code changes needed.",
     "7 document types → correct department",
     "Configurable rules — no code changes needed"),

    (CARDS / "04_memorix.png",
     "What makes DocRoute different? Memorix. Our institutional memory system. Officers correct the AI. Memorix stores the pattern. Next time, confidence jumps from 65 to 82 percent. The system learns.",
     "Memorix: institutional memory that learns",
     "Corrections stored → confidence jumps 65% to 82%"),

    (CAPTURES / "06_memorix_graph.png",
     "The knowledge graph connects documents, departments, and corrections. Semantic vector search finds similar past cases. When experienced officers retire, their knowledge stays forever.",
     "Knowledge graph with semantic vector search",
     "Institutional knowledge that never retires"),

    (CAPTURES / "15_task_inbox.png",
     "Officers receive review tasks in their inbox. Human in the loop. AI augments officers, never replaces them.",
     "Officer task inbox — human-in-the-loop",
     "AI augments officers, never replaces them"),

    (CARDS / "05_tech.png",
     "Built with Qwen 3.5 Plus for AI. Go backend. React frontend. Memorix in Rust with LanceDB vectors. DuraDX workflow engine.",
     "Qwen 3.5-Plus | Go | React | PostgreSQL | Rust",
     "Memorix + LanceDB | DuraDX | ReactFlow"),

    (CARDS / "06_closing.png",
     "DocRoute AI. Automated ingestion, intelligent classification, auto-routing, AI summarization, and institutional memory. From five to seven days, down to minutes. All powered by Qwen. Thank you.",
     "From 5-7 days to minutes — powered by Qwen AI",
     "docroute.isobpms.com — Thank you"),
]

# ── Font ─────────────────────────────────────────────────────────────
def get_font(size):
    for p in ["/System/Library/Fonts/Helvetica.ttc",
              "/System/Library/Fonts/SFNSText.ttf"]:
        try:
            return ImageFont.truetype(p, size)
        except:
            continue
    return ImageFont.load_default()

font1 = get_font(26)
font2 = get_font(21)

# ── Step 1: Generate TTS audio ───────────────────────────────────────
print("[1/4] Generating TTS narration (onyx voice)...")

durations = []
for idx, (_, narration, _, _) in enumerate(SEGMENTS):
    mp3 = TEMP / f"audio_{idx:02d}.mp3"
    wav = TEMP / f"audio_{idx:02d}.wav"

    # Call TTS API
    resp = requests.post(TTS_URL,
        headers={
            "Authorization": f"Bearer {TTS_KEY}",
            "Content-Type": "application/json"
        },
        json={
            "model": TTS_MODEL,
            "input": narration,
            "voice": TTS_VOICE
        })
    resp.raise_for_status()
    mp3.write_bytes(resp.content)

    # Convert to WAV
    subprocess.run([
        "ffmpeg", "-y", "-i", str(mp3),
        "-ar", "44100", "-ac", "1", str(wav)
    ], capture_output=True)

    # Get duration
    r = subprocess.run([
        "ffprobe", "-v", "quiet",
        "-show_entries", "format=duration",
        "-of", "csv=p=0", str(wav)
    ], capture_output=True, text=True)
    dur = float(r.stdout.strip()) + 1.2  # padding
    durations.append(dur)
    print(f"  {idx:02d}: {dur:.1f}s — {narration[:50]}...")

total = sum(durations)
print(f"  Total: {total:.0f}s ({int(total)//60}m {int(total)%60}s)")

# ── Step 2: Burn captions ────────────────────────────────────────────
print("\n[2/4] Captioning frames...")

for idx, (img_path, _, line1, line2) in enumerate(SEGMENTS):
    if not img_path.exists():
        continue

    img = Image.open(img_path).convert("RGBA")
    if img.size != (1920, 1080):
        img = img.resize((1920, 1080), Image.LANCZOS)

    overlay = Image.new("RGBA", (1920, 1080), (0, 0, 0, 0))
    draw = ImageDraw.Draw(overlay)
    draw.rectangle([(0, 985), (1920, 1080)], fill=(15, 23, 42, 210))

    bb1 = draw.textbbox((0, 0), line1, font=font1)
    x1 = (1920 - (bb1[2] - bb1[0])) // 2
    draw.text((x1, 995), line1, font=font1, fill=(255, 255, 255, 255))

    bb2 = draw.textbbox((0, 0), line2, font=font2)
    x2 = (1920 - (bb2[2] - bb2[0])) // 2
    draw.text((x2, 1030), line2, font=font2, fill=(180, 200, 240, 230))

    result = Image.alpha_composite(img, overlay).convert("RGB")
    result.save(TEMP / f"frame_{idx:02d}.png")

# ── Step 3: Create segments ──────────────────────────────────────────
print("\n[3/4] Creating video segments...")

for idx, dur in enumerate(durations):
    frame = TEMP / f"frame_{idx:02d}.png"
    audio = TEMP / f"audio_{idx:02d}.wav"
    seg = TEMP / f"seg_{idx:02d}.mp4"
    if not frame.exists():
        continue

    fade_d = 0.5
    subprocess.run([
        "ffmpeg", "-y",
        "-loop", "1", "-i", str(frame),
        "-i", str(audio),
        "-c:v", "libx264", "-t", f"{dur:.2f}",
        "-pix_fmt", "yuv420p", "-r", "30",
        "-vf", f"fade=t=in:st=0:d={fade_d},fade=t=out:st={dur - fade_d:.2f}:d={fade_d}",
        "-c:a", "aac", "-b:a", "128k",
        "-shortest", str(seg)
    ], capture_output=True)
    print(f"  seg_{idx:02d}.mp4 ({dur:.1f}s)")

# ── Step 4: Concat ───────────────────────────────────────────────────
print("\n[4/4] Concatenating...")

with open(TEMP / "concat.txt", "w") as f:
    for idx in range(len(SEGMENTS)):
        seg = TEMP / f"seg_{idx:02d}.mp4"
        if seg.exists():
            f.write(f"file '{seg}'\n")

subprocess.run([
    "ffmpeg", "-y", "-f", "concat", "-safe", "0",
    "-i", str(TEMP / "concat.txt"),
    "-c:v", "libx264", "-preset", "medium", "-crf", "18",
    "-c:a", "aac", "-b:a", "128k",
    "-movflags", "+faststart", str(OUTPUT)
], capture_output=True)

# ── Report ───────────────────────────────────────────────────────────
r = subprocess.run([
    "ffprobe", "-v", "quiet",
    "-show_entries", "format=duration,size",
    "-of", "csv=p=0", str(OUTPUT)
], capture_output=True, text=True)

if r.stdout.strip():
    dur_s, sz = r.stdout.strip().split(",")
    d = int(float(dur_s))
    print(f"\n{'='*50}")
    print(f"  Output:   {OUTPUT}")
    print(f"  Duration: {d}s ({d//60}m {d%60}s)")
    print(f"  Size:     {int(sz)/1024/1024:.1f} MB")
    print(f"{'='*50}")

shutil.rmtree(TEMP)

# SRT
srt = BASE / "captions_final.srt"
t = 0.0
with open(srt, "w") as f:
    for i, dur in enumerate(durations):
        _, _, l1, l2 = SEGMENTS[i]
        def fmt(s):
            h, m, sec = int(s)//3600, (int(s)%3600)//60, int(s)%60
            ms = int((s - int(s)) * 1000)
            return f"{h:02d}:{m:02d}:{sec:02d},{ms:03d}"
        f.write(f"{i+1}\n{fmt(t)} --> {fmt(t+dur)}\n{l1}\n{l2}\n\n")
        t += dur

print(f"\n  open '{OUTPUT}'")
