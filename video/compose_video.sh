#!/bin/bash
# DocRoute AI — Compose Demo Video from Screenshots + Title Cards
# Creates a 3-minute video with smooth transitions, captions, and title cards
#
# No screen recording needed — uses captured screenshots with Ken Burns effect

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
CAPTURES="${SCRIPT_DIR}/captures"
CARDS="${SCRIPT_DIR}/cards"
SRT="${SCRIPT_DIR}/captions.srt"
OUTPUT="${1:-${SCRIPT_DIR}/docroute-ai-submission.mp4}"
TEMP="${SCRIPT_DIR}/_temp"

mkdir -p "$TEMP"

echo "=== DocRoute AI — Video Composition ==="
echo ""

# Video segments with timing (seconds each)
# Total target: ~183s (3:03)

# Scene structure:
# 1. Intro title card (4s)
# 2. Problem title card (4s)
# 3. Dashboard overview (8s)
# 4. Solution title card (4s)
# 5. Document list with upload (6s)
# 6. After processing - classified doc at top (6s)
# 7. Complaint detail with workflow (8s)
# 8. Complaint bottom - badges & steps (6s)
# 9. Workflows tab (8s)
# 10. Security filter (6s)
# 11. Routing rules (6s)
# 12. Memorix title card (4s)
# 13. Memorix knowledge graph (8s)
# 14. Data models (6s)
# 15. Task inbox (6s)
# 16. Tech stack title card (4s)
# 17. Closing title card (5s)

# Define segments: image duration
declare -a SEGMENTS=(
    "${CARDS}/01_intro.png:5"
    "${CARDS}/02_problem.png:5"
    "${CAPTURES}/01_dashboard.png:9"
    "${CARDS}/03_solution.png:5"
    "${CAPTURES}/10_after_processing.png:7"
    "${CAPTURES}/11_complaint_detail.png:10"
    "${CAPTURES}/14_complaint_bottom.png:8"
    "${CAPTURES}/04_workflows_tab.png:10"
    "${CAPTURES}/08_security_filter_mat.png:8"
    "${CAPTURES}/16_routing_rules.png:7"
    "${CARDS}/04_memorix.png:6"
    "${CAPTURES}/06_memorix_graph.png:10"
    "${CAPTURES}/07_data_models.png:7"
    "${CAPTURES}/15_task_inbox.png:7"
    "${CARDS}/05_tech.png:5"
    "${CARDS}/06_closing.png:6"
)

echo "[1/4] Creating video segments..."

# Create each segment with fade in/out and slight zoom (Ken Burns)
IDX=0
INPUTS=""
FILTER=""
CONCAT_PARTS=""

for SEGMENT in "${SEGMENTS[@]}"; do
    IFS=':' read -r IMG DUR <<< "$SEGMENT"

    if [ ! -f "$IMG" ]; then
        echo "  WARNING: Missing $IMG, skipping"
        continue
    fi

    PADDED=$(printf "%02d" $IDX)

    # Create segment with zoom effect and fade
    # Slight zoom from 100% to 105% over duration for Ken Burns effect
    FADE_IN="0.5"
    FADE_OUT="0.5"
    FADE_OUT_START=$(echo "$DUR - $FADE_OUT" | bc)

    ffmpeg -y -loop 1 -i "$IMG" \
        -c:v libx264 -t "$DUR" -pix_fmt yuv420p -r 30 \
        -vf "scale=1920:1080:force_original_aspect_ratio=decrease,pad=1920:1080:(ow-iw)/2:(oh-ih)/2:color=0f172a,zoompan=z='min(zoom+0.0003,1.05)':d=$((DUR*30)):x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':s=1920x1080,fade=t=in:st=0:d=${FADE_IN},fade=t=out:st=${FADE_OUT_START}:d=${FADE_OUT}" \
        "${TEMP}/seg_${PADDED}.mp4" 2>/dev/null

    echo "  Segment $PADDED: $(basename "$IMG") (${DUR}s)"
    IDX=$((IDX + 1))
done

echo ""
echo "[2/4] Creating concat list..."

# Create concat file
> "${TEMP}/concat.txt"
for i in $(seq 0 $((IDX - 1))); do
    PADDED=$(printf "%02d" $i)
    echo "file 'seg_${PADDED}.mp4'" >> "${TEMP}/concat.txt"
done

echo "[3/4] Concatenating ${IDX} segments + burning captions..."

# First concat all segments
ffmpeg -y -f concat -safe 0 -i "${TEMP}/concat.txt" \
    -c:v libx264 -preset medium -crf 18 \
    -pix_fmt yuv420p \
    "${TEMP}/concat_raw.mp4" 2>/dev/null

# Then burn in captions
SRT_ESCAPED=$(echo "$SRT" | sed "s/'/\\\\\\\\'/g" | sed 's/:/\\:/g')

ffmpeg -y -i "${TEMP}/concat_raw.mp4" \
    -vf "subtitles='${SRT_ESCAPED}':force_style='FontName=Arial,FontSize=24,PrimaryColour=&H00FFFFFF,OutlineColour=&H00000000,BackColour=&H80000000,BorderStyle=4,Outline=2,Shadow=0,MarginV=50,Alignment=2,Bold=1'" \
    -c:v libx264 -preset medium -crf 18 \
    -movflags +faststart \
    "$OUTPUT" 2>/dev/null

echo ""
echo "[4/4] Video info:"
DURATION=$(ffprobe -v quiet -show_entries format=duration -of csv=p=0 "$OUTPUT" 2>/dev/null | cut -d. -f1)
SIZE=$(ls -lh "$OUTPUT" | awk '{print $5}')
echo "  Duration: ${DURATION}s ($(echo "$DURATION / 60" | bc)m $(echo "$DURATION % 60" | bc)s)"
echo "  Size:     ${SIZE}"
echo "  Output:   $OUTPUT"

# Cleanup
rm -rf "$TEMP"

echo ""
echo "=== Done! ==="
echo ""
echo "  open '$OUTPUT'"
