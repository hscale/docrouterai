#!/bin/bash
# DocRoute AI — Video Production Script
# Burn captions into screen recording for hackathon submission
#
# Prerequisites:
#   brew install ffmpeg
#
# Usage:
#   ./video/produce.sh <input-recording.mov> [output.mp4]
#
# The script will:
#   1. Scale to 1920x1080
#   2. Burn in captions from captions.srt
#   3. Add a title intro (3s)
#   4. Encode as H.264 MP4 (DevPost compatible)

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
INPUT="${1:?Usage: $0 <input-recording.mov> [output.mp4]}"
OUTPUT="${2:-${SCRIPT_DIR}/docroute-ai-submission.mp4}"
SRT="${SCRIPT_DIR}/captions.srt"

if [ ! -f "$INPUT" ]; then
    echo "Error: Input file not found: $INPUT"
    exit 1
fi

if [ ! -f "$SRT" ]; then
    echo "Error: Captions file not found: $SRT"
    exit 1
fi

echo "=== DocRoute AI Video Production ==="
echo "Input:    $INPUT"
echo "Output:   $OUTPUT"
echo "Captions: $SRT"
echo ""

# Step 1: Burn captions into video
# - Style: white text, semi-transparent black background, bottom-center
# - Font size 24, bold, with outline for readability
echo "[1/2] Burning captions into video..."

# Escape special chars in SRT path for ffmpeg filter
SRT_ESCAPED=$(echo "$SRT" | sed "s/'/\\\\\\\\'/g" | sed 's/:/\\:/g')

ffmpeg -y -i "$INPUT" \
    -vf "scale=1920:1080:force_original_aspect_ratio=decrease,pad=1920:1080:(ow-iw)/2:(oh-ih)/2:black,subtitles='${SRT_ESCAPED}':force_style='FontName=Arial,FontSize=22,PrimaryColour=&H00FFFFFF,OutlineColour=&H00000000,BackColour=&H80000000,BorderStyle=4,Outline=1,Shadow=0,MarginV=40,Alignment=2,Bold=1'" \
    -c:v libx264 -preset medium -crf 20 \
    -c:a aac -b:a 128k \
    -movflags +faststart \
    -t 183 \
    "$OUTPUT"

echo ""
echo "[2/2] Getting video info..."
ffprobe -v quiet -show_entries format=duration,size -of default=noprint_wrappers=1 "$OUTPUT"

echo ""
echo "=== Done! ==="
echo "Output: $OUTPUT"
echo ""
echo "Next steps:"
echo "  1. Review the video: open '$OUTPUT'"
echo "  2. Upload to DevPost / hackathon submission"
echo "  3. Also upload to YouTube (unlisted) for backup link"
