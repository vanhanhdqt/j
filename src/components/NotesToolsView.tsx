import { useState } from "react";
import {
  AlertTriangle,
  Archive,
  Check,
  CheckCircle2,
  Copy,
  Download,
  FileText,
  Lock,
  PauseCircle,
  Pin,
  Plus,
  RotateCcw,
  Search,
  ShieldAlert,
  Trash2,
} from "lucide-react";
import type {
  AppLedgerItem,
  AppLedgerStatus,
  FocusSopState,
  PersonalNoteItem,
} from "../types";
import { downloadTextFile, formatTimeVi, makeId } from "../utils/storage";

interface NotesToolsViewProps {
  notes: PersonalNoteItem[];
  onAddNote: (note: PersonalNoteItem) => void;
  onUpdateNote: (note: PersonalNoteItem) => void;
  onDeleteNote: (id: string) => void;
  ledgerItems: AppLedgerItem[];
  onUpdateLedgerStatus: (id: string, status: AppLedgerStatus) => void;
  focusState: FocusSopState;
  onUpdateFocusState: (next: FocusSopState) => void;
  onLogAudit: (action: string, details: string, severity: "INFO" | "WARNING" | "CRITICAL") => void;
}

const FREEZE_CLEANUP_TASKS = [
  { id: "cl_1", label: "Liệt kê toàn bộ app và tab AI đang mở dở vào Sổ cái tập trung" },
  { id: "cl_2", label: "Đánh dấu mọi app trùng chức năng hoặc thử nghiệm bỏ dở sang “Trùng / Chờ xóa”" },
  { id: "cl_3", label: "Quét và di chuyển mọi mật khẩu, API key, mã PIN ra khỏi chat sang trình quản lý mật khẩu" },
  { id: "cl_4", label: "Ghi đủ nhật ký chốt ca 4 dòng cho mọi app muốn giữ lại" },
  { id: "cl_5", label: "Chỉ giữ lại 1–3 app thật sự đang dùng trong Slot tập trung (WIP Cap)" },
  { id: "cl_6", label: "Xuất 1 file tổng hợp .md lưu trữ trước khi kết thúc kỳ đóng băng" },
];

const SECRET_RULES: { label: string; regex: RegExp }[] = [
  { label: "Google/Gemini API Key", regex: /AIza[0-9A-Za-z\-_]{16,}/g },
  { label: "API Key (sk-...)", regex: /\bsk-[0-9A-Za-z\-_]{16,}/g },
  { label: "GitHub Token (ghp_...)", regex: /\bghp_[0-9A-Za-z]{20,}/g },
  { label: "Slack Token (xox...)", regex: /\bxox[baprs]-[0-9A-Za-z\-]{10,}/g },
  { label: "Bearer Token", regex: /Bearer\s+[0-9A-Za-z\-._~+/]+=*/gi },
  { label: "Mật khẩu / Key gán trực tiếp", regex: /(password|passwd|api[_-]?key|secret|token|mật\s*khẩu)\s*[:=]\s*[^\s,;]+/gi },
  { label: "Mã PIN 4–8 số", regex: /(pin|mã\s*pin)\s*[:=]\s*\d{4,8}\b/gi },
];

function analyzeSecrets(text: string): {
  totalMatches: number;
  summary: { label: string; count: number }[];
  redacted: string;
} {
  let redacted = text;
  const summary: { label: string; count: number }[] = [];
  let totalMatches = 0;

  for (const rule of SECRET_RULES) {
    const matches = redacted.match(rule.regex);
    if (matches && matches.length > 0) {
      summary.push({ label: rule.label, count: matches.length });
      totalMatches += matches.length;
      redacted = redacted.replace(rule.regex, "[ĐÃ CHE BÍ MẬT]");
    }
  }

  return { totalMatches, summary, redacted };
}

const NOTE_TEMPLATES: { id: string; label: string; title: string; category: PersonalNoteItem["category"]; body: string }[] = [
  {
    id: "tpl_4line",
    label: "Mẫu chốt ca 4 dòng",
    title: "Nhật ký chốt ca ngày mới",
    category: "Chốt ca",
    body: [
      "1. Tên app / tài liệu: ",
      "2. Mục đích cốt lõi: ",
      "3. Nơi lưu / mã đăng nhập (CHỈ ghi tham chiếu két sắt): ",
      "4. Việc làm tiếp theo (1 bước nhỏ): ",
    ].join("\n"),
  },
  {
    id: "tpl_vault",
    label: "Quy ước két sắt",
    title: "Quy ước tách két sắt khỏi xưởng làm",
    category: "Két sắt",
    body: [
      "- Không bao giờ dán mật khẩu, API key, mã PIN vào khung chat AI.",
      "- Quy tắc đặt tên mục trong trình quản lý mật khẩu: [AI] <Tên app> - <Môi trường>",
      "- Ví dụ tham chiếu hợp lệ: Bitwarden > AI Apps > Safety Lab",
      "- Mọi file khóa cục bộ đặt ngoài thư mục repo/chat.",
    ].join("\n"),
  },
  {
    id: "tpl_cleanup",
    label: "Mẫu dọn app tuần",
    title: "Kế hoạch dọn dẹp kỳ đóng băng",
    category: "Dọn dẹp",
    body: [
      "## App giữ lại (tối đa 1–3)",
      "- ",
      "",
      "## App lưu trữ (chỉ dùng khi cần)",
      "- ",
      "",
      "## App trùng / bỏ dở cần xóa",
      "- ",
    ].join("\n"),
  },
];

export function NotesToolsView({
  notes,
  onAddNote,
  onUpdateNote,
  onDeleteNote,
  ledgerItems,
  onUpdateLedgerStatus,
  focusState,
  onUpdateFocusState,
  onLogAudit,
}: NotesToolsViewProps) {
  // Active note editor
  const [selectedNoteId, setSelectedNoteId] = useState<string>(notes[0]?.id ?? "");
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<"ALL" | PersonalNoteItem["category"]>("ALL");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Secret Scrubber tool state
  const [rawSnippet, setRawSnippet] = useState("");
  const [scrubResult, setScrubResult] = useState<{
    totalMatches: number;
    summary: { label: string; count: number }[];
    redacted: string;
  } | null>(null);

  const selectedNote = notes.find((n) => n.id === selectedNoteId) ?? notes[0] ?? null;

  const filteredNotes = [...notes]
    .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt.localeCompare(a.updatedAt))
    .filter((n) => {
      const catOk = categoryFilter === "ALL" || n.category === categoryFilter;
      const q = searchQuery.trim().toLowerCase();
      const textOk =
        !q || n.title.toLowerCase().includes(q) || n.content.toLowerCase().includes(q);
      return catOk && textOk;
    });

  const activeLedger = ledgerItems.filter((i) => i.status === "ACTIVE");
  const pausedLedger = ledgerItems.filter((i) => i.status === "PAUSED");
  const noteHasSecret = selectedNote ? analyzeSecrets(selectedNote.content).totalMatches > 0 : false;

  const cleanupChecked = focusState.cleanupChecked ?? {};
  const cleanupDoneCount = FREEZE_CLEANUP_TASKS.filter((t) => cleanupChecked[t.id]).length;

  function handleCreateFromTemplate(tpl?: (typeof NOTE_TEMPLATES)[number]) {
    const newNote: PersonalNoteItem = {
      id: makeId("note"),
      title: tpl ? tpl.title : "Ghi chú mới",
      category: tpl ? tpl.category : "Ghi chú",
      content: tpl ? tpl.body : "",
      pinned: false,
      updatedAt: new Date().toISOString(),
    };
    onAddNote(newNote);
    setSelectedNoteId(newNote.id);
    onLogAudit("NOTE_CREATED", `Tạo ghi chú: ${newNote.title} (${newNote.category}).`, "INFO");
  }

  function handleInsertTemplateText(body: string) {
    if (!selectedNote) return;
    const nextContent = selectedNote.content.trim()
      ? `${selectedNote.content.trim()}\n\n${body}`
      : body;
    onUpdateNote({
      ...selectedNote,
      content: nextContent,
      updatedAt: new Date().toISOString(),
    });
  }

  function handleCopyText(text: string, key: string) {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedId(key);
    window.setTimeout(() => setCopiedId(null), 1800);
  }

  function handleExportAllNotesMd() {
    const today = new Date().toISOString().slice(0, 10);
    const lines = [
      `# GHI CHÚ & NHẬT KÝ CHỐT CA AI (${today})`,
      "",
      ...notes.map((n) =>
        [
          `## [${n.category}] ${n.title}${n.pinned ? " (Đã ghim)" : ""}`,
          `Cập nhật: ${formatTimeVi(n.updatedAt)}`,
          "",
          n.content || "(Trống)",
          "",
          "---",
          "",
        ].join("\n")
      ),
    ];
    downloadTextFile(`GHI_CHU_CHOT_CA_${today}.md`, lines.join("\n"), "text/markdown");
    onLogAudit("NOTES_EXPORTED", `Đã xuất ${notes.length} ghi chú ra Markdown.`, "INFO");
  }

  function handleRunScrub() {
    const res = analyzeSecrets(rawSnippet);
    setScrubResult(res);
    if (res.totalMatches > 0) {
      onLogAudit(
        "SECRET_SCRUBBER_DETECTED",
        `Đã phát hiện và che ${res.totalMatches} chuỗi nghi ngờ chứa khóa/mật khẩu.`,
        "WARNING"
      );
    }
  }

  function toggleCleanupTask(id: string) {
    onUpdateFocusState({
      ...focusState,
      cleanupChecked: {
        ...cleanupChecked,
        [id]: !cleanupChecked[id],
      },
    });
  }

  function resetCleanupTasks() {
    onUpdateFocusState({
      ...focusState,
      cleanupChecked: {},
    });
  }

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <div className="text-xs font-mono text-slate-500">
            Công cụ thực hành hằng ngày · WIP Slots · Quét bí mật · Ghi chú .md
          </div>
          <h1 className="text-2xl font-semibold text-slate-900 mt-1">
            Ghi chú &amp; bộ công cụ thực thi SOP
          </h1>
          <p className="text-sm text-slate-600 mt-1 max-w-2xl">
            Dùng trực tiếp 4 công cụ thực chiến: xếp slot tập trung 1–3 việc/ngày, quét che mật khẩu trước khi dán vào chat, sổ ghi chú chốt ca 4 dòng và checklist dọn dẹp kỳ đóng băng.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={() => handleCreateFromTemplate()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Ghi chú mới
          </button>
          <button
            onClick={handleExportAllNotesMd}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 whitespace-nowrap cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Xuất .md
          </button>
        </div>
      </div>

      {/* Tool 1: Daily Focus Slots (WIP Cap 1-3) */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              1. Bàn làm việc hôm nay (giới hạn {focusState.wipCap} việc song song)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Chỉ giữ đúng số app trong trần WIP để tránh chuyển ngữ cảnh liên tục.
            </p>
          </div>
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg shrink-0">
            {[1, 2, 3].map((cap) => (
              <button
                key={cap}
                onClick={() => onUpdateFocusState({ ...focusState, wipCap: cap })}
                className={`px-3 py-1 text-xs font-mono font-medium rounded-md cursor-pointer ${
                  focusState.wipCap === cap ? "bg-white text-slate-900 shadow-xs" : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Tối đa {cap}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {Array.from({ length: focusState.wipCap }).map((_, idx) => {
            const slotItem = activeLedger[idx];
            return (
              <div
                key={`slot-${idx}`}
                className={`p-4 rounded-lg border flex flex-col justify-between gap-3 min-h-[132px] ${
                  slotItem
                    ? "bg-blue-50/40 border-blue-200"
                    : "bg-slate-50 border-dashed border-slate-300"
                }`}
              >
                <div className="space-y-1">
                  <div className="text-xs font-mono text-slate-500">Slot {idx + 1}</div>
                  {slotItem ? (
                    <>
                      <div className="text-sm font-semibold text-slate-900">{slotItem.name}</div>
                      <p className="text-xs text-slate-600 line-clamp-2">{slotItem.nextStep}</p>
                    </>
                  ) : (
                    <div className="text-sm text-slate-500 pt-2">
                      Còn trống — ưu tiên hoàn thiện việc cũ trước khi mở thêm.
                    </div>
                  )}
                </div>

                {slotItem && (
                  <div className="flex items-center gap-2 pt-1">
                    <button
                      onClick={() => onUpdateLedgerStatus(slotItem.id, "PAUSED")}
                      className="inline-flex items-center gap-1 text-xs text-slate-700 hover:text-slate-900 font-medium cursor-pointer"
                    >
                      <PauseCircle className="w-3.5 h-3.5" /> Tạm dừng
                    </button>
                    <span className="text-slate-300" aria-hidden="true">·</span>
                    <button
                      onClick={() => onUpdateLedgerStatus(slotItem.id, "ARCHIVED")}
                      className="inline-flex items-center gap-1 text-xs text-blue-700 hover:underline font-medium cursor-pointer"
                    >
                      <Archive className="w-3.5 h-3.5" /> Lưu trữ
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {activeLedger.length < focusState.wipCap && pausedLedger.length > 0 && (
          <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center gap-2 text-xs">
            <span className="text-slate-500">Đưa vào slot trống từ hàng chờ:</span>
            {pausedLedger.slice(0, 4).map((p) => (
              <button
                key={p.id}
                onClick={() => onUpdateLedgerStatus(p.id, "ACTIVE")}
                className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-md font-medium cursor-pointer"
              >
                + {p.name}
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Tool 2: Secret Scrubber (Vault Separation) */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
              <Lock className="w-4 h-4 text-blue-700" />
              2. Công cụ quét &amp; che bí mật (Tách “két sắt” khỏi khung chat)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Dán đoạn văn bản/log trước khi gửi cho AI để phát hiện và tự động che API key, mật khẩu, token hoặc mã PIN ngay tại trình duyệt (không gửi đi đâu).
            </p>
          </div>
          <button
            onClick={handleRunScrub}
            className="px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Quét &amp; che bí mật
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-600">Nội dung kiểm tra trước khi dán vào AI</label>
            <textarea
              rows={5}
              value={rawSnippet}
              onChange={(e) => setRawSnippet(e.target.value)}
              placeholder="Ví dụ: Cấu hình chạy thử với password=abc12345 hoặc API_KEY=sk-1234567890abcdef12345..."
              className="w-full px-3 py-2.5 text-sm font-mono bg-slate-50 border border-slate-300 rounded-lg text-slate-900 leading-relaxed"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-slate-600">Bản đã làm sạch</span>
              {scrubResult && (
                <button
                  onClick={() => handleCopyText(scrubResult.redacted, "scrub")}
                  className="inline-flex items-center gap-1 text-blue-700 hover:underline font-medium cursor-pointer"
                >
                  {copiedId === "scrub" ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedId === "scrub" ? "Đã sao chép" : "Sao chép bản sạch"}
                </button>
              )}
            </div>
            <div className="p-3 min-h-[124px] bg-slate-50 border border-slate-200 rounded-lg text-sm font-mono text-slate-800 whitespace-pre-wrap leading-relaxed">
              {!scrubResult ? (
                <span className="text-slate-400">
                  Kết quả kiểm tra cục bộ sẽ hiển thị tại đây sau khi bấm “Quét &amp; che bí mật”.
                </span>
              ) : (
                scrubResult.redacted || "(Trống)"
              )}
            </div>
          </div>
        </div>

        {scrubResult && (
          <div
            className={`p-3 rounded-lg border text-xs flex items-start gap-2 ${
              scrubResult.totalMatches > 0
                ? "bg-amber-50 border-amber-200 text-amber-900"
                : "bg-emerald-50 border-emerald-200 text-emerald-900"
            }`}
          >
            {scrubResult.totalMatches > 0 ? (
              <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
            )}
            <div>
              {scrubResult.totalMatches > 0 ? (
                <span>
                  Đã phát hiện và che <strong>{scrubResult.totalMatches}</strong> chuỗi nhạy cảm:{" "}
                  {scrubResult.summary.map((s) => `${s.label} (${s.count})`).join(" · ")}. Hãy chuyển bản gốc vào trình quản lý mật khẩu ngay.
                </span>
              ) : (
                <span>Không phát hiện mẫu mật khẩu, token hoặc mã PIN rõ ràng trong đoạn văn bản này.</span>
              )}
            </div>
          </div>
        )}
      </section>

      {/* Tool 3: Persistent Notes & Shift-Handoff Templates */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-200 pb-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              3. Sổ ghi chú cá nhân &amp; mẫu nhật ký chốt ca 4 dòng
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Tự động lưu trên trình duyệt. Có cảnh báo ngay nếu vô tình gõ chuỗi giống khóa bí mật.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {NOTE_TEMPLATES.map((tpl) => (
              <button
                key={tpl.id}
                onClick={() => handleCreateFromTemplate(tpl)}
                className="px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg whitespace-nowrap cursor-pointer"
              >
                + {tpl.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Note List */}
          <div className="lg:col-span-4 space-y-3">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Tìm ghi chú..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg"
              />
            </div>

            <div className="flex flex-wrap gap-1 p-1 bg-slate-100 rounded-lg">
              {(["ALL", "Chốt ca", "Két sắt", "Dọn dẹp", "Ghi chú"] as const).map((cat) => (
                <button
                  key={cat}
                  onClick={() => setCategoryFilter(cat)}
                  className={`px-2 py-1 text-[11px] font-medium rounded whitespace-nowrap cursor-pointer ${
                    categoryFilter === cat ? "bg-white text-slate-900 shadow-xs" : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {cat === "ALL" ? "Tất cả" : cat}
                </button>
              ))}
            </div>

            <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg max-h-[360px] overflow-y-auto">
              {filteredNotes.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-500">Chưa có ghi chú phù hợp.</div>
              ) : (
                filteredNotes.map((n) => (
                  <button
                    key={n.id}
                    onClick={() => setSelectedNoteId(n.id)}
                    className={`w-full text-left px-3.5 py-3 space-y-1 cursor-pointer transition-colors ${
                      selectedNote?.id === n.id ? "bg-blue-50" : "hover:bg-slate-50"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-slate-500">
                      <span>{n.category}</span>
                      {n.pinned && <Pin className="w-3 h-3 text-blue-700" />}
                    </div>
                    <div className="text-sm font-medium text-slate-900 truncate">{n.title || "Chưa đặt tên"}</div>
                  </button>
                ))
              )}
            </div>
          </div>

          {/* Note Editor */}
          <div className="lg:col-span-8 space-y-3">
            {!selectedNote ? (
              <div className="py-16 text-center border border-dashed border-slate-200 rounded-lg space-y-2">
                <FileText className="w-8 h-8 text-slate-300 mx-auto" />
                <div className="text-sm font-medium text-slate-700">Chưa chọn ghi chú</div>
                <button
                  onClick={() => handleCreateFromTemplate(NOTE_TEMPLATES[0])}
                  className="text-xs font-medium text-blue-700 hover:underline cursor-pointer"
                >
                  Tạo ghi chú chốt ca 4 dòng đầu tiên
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={selectedNote.title}
                    onChange={(e) =>
                      onUpdateNote({
                        ...selectedNote,
                        title: e.target.value,
                        updatedAt: new Date().toISOString(),
                      })
                    }
                    className="flex-1 min-w-[200px] px-3 py-2 text-base font-semibold text-slate-900 bg-white border border-slate-300 rounded-lg"
                  />
                  <select
                    value={selectedNote.category}
                    onChange={(e) =>
                      onUpdateNote({
                        ...selectedNote,
                        category: e.target.value as PersonalNoteItem["category"],
                        updatedAt: new Date().toISOString(),
                      })
                    }
                    className="px-2.5 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                  >
                    <option value="Chốt ca">Chốt ca</option>
                    <option value="Két sắt">Két sắt</option>
                    <option value="Dọn dẹp">Dọn dẹp</option>
                    <option value="Ghi chú">Ghi chú</option>
                  </select>
                  <button
                    onClick={() =>
                      onUpdateNote({
                        ...selectedNote,
                        pinned: !selectedNote.pinned,
                        updatedAt: new Date().toISOString(),
                      })
                    }
                    className={`p-2 rounded-lg border cursor-pointer ${
                      selectedNote.pinned
                        ? "bg-blue-50 border-blue-300 text-blue-700"
                        : "bg-white border-slate-300 text-slate-600 hover:bg-slate-50"
                    }`}
                    title="Ghim ghi chú"
                    aria-label="Ghim ghi chú"
                  >
                    <Pin className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => handleCopyText(`# ${selectedNote.title}\n\n${selectedNote.content}`, selectedNote.id)}
                    className="p-2 rounded-lg border border-slate-300 bg-white text-slate-600 hover:bg-slate-50 cursor-pointer"
                    title="Sao chép ghi chú"
                    aria-label="Sao chép ghi chú"
                  >
                    {copiedId === selectedNote.id ? (
                      <Check className="w-4 h-4 text-emerald-700" />
                    ) : (
                      <Copy className="w-4 h-4" />
                    )}
                  </button>
                  <button
                    onClick={() => {
                      onDeleteNote(selectedNote.id);
                      setSelectedNoteId("");
                    }}
                    className="p-2 rounded-lg border border-slate-300 bg-white text-rose-600 hover:bg-rose-50 cursor-pointer"
                    title="Xóa ghi chú"
                    aria-label="Xóa ghi chú"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                {noteHasSecret && (
                  <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-800 flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 text-rose-700 shrink-0 mt-0.5" />
                    <span>
                      Cảnh báo: Ghi chú này chứa chuỗi nghi là mật khẩu hoặc API key thật. Hãy chuyển khóa sang trình quản lý mật khẩu và dùng công cụ Quét &amp; che bí mật ở trên.
                    </span>
                  </div>
                )}

                <textarea
                  rows={10}
                  value={selectedNote.content}
                  onChange={(e) =>
                    onUpdateNote({
                      ...selectedNote,
                      content: e.target.value,
                      updatedAt: new Date().toISOString(),
                    })
                  }
                  placeholder="Viết ghi chú chốt ca, danh sách app cần xóa hoặc quy ước lưu khóa..."
                  className="w-full p-4 text-sm bg-slate-50 border border-slate-300 rounded-lg text-slate-900 leading-relaxed font-mono"
                />

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                  <div className="flex flex-wrap items-center gap-2">
                    <span>Chèn nhanh:</span>
                    {NOTE_TEMPLATES.map((tpl) => (
                      <button
                        key={`ins-${tpl.id}`}
                        onClick={() => handleInsertTemplateText(tpl.body)}
                        className="text-blue-700 hover:underline cursor-pointer"
                      >
                        {tpl.label}
                      </button>
                    ))}
                  </div>
                  <span className="font-mono tabular-nums">
                    Cập nhật: {formatTimeVi(selectedNote.updatedAt)}
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Tool 4: Freeze Period Cleanup Checklist */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              4. Checklist dọn dẹp kỳ đóng băng tạo mới
            </h2>
            <p className="text-xs text-slate-500 mt-0.5 font-mono tabular-nums">
              Tiến độ: {cleanupDoneCount} / {FREEZE_CLEANUP_TASKS.length} bước hoàn tất
            </p>
          </div>
          {cleanupDoneCount > 0 && (
            <button
              onClick={resetCleanupTasks}
              className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:underline cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Đặt lại chu kỳ mới
            </button>
          )}
        </div>

        <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
          <div
            className="h-full bg-blue-700 transition-all duration-200"
            style={{ width: `${Math.round((cleanupDoneCount / FREEZE_CLEANUP_TASKS.length) * 100)}%` }}
          />
        </div>

        <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
          {FREEZE_CLEANUP_TASKS.map((task) => {
            const done = Boolean(cleanupChecked[task.id]);
            return (
              <label
                key={task.id}
                className="flex items-start gap-3 px-4 py-3 text-sm hover:bg-slate-50 cursor-pointer"
              >
                <input
                  type="checkbox"
                  checked={done}
                  onChange={() => toggleCleanupTask(task.id)}
                  className="mt-1 accent-blue-700"
                />
                <span className={done ? "line-through text-slate-400" : "text-slate-800"}>
                  {task.label}
                </span>
              </label>
            );
          })}
        </div>
      </section>
    </div>
  );
}
