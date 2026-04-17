---
marp: true
theme: default
paginate: true
size: 16:9
title: DocRoute AI — Pitch Deck (VN)
---

<!-- _class: lead -->

# DocRoute AI

### Phân loại, định tuyến và theo dõi công văn bằng AI — có bộ nhớ thể chế — cho khu vực công

**Qwen Hackathon 2026 · Public Sector Track**

Đội NetADX AI · hoanganhhung.vp@gmail.com
github.com/hscale · docroute.isobpms.com

---

## Bài toán

Mỗi tỉnh xử lý **hơn 3.000 công văn hành chính mỗi tháng** — đơn khiếu nại, hồ sơ đất đai, giấy phép, vấn đề thuế, kiến nghị.

Mỗi công văn đi qua **quy trình 6 bước thủ công**:

1. Tiếp nhận → 2. Đăng ký → 3. Phân phối → 4. Thẩm định → 5. Hội ý liên phòng → 6. Trả lời

**Trung bình: 5–7 ngày.** Mọi bước đều do con người làm.

---

## Vì sao đây là vấn đề lớn

- **Phân loại thủ công.** Cán bộ phải đọc từng văn bản để xác định loại, mức mật, và phòng ban xử lý.
- **Luồng xử lý rời rạc.** Không có theo dõi thời gian thực; các phòng trùng việc.
- **Mức mật không đồng nhất.** 4 cấp độ (Thường → Tuyệt mật) phụ thuộc kinh nghiệm người đọc.
- **Mất tri thức.** Khi cán bộ kỳ cựu nghỉ hưu, kinh nghiệm của họ cũng ra đi.

> *"Một công văn, sáu bàn giấy, bảy ngày."*

---

## Giải pháp — DocRoute AI

**Tải công văn lên → vài phút sau: đã phân loại, định tuyến, tóm tắt, duyệt và lưu trữ.**

1. **OCR** bằng Qwen-VL (đọc tiếng Việt tốt)
2. **Phân loại** — 7 loại công văn, 4 mức mật, độ tin cậy
3. **Định tuyến** — gán phòng ban theo quy tắc
4. **Tóm tắt** — bản tóm tắt tiếng Việt có thời hạn & căn cứ pháp lý
5. **Phê duyệt** — cán bộ xử lý qua hộp thư nhiệm vụ (human-in-the-loop)
6. **Học** — Memorix lưu chỉnh sửa → AI ngày càng chính xác

---

## Ba trụ cột

| Trụ cột | Vai trò | Giá trị |
|---|---|---|
| **Qwen AI** | OCR, phân loại, tóm tắt | Tự động hóa phần "đọc hiểu" tiếng Việt |
| **Memorix** | Bộ nhớ ngữ nghĩa cho chỉnh sửa & vụ việc | Hệ thống **thông minh dần** theo thời gian |
| **DuraDX** | Engine quy trình trực quan (9 node AI) | Mở rộng tới 3.000+ hồ sơ/tháng với phê duyệt thật |

Xây dựng trên nền BPMS sẵn sàng sản xuất — không phải mẫu prototype hackathon.

---

## Tính năng khác biệt — Bộ nhớ thể chế

Cán bộ sửa lỗi AI. **Memorix** lưu lại mẫu chỉnh sửa. Lần sau gặp công văn tương tự, AI tự phân loại đúng.

```
Công văn đa chủ đề    →  AI: general_inquiry · 65%
Cán bộ sửa            →  land_use_request (cốt lõi = tách thửa)
Công văn tương tự sau →  AI: land_use_request · 82% ✔
```

Khi cán bộ nhiều kinh nghiệm nghỉ hưu, **tri thức ở lại với hệ thống.**

---

## Engine quy trình thật — không phải pipeline tuyến tính

Mỗi loại công văn có quy trình trực quan riêng (DuraDX). Có sẵn 3 mẫu:

- **Khiếu nại công dân** — rẽ nhánh theo độ tin cậy: >80% tự động, dưới ngưỡng → duyệt tay
- **Giấy phép xây dựng** — cổng song song: Quy hoạch + PCCC + Môi trường đều phải duyệt
- **Mặc định** — một cán bộ duyệt (approve / reject / escalate)

Human-in-the-loop với cập nhật SSE trực tiếp. Cán bộ thấy nhiệm vụ trong hộp thư; quy trình tự động tạm dừng và tiếp tục.

---

## Kịch bản demo (5 phút)

1. **Dashboard** — 30+ công văn mẫu tiếng Việt đã nạp sẵn
2. **Tải lên trực tiếp** — đơn khiếu nại khẩn xử lý trong ~30 giây
3. **Phân loại mật** — tải tài liệu Tuyệt Mật → badge đỏ, RBAC chặn truy cập
4. **Vòng học** — sửa 1 công văn mờ → công văn tương tự nhảy từ 65% lên 82%
5. **Phê duyệt** — quy trình dừng, cán bộ duyệt, quy trình chạy tiếp ngay lập tức
6. **Chatbot tiếng Việt** — *"Có bao nhiêu tài liệu mật đang chờ xử lý?"*

Trực tiếp: **https://docroute.isobpms.com** · admin@docroute.demo / DocRoute2026!

---

## Kiến trúc

```
 React + ReactFlow + Recharts  (frontend, i18n tiếng Việt)
              │ REST / SSE
   Backend Go (BPMS + DocRoute)   ── JWT · 4-role RBAC
     │              │              │
 PostgreSQL    DuraDX Engine    Memorix (Rust + LanceDB)
 3-schema      9 node AI        nhớ chỉnh sửa theo ngữ nghĩa
 đa tenant     3 workflows
                                  │
                           Qwen-VL · Qwen-Max
                              (DashScope API)
```

Triển khai trên Hetzner ARM64 · systemd · nginx · Cloudflare.

---

## Bám đề bài — đủ hết 8 năng lực

| Yêu cầu | DocRoute AI |
|---|---|
| Tiếp nhận tự động | PDF / ảnh / text + Qwen-VL OCR |
| Phân loại thông minh | 7 loại · 4 mức mật · độ tin cậy |
| Định tuyến tự động | Quy tắc gán phòng ban |
| Tóm tắt bằng AI | Tóm tắt có cấu trúc bằng tiếng Việt |
| Phối hợp liên phòng | Cổng song song + hội ý |
| Theo dõi thời gian thực | Cập nhật SSE, trực quan hóa workflow |
| Kho lưu trữ tra cứu | Tìm theo ngữ nghĩa nhờ Memorix |
| Kiểm soát truy cập | RBAC 4 cấp + nhật ký kiểm toán |

**Giá trị khác biệt:** bộ nhớ thể chế Memorix.

---

## Kết quả đã đạt

- **30+ công văn mẫu tiếng Việt** — đủ 7 loại, đủ 4 mức mật, kịch bản thật (thanh tra fail, dân kiến nghị, khiếu nại tập thể)
- **Vụ việc trạm xăng** hoàn chỉnh — 8 tài liệu liên kết qua 5 phòng ban, không phải luồng đẹp
- **Bảo mật sản xuất** — JWT, RBAC 4 vai trò, thực thi 4 cấp mật
- **Workflow thật** với rẽ nhánh, duyệt song song, human-in-the-loop
- **Hệ thống sống** đã triển khai, đã seed, demo công khai được

---

## Tác động

| Chỉ số | Trước đây | Có DocRoute AI |
|---|---|---|
| Thời gian xử lý | 5–7 ngày | **Vài phút** |
| Định tuyến sai | Thường xuyên | Theo quy tắc + học |
| Phối hợp liên phòng | Thủ công, trùng việc | Cổng song song |
| Giữ tri thức | Mất khi cán bộ nghỉ hưu | **Giữ lại trong Memorix** |
| Kiểm toán & bảo mật | Giấy | RBAC 4 cấp + kiểm toán số |

3.000 công văn/tháng/tỉnh × 63 tỉnh = **~2,3 triệu văn bản/năm** chỉ riêng Việt Nam.

---

## Lộ trình

- **Q2 2026** — Hoàn thiện Qwen-VL OCR cho tài liệu giấy scan
- **Q2 2026** — Đa workspace (theo tỉnh / huyện) dùng chung Memorix
- **Q3 2026** — Theo dõi deadline & cảnh báo leo thang tự động
- **Q3 2026** — AI soạn dự thảo công văn trả lời
- **Q3 2026** — Trình chỉnh sửa workflow kéo-thả cho IT ngành
- **Q4 2026** — Triển khai thí điểm tại một UBND huyện

---

## Đội ngũ

**NetADX AI Team** — đơn vị phát triển BPMS sản xuất, engine quy trình DuraDX và Memorix.

- **Liên hệ:** Hoàng Anh Hưng · hoanganhhung.vp@gmail.com
- **GitHub:** github.com/hscale
- **Demo trực tiếp:** docroute.isobpms.com
- **API:** docroute-api.isobpms.com

Chúng tôi xuất xưởng phần mềm doanh nghiệp thật — bài hackathon này đã được triển khai, không phải mock-up.

---

<!-- _class: lead -->

# Cảm ơn

**DocRoute AI** — Qwen AI, bộ nhớ Memorix, workflow DuraDX.
Chu trình 5 ngày trở thành quyết định 5 phút.

Trải nghiệm ngay: **docroute.isobpms.com**
