#!/bin/bash
# DocRoute AI — Full Video Production
# Creates a polished submission video with:
#   - Title card intro (4s)
#   - Screen recording with burned-in captions
#   - Closing card (4s)
#   - Fade transitions
#
# Prerequisites:
#   brew install ffmpeg
#   pip3 install Pillow
#   python3 video/generate_title_cards.py
#
# Usage:
#   ./video/produce_full.sh <screen-recording.mov> [output.mp4]
#
# Workflow:
#   1. Record your screen demo (aim for ~2:50)
#   2. Run this script to add title cards + captions
#   3. Upload the output to DevPost

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
INPUT="${1:?Usage: $0 <screen-recording.mov> [output.mp4]}"
OUTPUT="${2:-${SCRIPT_DIR}/docroute-ai-final.mp4}"
SRT="${SCRIPT_DIR}/captions.srt"
CARDS="${SCRIPT_DIR}/cards"
TEMP="${SCRIPT_DIR}/temp"

mkdir -p "$TEMP"

if [ ! -f "$INPUT" ]; then echo "Error: Input not found: $INPUT"; exit 1; fi
if [ ! -f "$SRT" ]; then echo "Error: captions.srt not found"; exit 1; fi
if [ ! -d "$CARDS" ]; then
    echo "Generating title cards..."
    python3 "${SCRIPT_DIR}/generate_title_cards.py"
fi

echo "=== DocRoute AI — Full Video Production ==="
echo ""

# Step 1: Create intro video from title card (4 seconds)
echo "[1/5] Creating intro card video (4s)..."
ffmpeg -y -loop 1 -i "${CARDS}/01_intro.png" \
    -c:v libx264 -t 4 -pix_fmt yuv420p -r 30 \
    -vf "fade=t=in:st=0:d=0.5,fade=t=out:st=3.5:d=0.5" \
    "${TEMP}/intro.mp4" 2>/dev/null

# Step 2: Create closing video from closing card (4 seconds)
echo "[2/5] Creating closing card video (4s)..."
ffmpeg -y -loop 1 -i "${CARDS}/06_closing.png" \
    -c:v libx264 -t 4 -pix_fmt yuv420p -r 30 \
    -vf "fade=t=in:st=0:d=0.5,fade=t=out:st=3.5:d=0.5" \
    "${TEMP}/closing.mp4" 2>/dev/null

# Step 3: Process screen recording — scale, add captions
echo "[3/5] Processing screen recording + burning captions..."
SRT_ESCAPED=$(echo "$SRT" | sed "s/'/\\\\\\\\'/g" | sed 's/:/\\:/g')

ffmpeg -y -i "$INPUT" \
    -vf "scale=1920:1080:force_original_aspect_ratio=decrease,pad=1920:1080:(ow-iw)/2:(oh-ih)/2:black,fade=t=in:st=0:d=0.3,subtitles='${SRT_ESCAPED}':force_style='FontName=Arial,FontSize=22,PrimaryColour=&H00FFFFFF,OutlineColour=&H00000000,BackColour=&H80000000,BorderStyle=4,Outline=1,Shadow=0,MarginV=40,Alignment=2,Bold=1'" \
    -c:v libx264 -preset medium -crf 20 -r 30 \
    -c:a aac -b:a 128k \
    -pix_fmt yuv420p \
    "${TEMP}/main.mp4" 2>/dev/null

# Step 4: Create concat list
echo "[4/5] Concatenating intro + main + closing..."
cat > "${TEMP}/concat.txt" <<EOF
file 'intro.mp4'
file 'main.mp4'
file 'closing.mp4'
EOF

ffmpeg -y -f concat -safe 0 -i "${TEMP}/concat.txt" \
    -c:v libx264 -preset medium -crf 20 \
    -c:a aac -b:a 128k \
    -movflags +faststart \
    "$OUTPUT" 2>/dev/null

# Step 5: Report
echo "[5/5] Video info:"
DURATION=$(ffprobe -v quiet -show_entries format=duration -of csv=p=0 "$OUTPUT" | cut -d. -f1)
SIZE=$(ls -lh "$OUTPUT" | awk '{print $5}')
echo "  Duration: ${DURATION}s"
echo "  Size:     ${SIZE}"
echo "  Output:   $OUTPUT"

# Cleanup
rm -rf "$TEMP"

echo ""
echo "=== Done! ==="
echo ""
echo "Review:  open '$OUTPUT'"
echo ""
echo "If the timing of captions doesn't match your recording,"
echo "edit video/captions.srt and re-run this script."
