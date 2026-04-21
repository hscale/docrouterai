#!/usr/bin/env python3
"""
DocRoute AI — Vietnamese Version Video
"""

import subprocess
import shutil
import requests
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

BASE = Path(__file__).parent
CARDS = BASE / "cards"
CAPTURES = BASE / "captures"
TEMP = BASE / "_temp_vi"
if TEMP.exists():
    shutil.rmtree(TEMP)
TEMP.mkdir()
OUTPUT = BASE / "docroute-ai-submission-vi.mp4"

TTS_URL = "https://aiproxies.win/v1/audio/speech"
TTS_KEY = "apwin_prod_7f3k9m2x8n4p1q6w"
TTS_VOICE = "vi-VN-Neural2-D"
TTS_MODEL = "tts-1-hd"

SEGMENTS = [
    (CARDS / "01_intro.png",
     "DocRoute AI. Hệ thống xử lý tài liệu thông minh dành cho cơ quan nhà nước Việt Nam. Được xây dựng cho cuộc thi Qwen AI Hackathon, hạng mục Khu vực công.",
     "DocRoute AI — Xử lý tài liệu thông minh bằng AI",
     "Qwen AI Hackathon | Hạng mục Khu vực công"),

    (CARDS / "02_problem.png",
     "Các cơ quan nhà nước Việt Nam tiếp nhận hơn ba nghìn văn bản mỗi tháng tại mỗi tỉnh. Mỗi văn bản phải qua sáu bước xử lý thủ công, mất từ năm đến bảy ngày.",
     "Hơn 3.000 văn bản mỗi tháng mỗi tỉnh",
     "6 bước thủ công — 5 đến 7 ngày xử lý"),

    (CAPTURES / "01_dashboard.png",
     "DocRoute AI tự động hóa toàn bộ quy trình này. Đây là trung tâm điều khiển. 35 văn bản đã xử lý, độ chính xác AI trung bình 97 phần trăm. Biểu đồ thời gian thực hiển thị phân bố loại văn bản, khối lượng công việc từng phòng ban, và mức độ bảo mật.",
     "Trung tâm điều khiển: 35 văn bản | AI chính xác 97%",
     "Biểu đồ thời gian thực — phân bố loại, khối lượng phòng ban"),

    (CARDS / "03_solution.png",
     "Tải lên bất kỳ văn bản nào. Qwen AI thực hiện trích xuất OCR, phân loại loại văn bản và mức bảo mật, định tuyến đến đúng phòng ban, và tạo tóm tắt tiếng Việt. Tất cả trong vòng sáu mươi giây.",
     "Tải lên → OCR → Phân loại → Định tuyến → Tóm tắt → Học",
     "Qwen AI xử lý toàn bộ quy trình trong dưới 60 giây"),

    (CAPTURES / "10_after_processing.png",
     "Một đơn khiếu nại khẩn cấp vừa được tải lên. Qwen AI phân loại đây là Khiếu nại công dân, mức bảo mật Mật, với độ chính xác 98 phần trăm. Tự động chuyển đến Phòng Tiếp công dân.",
     "Phân loại: Khiếu nại công dân | Mật | 98% chính xác",
     "Tự động chuyển đến Phòng Tiếp công dân"),

    (CAPTURES / "11_complaint_detail.png",
     "Workflow engine DuraDX điều phối toàn bộ vòng đời văn bản. Khi độ tin cậy AI vượt 80 phần trăm, văn bản được tự động định tuyến. Dưới ngưỡng đó, hệ thống tạm dừng để cán bộ xét duyệt. Cán bộ có thể phê duyệt, từ chối, hoặc chuyển cấp ngay trên giao diện.",
     "DuraDX workflow với logic phân nhánh",
     "Tin cậy > 80% tự động | Dưới ngưỡng → cán bộ xét duyệt"),

    (CAPTURES / "14_complaint_bottom.png",
     "Mọi bước xử lý đều được theo dõi. Trích xuất OCR, phân loại AI, kiểm tra bảo mật, định tuyến phòng ban, và tạo tóm tắt tiếng Việt. Cán bộ thấy toàn bộ trạng thái xử lý trong một cái nhìn.",
     "Theo dõi đầy đủ mọi bước xử lý",
     "OCR → Phân loại → Kiểm tra bảo mật → Định tuyến → Tóm tắt"),

    (CAPTURES / "04_workflows_tab.png",
     "Ba mẫu quy trình. Khiếu nại công dân sử dụng phân nhánh theo độ tin cậy. Giấy phép xây dựng chia thành ba xét duyệt song song: Quy hoạch, Phòng cháy, và Môi trường, sau đó hợp nhất để phê duyệt cuối cùng.",
     "3 mẫu quy trình: khiếu nại, xây dựng, mặc định",
     "Giấy phép xây dựng: 3 xét duyệt song song rồi hợp nhất"),

    (CAPTURES / "08_security_filter_mat.png",
     "Bốn mức bảo mật: Công khai, Mật, Tối mật, và Tuyệt mật. Mỗi mức được kiểm soát bằng phân quyền theo vai trò. Ở đây chúng tôi lọc chỉ hiển thị văn bản mức Mật.",
     "4 mức bảo mật với phân quyền theo vai trò",
     "Công khai | Mật | Tối mật | Tuyệt mật"),

    (CAPTURES / "16_routing_rules.png",
     "Bảy loại văn bản tự động định tuyến đến đúng phòng ban. Quy tắc có thể cấu hình. Không cần thay đổi mã nguồn.",
     "7 loại văn bản → đúng phòng ban",
     "Quy tắc cấu hình — không cần sửa code"),

    (CARDS / "04_memorix.png",
     "Điều gì khiến DocRoute khác biệt? Memorix. Hệ thống trí nhớ tổ chức. Khi cán bộ sửa phân loại AI, Memorix lưu lại mẫu sửa đổi. Lần sau với văn bản tương tự, độ chính xác tăng từ 65 lên 82 phần trăm. Hệ thống thực sự học hỏi.",
     "Memorix: trí nhớ tổ chức biết học hỏi",
     "Sửa đổi được lưu → độ chính xác tăng 65% lên 82%"),

    (CAPTURES / "06_memorix_graph.png",
     "Đồ thị tri thức kết nối văn bản, phòng ban, và các sửa đổi. Tìm kiếm vector ngữ nghĩa tìm các trường hợp tương tự trong quá khứ. Khi cán bộ giàu kinh nghiệm nghỉ hưu, tri thức của họ vẫn ở lại trong hệ thống mãi mãi.",
     "Đồ thị tri thức với tìm kiếm vector ngữ nghĩa",
     "Tri thức tổ chức không bao giờ mất đi"),

    (CAPTURES / "15_task_inbox.png",
     "Cán bộ nhận nhiệm vụ xét duyệt trong hộp thư đến. Con người luôn tham gia trong vòng lặp. AI hỗ trợ cán bộ, không bao giờ thay thế.",
     "Hộp thư nhiệm vụ cán bộ — con người trong vòng lặp",
     "AI hỗ trợ cán bộ, không thay thế"),

    (CARDS / "05_tech.png",
     "Xây dựng với Qwen 3.5 Plus cho AI. Backend Go. Frontend React. Memorix bằng Rust với cơ sở dữ liệu vector LanceDB. Workflow engine DuraDX.",
     "Qwen 3.5-Plus | Go | React | PostgreSQL | Rust",
     "Memorix + LanceDB | DuraDX | ReactFlow"),

    (CARDS / "06_closing.png",
     "DocRoute AI. Tiếp nhận tự động, phân loại thông minh, định tuyến tự động, tóm tắt AI, và trí nhớ tổ chức. Từ năm đến bảy ngày xuống còn vài phút. Tất cả được vận hành bởi Qwen. Cảm ơn quý vị.",
     "Từ 5-7 ngày xuống vài phút — vận hành bởi Qwen AI",
     "docroute.isobpms.com — Cảm ơn quý vị"),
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

# ── Step 1: TTS ──────────────────────────────────────────────────────
print("[1/4] Generating Vietnamese TTS narration...")

durations = []
for idx, (_, narration, _, _) in enumerate(SEGMENTS):
    mp3 = TEMP / f"audio_{idx:02d}.mp3"
    wav = TEMP / f"audio_{idx:02d}.wav"

    resp = requests.post(TTS_URL,
        headers={"Authorization": f"Bearer {TTS_KEY}", "Content-Type": "application/json"},
        json={"model": TTS_MODEL, "input": narration, "voice": TTS_VOICE})
    resp.raise_for_status()
    mp3.write_bytes(resp.content)

    subprocess.run(["ffmpeg", "-y", "-i", str(mp3), "-ar", "44100", "-ac", "1", str(wav)], capture_output=True)

    r = subprocess.run(["ffprobe", "-v", "quiet", "-show_entries", "format=duration", "-of", "csv=p=0", str(wav)], capture_output=True, text=True)
    dur = float(r.stdout.strip()) + 1.2
    durations.append(dur)
    print(f"  {idx:02d}: {dur:.1f}s")

total = sum(durations)
print(f"  Total: {total:.0f}s ({int(total)//60}m {int(total)%60}s)")

# ── Step 2: Caption frames ───────────────────────────────────────────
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

# ── Step 3: Video segments ───────────────────────────────────────────
print("\n[3/4] Creating video segments...")

for idx, dur in enumerate(durations):
    frame = TEMP / f"frame_{idx:02d}.png"
    audio = TEMP / f"audio_{idx:02d}.wav"
    seg = TEMP / f"seg_{idx:02d}.mp4"
    if not frame.exists():
        continue

    fade_d = 0.5
    subprocess.run([
        "ffmpeg", "-y", "-loop", "1", "-i", str(frame), "-i", str(audio),
        "-c:v", "libx264", "-t", f"{dur:.2f}", "-pix_fmt", "yuv420p", "-r", "30",
        "-vf", f"fade=t=in:st=0:d={fade_d},fade=t=out:st={dur - fade_d:.2f}:d={fade_d}",
        "-c:a", "aac", "-b:a", "128k", "-shortest", str(seg)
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
    "ffmpeg", "-y", "-f", "concat", "-safe", "0", "-i", str(TEMP / "concat.txt"),
    "-c:v", "libx264", "-preset", "medium", "-crf", "18",
    "-c:a", "aac", "-b:a", "128k",
    "-movflags", "+faststart", str(OUTPUT)
], capture_output=True)

r = subprocess.run(["ffprobe", "-v", "quiet", "-show_entries", "format=duration,size", "-of", "csv=p=0", str(OUTPUT)], capture_output=True, text=True)
if r.stdout.strip():
    dur_s, sz = r.stdout.strip().split(",")
    d = int(float(dur_s))
    print(f"\n{'='*50}")
    print(f"  Output:   {OUTPUT}")
    print(f"  Duration: {d}s ({d//60}m {d%60}s)")
    print(f"  Size:     {int(sz)/1024/1024:.1f} MB")
    print(f"{'='*50}")

shutil.rmtree(TEMP)
print(f"\n  open '{OUTPUT}'")
