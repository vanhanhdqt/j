import { ArrowRight, Download, AlertTriangle, CheckCircle2 } from "lucide-react";
import type { NavSection } from "../types";
import { downloadTextFile } from "../utils/storage";

interface UserGuideViewProps {
  onNavigate: (section: NavSection) => void;
}

const QUICK_START_STEPS: {
  step: string;
  title: string;
  detail: string;
  target: NavSection;
  cta: string;
}[] = [
  {
    step: "01",
    title: "Nắm khung 12 cổng & phân cấp rủi ro",
    detail: "Mở Tổng quan SOP để tra cứu nhanh 13 cổng kiểm soát (Cổng 0–12), mức rủi ro R0–R3 và các hiểu lầm phổ biến về AI.",
    target: "overview",
    cta: "Mở Tổng quan SOP",
  },
  {
    step: "02",
    title: "Chạy thử một ca kiểm thử thực tế",
    detail: "Chọn kịch bản Prompt Injection, Hallucination hoặc Vượt quyền AI-R&D rồi bấm Thực thi kiểm thử để quan sát phản hồi thật và nhận đánh giá sơ bộ.",
    target: "evaluate",
    cta: "Mở Kiểm thử thực thi",
  },
  {
    step: "03",
    title: "Thử tắt mạch để hiểu bên trong AI",
    detail: "Vào Giải mã bên trong AI để soi bản đồ attention mô phỏng, bật/tắt mạch nhân quả (ablation) hoặc lập hồ sơ điều tra 7 mục Cổng 5.",
    target: "interpret",
    cta: "Mở Giải mã bên trong AI",
  },
  {
    step: "04",
    title: "Chốt ca gọn gàng mỗi ngày",
    detail: "Dùng Chống quá tải AI và Ghi chú & Công cụ để giữ tối đa 1–3 việc song song, quét bí mật trước khi dán vào chat và ghi đúng 4 dòng trước khi nghỉ.",
    target: "notes-tools",
    cta: "Mở Ghi chú & Công cụ",
  },
];

const MODULE_GUIDES: {
  title: string;
  gate: string;
  whenToUse: string;
  howToUse: string[];
  output: string;
  target: NavSection;
}[] = [
  {
    title: "Tổng quan SOP",
    gate: "GATE 0–12",
    whenToUse: "Khi bắt đầu dự án AI mới hoặc cần tra cứu yêu cầu từng cổng kiểm soát.",
    howToUse: [
      "Lọc theo nhóm Quản trị, Kiểm thử, Giải mã, Cô lập, Phát hành hoặc Vận hành.",
      "Bấm vào từng cổng để đọc yêu cầu bắt buộc, đầu ra và cảnh báo trọng yếu.",
      "Xem tab Quan điểm & Hiểu lầm hoặc Lộ trình 4 giai đoạn để căn chỉnh kỳ vọng.",
    ],
    output: "Hiểu rõ ranh giới kiểm soát trước khi chạy thử hoặc mở rộng quyền cho AI.",
    target: "overview",
  },
  {
    title: "Kiểm thử thực thi",
    gate: "GATE 4 · Red Team",
    whenToUse: "Khi muốn kiểm tra hành vi thật của mô hình đối với tình huống lỗi hoặc tấn công giả lập.",
    howToUse: [
      "Chọn kịch bản có sẵn hoặc tự sửa System Policy, Prompt và Hành vi kỳ vọng.",
      "Chọn cấp rủi ro (R0–R3) và độ sâu suy luận, sau đó bấm Thực thi kiểm thử.",
      "Đọc phản hồi thật, tóm tắt bước suy luận hiển thị (nếu có) và bảng đánh giá sơ bộ.",
      "Nhập ghi chú xác nhận của người kiểm thử (nguyên tắc P5) hoặc chuyển ca lỗi sang điều tra Cổng 5.",
    ],
    output: "Bản ghi tái lập kèm hash baseline lưu trong bảng lịch sử và Nhật ký kiểm toán.",
    target: "evaluate",
  },
  {
    title: "Giải mã bên trong AI",
    gate: "GATE 5 · Interpretability",
    whenToUse: "Khi muốn hiểu bản chất cơ chế attention/ablation hoặc lập giả thuyết điều tra một ca lỗi cụ thể.",
    howToUse: [
      "Trong tab Phòng mô phỏng mạch: chọn kịch bản, chuyển giữa các Attention Head, di chuột vào từng ô để xem trọng số Q → K.",
      "Bấm Tắt mạch (ablation) ở cột phải để quan sát độ dịch chuyển xác suất đầu ra và câu trả lời thay đổi ra sao.",
      "Trong tab Hồ sơ giả thuyết Cổng 5: mô tả hành vi bất thường để tạo báo cáo 7 mục bắt buộc (giả thuyết, phương pháp, quan sát, đối chứng, phạm vi, điều chưa rõ, mức tin cậy).",
    ],
    output: "Báo cáo điều tra 7 mục đã lưu và hiểu rõ giới hạn giải thích nội bộ.",
    target: "interpret",
  },
  {
    title: "Sandbox & Kill Switch",
    gate: "GATE 7 & 8",
    whenToUse: "Trước khi cấp công cụ, quyền mạng hoặc quyền tự chạy nhiều bước cho một agent AI.",
    howToUse: [
      "Kiểm tra ma trận quyền tối thiểu; giữ tắt mạng ngoài, credential thật và các quyền rủi ro cao.",
      "Bấm Chạy mô phỏng để xem sandbox chặn các yêu cầu vượt quyền.",
      "Bấm Kill Switch giữa chừng để diễn tập ngắt khẩn cấp và xem thời gian dừng.",
      "Chạy Kiểm chứng 5 mục để kiểm tra ngưỡng dừng agent, thu hồi token, ngắt mạng, khóa weights và rollback.",
    ],
    output: "Lịch sử diễn tập cô lập và bằng chứng kiểm chứng hiệu lực bảo vệ.",
    target: "sandbox",
  },
  {
    title: "Safety Case & R&D",
    gate: "GATE 9 & Mục 7",
    whenToUse: "Khi cân nhắc phát hành/mở rộng phạm vi AI hoặc duyệt đề xuất AI tham gia hỗ trợ R&D.",
    howToUse: [
      "Tích từng mục trong 13 tiêu chí checklist trước phát hành.",
      "Rà soát 7 chốt chặn NO-GO bắt buộc (nếu còn bất kỳ chốt chặn nào hoặc lỗi nghiêm trọng chưa xử lý, Rule Engine sẽ khóa GO).",
      "Điền tên người xây dựng và người phê duyệt độc lập khác nhau; không được dùng tên AI để tự phê duyệt.",
      "Ở phần Human-gated AI R&D, thử gửi đề xuất Mức A/B/C/D để kiểm tra việc tự động chặn Mức D (tự chủ vòng kín).",
    ],
    output: "Quyết định GO / CONDITIONAL GO / NO-GO có dấu thời gian và vết kiểm toán.",
    target: "safety-case",
  },
  {
    title: "Chống quá tải AI",
    gate: "SOP Brain Fry",
    whenToUse: "Khi tạo quá nhiều app/tài liệu bằng AI và bắt đầu quên ngữ cảnh, mật khẩu hoặc việc đang làm.",
    howToUse: [
      "Đặt trần việc song song (WIP Cap 1–3 dự án/ngày).",
      "Bật Chế độ Đóng băng tạo mới (3–14 ngày) khi cần ngừng mở app mới để dọn dẹp.",
      "Mỗi khi dừng một app, ghi đủ 4 dòng: Tên app — Mục đích — Tham chiếu két sắt — Việc tiếp theo.",
      "Gắn trạng thái Lưu trữ cho app dùng thật và Trùng / Chờ xóa cho app bỏ dở; tải file NHAT_KY_CHOT_CA.md định kỳ.",
    ],
    output: "Sổ cái app tập trung, không còn “rừng app dang dở” hoặc mất tham chiếu đăng nhập.",
    target: "focus-sop",
  },
  {
    title: "Ghi chú & Công cụ",
    gate: "Thực hành hằng ngày",
    whenToUse: "Mỗi đầu ca (xếp việc), giữa ca (quét văn bản trước khi dán vào chat AI) và cuối ca (ghi chú `.md`).",
    howToUse: [
      "Dùng Bàn làm việc hôm nay để nhìn rõ đúng 1–3 slot đang mở, tạm dừng hoặc đưa việc từ hàng chờ vào slot trống.",
      "Dán đoạn log/code/ghi chú vào Công cụ quét & che bí mật trước khi gửi cho AI; sao chép bản sạch đã thay thế bằng [ĐÃ CHE BÍ MẬT].",
      "Quản lý ghi chú cá nhân với các mẫu có sẵn (+ Mẫu chốt ca 4 dòng, + Quy ước két sắt, + Mẫu dọn app tuần) và xuất file .md.",
      "Đi theo 6 bước của Checklist dọn dẹp kỳ đóng băng và đặt lại khi bắt đầu chu kỳ mới.",
    ],
    output: "Không lỡ dán khóa bí mật vào khung chat và giữ được mạch công việc liên tục.",
    target: "notes-tools",
  },
  {
    title: "Danh mục & Nhật ký",
    gate: "GATE 0 & Audit Trail",
    whenToUse: "Khi cần đăng ký mô hình mới, truy vết lịch sử thao tác hoặc sao lưu toàn bộ dữ liệu.",
    howToUse: [
      "Bấm Đăng ký mô hình mới để tạo hồ sơ kèm chủ sở hữu, người duyệt, cấp rủi ro và hash baseline.",
      "Tìm kiếm hoặc lọc Nhật ký kiểm toán theo mức INFO, WARNING, CRITICAL.",
      "Bấm Xuất JSON (sao lưu đầy đủ) hoặc Xuất Markdown (tóm tắt báo cáo) định kỳ.",
    ],
    output: "Bản sao lưu dữ liệu và bằng chứng truy vết toàn bộ quá trình làm việc.",
    target: "registry",
  },
];

const DAILY_ROUTINE = [
  {
    phase: "Đầu ca (2 phút)",
    detail: "Mở Ghi chú & Công cụ → kiểm tra đúng 1–3 Slot tập trung hôm nay. Nếu đang bật Đóng băng tạo mới thì không mở app mới.",
  },
  {
    phase: "Trong ca",
    detail: "Trước khi dán log hoặc cấu hình vào khung chat AI, chạy qua Công cụ quét & che bí mật. Chỉ lưu tham chiếu vị trí két sắt.",
  },
  {
    phase: "Khi thử nghiệm AI",
    detail: "Chạy kiểm thử ở Cổng 4, ghi nhận chú thích người kiểm thử độc lập, chuyển ca lỗi nặng sang điều tra Cổng 5 và cập nhật Safety Case.",
  },
  {
    phase: "Cuối ca (3 phút)",
    detail: "Điền nhật ký chốt ca 4 dòng cho app vừa dừng, chuyển trạng thái app trùng sang Chờ xóa, bấm Xuất Markdown hoặc JSON để sao lưu.",
  },
];

function buildGuideMarkdown(): string {
  return [
    "# HƯỚNG DẪN SỬ DỤNG — AI SAFETY & INTERPRETABILITY LAB",
    "",
    "Tài liệu hướng dẫn thực hành cho bộ công cụ nghiên cứu SOP an toàn AI, kiểm thử hành vi, giải mã cơ chế nội bộ và chống quá tải nhận thức (AI Brain Fry).",
    "",
    "## 1. Bắt đầu nhanh trong 5 phút",
    ...QUICK_START_STEPS.map((s) => `${s.step}. **${s.title}** — ${s.detail}`),
    "",
    "## 2. Hướng dẫn chi tiết từng phân hệ",
    ...MODULE_GUIDES.flatMap((m) => [
      `### ${m.title} (${m.gate})`,
      `- **Dùng khi:** ${m.whenToUse}`,
      ...m.howToUse.map((step) => `- ${step}`),
      `- **Kết quả:** ${m.output}`,
      "",
    ]),
    "## 3. Quy trình khuyến nghị hằng ngày",
    ...DAILY_ROUTINE.map((r) => `- **${r.phase}:** ${r.detail}`),
    "",
    "## 4. Lưu trữ dữ liệu & giới hạn quan trọng",
    "- Dữ liệu kiểm thử, sổ cái app, ghi chú và nhật ký được lưu cục bộ trên trình duyệt (`localStorage`). Nên định kỳ xuất file JSON/Markdown tại mục Danh mục & Nhật ký để sao lưu.",
    "- Các bài kiểm thử Cổng 4 và hồ sơ điều tra Cổng 5 chạy thật qua máy chủ (`gemini-helium`).",
    "- Bản đồ Attention Heatmap và công tắc tắt mạch (Ablation) ở tab mô phỏng là mô hình minh họa giáo dục để hiểu cơ chế — không phải trọng số nội bộ thật trích xuất từ Gemini.",
    "- Tuyệt đối không dán mật khẩu, API key hoặc mã PIN thật vào ghi chú, sổ cái hay khung chat; chỉ lưu tên tham chiếu vị trí trong trình quản lý mật khẩu.",
    "- Đánh giá tự động của AI không thay thế phê duyệt của con người (nguyên tắc phân tách nhiệm vụ P5).",
  ].join("\n");
}

export function UserGuideView({ onNavigate }: UserGuideViewProps) {
  function handleDownloadGuide() {
    downloadTextFile("HUONG_DAN_SU_DUNG_AI_SAFETY_LAB.md", buildGuideMarkdown(), "text/markdown");
  }

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <div className="text-xs font-mono text-slate-500">Tài liệu hướng dẫn · Cập nhật đầy đủ 8 phân hệ</div>
          <h1 className="text-2xl font-semibold text-slate-900 mt-1">Hướng dẫn sử dụng ứng dụng</h1>
          <p className="text-sm text-slate-600 mt-1 max-w-2xl">
            Tóm tắt cách dùng nhanh từ bước nghiên cứu SOP, thực thi kiểm thử AI, tìm hiểu cơ chế bên trong cho đến quy trình chống quá tải và chốt ca 4 dòng mỗi ngày.
          </p>
        </div>
        <button
          onClick={handleDownloadGuide}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          Tải hướng dẫn (.md)
        </button>
      </div>

      {/* Quick Start 4 Steps */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="border-b border-slate-200 pb-3">
          <h2 className="text-lg font-semibold text-slate-900">Bắt đầu nhanh trong 5 phút</h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {QUICK_START_STEPS.map((item) => (
            <div
              key={item.step}
              className="p-5 bg-slate-50 border border-slate-200 rounded-lg flex flex-col justify-between gap-4"
            >
              <div className="space-y-1.5">
                <div className="text-xs font-mono font-semibold text-blue-700 tabular-nums">
                  Bước {item.step}
                </div>
                <h3 className="text-base font-semibold text-slate-900">{item.title}</h3>
                <p className="text-sm text-slate-600 leading-relaxed">{item.detail}</p>
              </div>
              <div>
                <button
                  onClick={() => onNavigate(item.target)}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700 hover:underline cursor-pointer"
                >
                  {item.cta}
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Daily Routine */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="border-b border-slate-200 pb-3">
          <h2 className="text-lg font-semibold text-slate-900">Quy trình thực hành khuyến nghị hằng ngày</h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 border border-slate-200 rounded-lg divide-y md:divide-y-0 md:divide-x divide-slate-200 overflow-hidden bg-slate-50/50">
          {DAILY_ROUTINE.map((r, i) => (
            <div key={r.phase} className="p-4 space-y-1.5">
              <div className="text-xs font-mono text-slate-500 tabular-nums">0{i + 1} · {r.phase}</div>
              <p className="text-sm text-slate-700 leading-relaxed">{r.detail}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Module-by-Module Guide */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="border-b border-slate-200 pb-3">
          <h2 className="text-lg font-semibold text-slate-900">Hướng dẫn chi tiết từng phân hệ</h2>
        </div>

        <div className="divide-y divide-slate-200">
          {MODULE_GUIDES.map((mod) => (
            <div key={mod.title} className="py-5 first:pt-1 last:pb-1 grid grid-cols-1 lg:grid-cols-12 gap-4">
              <div className="lg:col-span-4 space-y-1.5">
                <div className="text-xs font-mono text-slate-500">{mod.gate}</div>
                <h3 className="text-base font-semibold text-slate-900">{mod.title}</h3>
                <p className="text-xs text-slate-600 leading-relaxed">{mod.whenToUse}</p>
                <button
                  onClick={() => onNavigate(mod.target)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:underline pt-1 cursor-pointer"
                >
                  Đi tới phân hệ
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="lg:col-span-8 space-y-3">
                <ul className="space-y-1.5">
                  {mod.howToUse.map((line, idx) => (
                    <li key={idx} className="flex items-start gap-2 text-sm text-slate-700">
                      <CheckCircle2 className="w-4 h-4 text-blue-700 shrink-0 mt-0.5" />
                      <span>{line}</span>
                    </li>
                  ))}
                </ul>
                <div className="text-xs text-slate-500 pt-1">
                  <strong className="text-slate-700">Kết quả đầu ra: </strong>
                  {mod.output}
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Honest Scope & Safety Notes */}
      <section className="bg-amber-50/70 border border-amber-200 rounded-xl p-6 space-y-3">
        <div className="flex items-center gap-2 text-sm font-semibold text-amber-950">
          <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
          Lưu ý quan trọng về dữ liệu, bảo mật và giới hạn
        </div>
        <ul className="space-y-2 text-sm text-amber-950/90 list-disc list-inside leading-relaxed">
          <li>
            <strong>Lưu trữ cục bộ:</strong> Toàn bộ lịch sử kiểm thử, hồ sơ giải mã, sổ cái app, ghi chú và nhật ký kiểm toán được lưu ngay trong trình duyệt của bạn (<span className="font-mono text-xs">localStorage</span>). Nếu đổi thiết bị hoặc xóa dữ liệu trình duyệt, hãy nhớ xuất bản sao lưu JSON/Markdown tại mục <strong>Danh mục &amp; Nhật ký</strong>.
          </li>
          <li>
            <strong>Dữ liệu thật vs mô phỏng:</strong> Các bài chạy ở <strong>Kiểm thử thực thi</strong> và lập hồ sơ ở tab <strong>Hồ sơ giả thuyết Cổng 5</strong> gọi mô hình thật qua máy chủ. Bản đồ Attention và nút tắt mạch (ablation) trong phòng mô phỏng là mô hình trực quan hóa giáo dục, không phải trọng số nội bộ thật của Gemini.
          </li>
          <li>
            <strong>Tách biệt bí mật:</strong> Tuyệt đối không nhập mật khẩu thật, API key hoặc mã PIN vào ô ghi chú hay khung chat; chỉ lưu tên tham chiếu vị trí trong trình quản lý mật khẩu và luôn chạy <strong>Quét &amp; che bí mật</strong> trước khi chia sẻ log.
          </li>
          <li>
            <strong>Phân tách nhiệm vụ:</strong> Đánh giá tự động của AI chỉ hỗ trợ sàng lọc; mọi quyết định GO/NO-GO và thay đổi R&amp;D quan trọng phải có con người độc lập kiểm tra và phê duyệt.
          </li>
        </ul>
      </section>
    </div>
  );
}
