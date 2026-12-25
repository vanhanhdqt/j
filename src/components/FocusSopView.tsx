import { useState } from "react";
import {
  AlertTriangle,
  Archive,
  Check,
  Copy,
  Download,
  Lock,
  Plus,
  Snowflake,
  Trash2,
} from "lucide-react";
import {
  COGNITIVE_OVERLOAD_PHENOMENA,
  COGNITIVE_SOP_RULES,
  MEMORY_LOSS_CAUSES,
} from "../data/sopData";
import type { AppLedgerItem, AppLedgerStatus, FocusSopState } from "../types";
import { downloadTextFile, formatTimeVi, makeId } from "../utils/storage";

interface FocusSopViewProps {
  items: AppLedgerItem[];
  onAddItem: (item: AppLedgerItem) => void;
  onUpdateStatus: (id: string, status: AppLedgerStatus) => void;
  onDeleteItem: (id: string) => void;
  focusState: FocusSopState;
  onUpdateFocusState: (next: FocusSopState) => void;
  onLogAudit: (action: string, details: string, severity: "INFO" | "WARNING" | "CRITICAL") => void;
}

const STATUS_LABELS: Record<AppLedgerStatus, string> = {
  ACTIVE: "Đang làm",
  PAUSED: "Tạm dừng",
  ARCHIVED: "Lưu trữ",
  DUPLICATE: "Trùng / Chờ xóa",
};

const SECRET_PATTERNS: RegExp[] = [
  /AIza[0-9A-Za-z\-_]{16,}/,
  /sk-[0-9A-Za-z\-_]{16,}/,
  /ghp_[0-9A-Za-z]{20,}/,
  /xox[baprs]-[0-9A-Za-z\-]{10,}/,
  /(password|passwd|api[_-]?key|secret|token|mật\s*khẩu)\s*[:=]\s*[^\s]{4,}/i,
];

function detectRawSecret(value: string): boolean {
  return SECRET_PATTERNS.some((re) => re.test(value));
}

function formatItem4Lines(item: AppLedgerItem): string {
  return [
    `- **Tên app:** ${item.name} (${STATUS_LABELS[item.status]})`,
    `  - **Mục đích:** ${item.purpose}`,
    `  - **Nơi lưu / mã đăng nhập (tham chiếu):** ${item.vaultRef}`,
    `  - **Việc làm tiếp theo:** ${item.nextStep}`,
  ].join("\n");
}

export function FocusSopView({
  items,
  onAddItem,
  onUpdateStatus,
  onDeleteItem,
  focusState,
  onUpdateFocusState,
  onLogAudit,
}: FocusSopViewProps) {
  const [name, setName] = useState("");
  const [purpose, setPurpose] = useState("");
  const [vaultRef, setVaultRef] = useState("");
  const [nextStep, setNextStep] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | AppLedgerStatus>("ALL");
  const [formError, setFormError] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [breakFreezeConfirmed, setBreakFreezeConfirmed] = useState(false);

  const activeItems = items.filter((i) => i.status === "ACTIVE");
  const duplicateCount = items.filter((i) => i.status === "DUPLICATE").length;
  const archivedCount = items.filter((i) => i.status === "ARCHIVED").length;
  const overWipCap = activeItems.length > focusState.wipCap;
  const atWipCap = activeItems.length >= focusState.wipCap;

  const secretWarning = detectRawSecret(vaultRef) || detectRawSecret(purpose) || detectRawSecret(nextStep);

  const freezeRemainingDays = (() => {
    if (!focusState.freezeActive || !focusState.freezeStartedAt) return 0;
    const elapsedMs = Date.now() - new Date(focusState.freezeStartedAt).getTime();
    const elapsedDays = Math.floor(elapsedMs / (1000 * 60 * 60 * 24));
    return Math.max(0, focusState.freezeDays - elapsedDays);
  })();

  const filteredItems =
    statusFilter === "ALL" ? items : items.filter((item) => item.status === statusFilter);

  function handleToggleFreeze() {
    if (focusState.freezeActive) {
      onUpdateFocusState({
        ...focusState,
        freezeActive: false,
        freezeStartedAt: null,
      });
      setBreakFreezeConfirmed(false);
      onLogAudit("FREEZE_MODE_DISABLED", "Đã kết thúc kỳ đóng băng tạo app mới.", "INFO");
    } else {
      const now = new Date().toISOString();
      onUpdateFocusState({
        ...focusState,
        freezeActive: true,
        freezeStartedAt: now,
      });
      setBreakFreezeConfirmed(false);
      onLogAudit(
        "FREEZE_MODE_ENABLED",
        `Kích hoạt chế độ đóng băng tạo mới trong ${focusState.freezeDays} ngày để dọn dẹp và chốt app cũ.`,
        "WARNING"
      );
    }
  }

  function handleSubmit() {
    if (!name.trim() || !purpose.trim() || !vaultRef.trim() || !nextStep.trim()) {
      setFormError("Vui lòng điền đủ cả 4 dòng nhật ký chốt ca (Tên app, Mục đích, Tham chiếu két sắt, Việc tiếp theo).");
      return;
    }
    if (secretWarning) {
      setFormError("Phát hiện chuỗi giống mật khẩu hoặc API key thật. Vui lòng thay bằng tên tham chiếu két sắt (không lưu khóa trực tiếp).");
      return;
    }
    if (focusState.freezeActive && !breakFreezeConfirmed) {
      setFormError("Đang trong kỳ đóng băng tạo mới. Hãy ưu tiên dọn dẹp/lưu trữ app cũ hoặc tích xác nhận ngoại lệ nếu thật sự cần thêm.");
      return;
    }

    const willBeActive = !atWipCap;
    const item: AppLedgerItem = {
      id: makeId("led"),
      name: name.trim(),
      purpose: purpose.trim(),
      vaultRef: vaultRef.trim(),
      nextStep: nextStep.trim(),
      status: willBeActive ? "ACTIVE" : "PAUSED",
      updatedAt: new Date().toISOString(),
    };

    onAddItem(item);
    onLogAudit(
      willBeActive ? "APP_LEDGER_ADDED" : "APP_LEDGER_QUEUED_WIP_CAP",
      `${item.name} (${STATUS_LABELS[item.status]}).`,
      focusState.freezeActive ? "WARNING" : "INFO"
    );

    setName("");
    setPurpose("");
    setVaultRef("");
    setNextStep("");
    setBreakFreezeConfirmed(false);
    setFormError(
      willBeActive
        ? null
        : `Đã lưu "${item.name}" ở trạng thái Tạm dừng vì bạn đang đạt trần ${focusState.wipCap} việc song song.`
    );
  }

  function copyShiftHandoff(targetItems: AppLedgerItem[], key: string) {
    const today = new Date().toLocaleDateString("vi-VN");
    const text = [
      `# Nhật ký chốt ca AI (${today})`,
      `Trần WIP: ${activeItems.length}/${focusState.wipCap} đang chạy · Đóng băng tạo mới: ${focusState.freezeActive ? "Đang bật" : "Tắt"}`,
      "",
      ...targetItems.map(formatItem4Lines),
    ].join("\n");
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey(null), 1800);
  }

  function handleExportHandoffMd() {
    const today = new Date().toISOString().slice(0, 10);
    const lines = [
      `# NHẬT KÝ CHỐT CA APP & TÀI LIỆU AI (${today})`,
      "",
      `- Số việc đang chạy (Active): ${activeItems.length} / ${focusState.wipCap}`,
      `- Đóng băng tạo mới: ${focusState.freezeActive ? `Bật (còn ${freezeRemainingDays} ngày)` : "Tắt"}`,
      `- Lưu trữ: ${archivedCount} · Chờ dọn/trùng: ${duplicateCount}`,
      "",
      "## Danh sách 4 dòng chuẩn SOP",
      ...items.map(formatItem4Lines),
      "",
      "> Nhắc nhở: Chỉ lưu tham chiếu vị trí két sắt, tuyệt đối không lưu mật khẩu hay API key thật trong file này.",
    ];
    downloadTextFile(`NHAT_KY_CHOT_CA_${today}.md`, lines.join("\n"), "text/markdown");
    onLogAudit("SHIFT_HANDOFF_EXPORTED", `Đã xuất file NHAT_KY_CHOT_CA_${today}.md (${items.length} mục).`, "INFO");
  }

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <div className="text-xs font-mono text-slate-500">
            SOP Chống quá tải AI · Brain Fry · Vibe Coding Fatigue
          </div>
          <h1 className="text-2xl font-semibold text-slate-900 mt-1">
            Chống quên, giữ ngữ cảnh &amp; sổ cái app tập trung
          </h1>
          <p className="text-sm text-slate-600 mt-1 max-w-2xl">
            Giới hạn số việc song song, tách két sắt khỏi khung chat, bắt buộc nhật ký chốt ca 4 dòng và chế độ đóng băng tạo mới để dọn rừng app dang dở.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={() => copyShiftHandoff(items, "all")}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 whitespace-nowrap cursor-pointer"
          >
            {copiedKey === "all" ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
            {copiedKey === "all" ? "Đã sao chép" : "Sao chép chốt ca"}
          </button>
          <button
            onClick={handleExportHandoffMd}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 whitespace-nowrap cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Tải nhật ký .md
          </button>
        </div>
      </div>

      {/* Live SOP Controls: WIP Cap + Freeze Mode */}
      <section className="grid grid-cols-1 md:grid-cols-3 border border-slate-200 bg-white rounded-xl divide-y md:divide-y-0 md:divide-x divide-slate-200 overflow-hidden">
        {/* WIP Cap Control */}
        <div className="p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div className="text-xs font-medium text-slate-500">Trần việc song song (WIP Cap)</div>
            <div className="flex items-center gap-1 p-0.5 bg-slate-100 rounded-md">
              {[1, 2, 3].map((cap) => (
                <button
                  key={cap}
                  onClick={() => {
                    onUpdateFocusState({ ...focusState, wipCap: cap });
                    onLogAudit("WIP_CAP_UPDATED", `Đặt trần việc song song tối đa: ${cap} dự án.`, "INFO");
                  }}
                  className={`px-2 py-0.5 text-xs font-mono font-medium rounded cursor-pointer ${
                    focusState.wipCap === cap ? "bg-white text-slate-900 shadow-xs" : "text-slate-500 hover:text-slate-900"
                  }`}
                >
                  {cap}
                </button>
              ))}
            </div>
          </div>
          <div className={`text-2xl font-semibold font-mono tabular-nums ${overWipCap ? "text-rose-700" : "text-slate-900"}`}>
            {activeItems.length} / {focusState.wipCap}{" "}
            <span className="text-xs font-normal text-slate-500">app đang làm</span>
          </div>
          <div className="text-xs text-slate-600">
            {overWipCap
              ? "▲ Đang vượt trần WIP — tạm dừng hoặc lưu trữ bớt để giảm chuyển ngữ cảnh."
              : atWipCap
              ? "Đã chạm trần trong ngày. App thêm mới sẽ tự vào trạng thái Tạm dừng."
              : "Còn dung lượng tập trung. Chỉ mở thêm nếu thực sự cần thiết."}
          </div>
        </div>

        {/* Freeze Mode Control */}
        <div className="p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="text-xs font-medium text-slate-500">Đóng băng tạo mới</div>
            <select
              value={focusState.freezeDays}
              disabled={focusState.freezeActive}
              onChange={(e) =>
                onUpdateFocusState({ ...focusState, freezeDays: Number(e.target.value) || 7 })
              }
              className="px-2 py-0.5 text-xs font-mono bg-slate-50 border border-slate-300 rounded disabled:opacity-60"
            >
              <option value={3}>3 ngày</option>
              <option value={5}>5 ngày</option>
              <option value={7}>7 ngày</option>
              <option value={14}>14 ngày</option>
            </select>
          </div>
          <div className="flex items-center justify-between gap-3">
            <div
              className={`text-xl font-semibold font-mono tabular-nums flex items-center gap-2 ${
                focusState.freezeActive ? "text-blue-700" : "text-slate-800"
              }`}
            >
              <Snowflake className="w-5 h-5" />
              {focusState.freezeActive ? `Còn ${freezeRemainingDays} ngày` : "Đang mở"}
            </div>
            <button
              onClick={handleToggleFreeze}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                focusState.freezeActive
                  ? "bg-white border-slate-300 text-slate-700 hover:bg-slate-50"
                  : "bg-blue-700 border-blue-700 text-white hover:bg-blue-800"
              }`}
            >
              {focusState.freezeActive ? "Kết thúc" : "Bật đóng băng"}
            </button>
          </div>
          <div className="text-xs text-slate-600">
            Khi bật: chỉ dọn dẹp, xóa app trùng, lưu trữ và hoàn thiện app đang có.
          </div>
        </div>

        {/* Cleanup Status */}
        <div className="p-5 space-y-3">
          <div className="text-xs font-medium text-slate-500">Tình trạng sổ cái app</div>
          <div className="text-2xl font-semibold font-mono tabular-nums text-slate-900">
            {items.length}{" "}
            <span className="text-xs font-normal text-slate-500">mục đã ghi</span>
          </div>
          <div className="text-xs text-slate-600 font-mono tabular-nums">
            Lưu trữ: {archivedCount} · Chờ dọn / trùng: {duplicateCount}
          </div>
        </div>
      </section>

      {/* Main Split: 4-Line Shift Handoff Logger + Central App Ledger */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* 4-Line Logger */}
        <section className="xl:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Ghi nhật ký chốt ca (đúng 4 dòng)</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Bắt buộc điền trước khi đóng tab để ngày hôm sau không phải “khảo cổ” lại từ đầu.
            </p>
          </div>

          <div className="space-y-3">
            <div className="space-y-1">
              <label className="block text-xs font-medium text-slate-700">1. Tên app / tài liệu</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ví dụ: Công cụ đối chiếu hóa đơn PDF"
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-900"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-medium text-slate-700">2. Mục đích cốt lõi</label>
              <textarea
                rows={2}
                value={purpose}
                onChange={(e) => setPurpose(e.target.value)}
                placeholder="App này giải quyết đúng 1 bài toán gì?"
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 leading-relaxed"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-medium text-slate-700 flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 text-slate-500" />
                3. Nơi lưu / mã đăng nhập (CHỈ ghi tham chiếu)
              </label>
              <input
                type="text"
                value={vaultRef}
                onChange={(e) => setVaultRef(e.target.value)}
                placeholder="Ví dụ: Bitwarden > AI Apps > Invoice Tool (không dán khóa thật)"
                className={`w-full px-3 py-2 text-sm bg-white border rounded-lg text-slate-900 ${
                  secretWarning ? "border-rose-500 bg-rose-50/40" : "border-slate-300"
                }`}
              />
              {secretWarning && (
                <div className="flex items-start gap-1.5 text-xs text-rose-700 pt-1">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  <span>Phát hiện chuỗi giống mật khẩu/API key thật. Hãy xóa ngay và chỉ ghi tên mục trong trình quản lý mật khẩu.</span>
                </div>
              )}
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-medium text-slate-700">4. Việc làm tiếp theo (1 bước cụ thể)</label>
              <input
                type="text"
                value={nextStep}
                onChange={(e) => setNextStep(e.target.value)}
                placeholder="Ví dụ: Test 3 file scan mờ rồi quyết định giữ hay xóa"
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-900"
              />
            </div>

            {focusState.freezeActive && (
              <label className="flex items-start gap-2 p-3 bg-blue-50 border border-blue-200 rounded-lg text-xs text-blue-900 cursor-pointer">
                <input
                  type="checkbox"
                  checked={breakFreezeConfirmed}
                  onChange={(e) => setBreakFreezeConfirmed(e.target.checked)}
                  className="mt-0.5 accent-blue-700"
                />
                <span>
                  Tôi đang trong kỳ đóng băng tạo mới nhưng xác nhận ghi nhận mục này để dọn dẹp hoặc thay thế app cũ.
                </span>
              </label>
            )}

            {formError && (
              <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-900">
                {formError}
              </div>
            )}

            <button
              onClick={handleSubmit}
              className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-sm font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Lưu vào sổ cái 4 dòng
            </button>
          </div>
        </section>

        {/* Central Artifact Ledger */}
        <section className="xl:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h2 className="text-base font-semibold text-slate-900">Sổ cái tập trung (Chống thất lạc)</h2>
            <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
              {(["ALL", "ACTIVE", "PAUSED", "ARCHIVED", "DUPLICATE"] as const).map((st) => (
                <button
                  key={st}
                  onClick={() => setStatusFilter(st)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    statusFilter === st ? "bg-white text-slate-900 shadow-xs" : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {st === "ALL" ? "Tất cả" : STATUS_LABELS[st]}
                </button>
              ))}
            </div>
          </div>

          {filteredItems.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-500">
              Không có mục nào trong bộ lọc này.
            </div>
          ) : (
            <div className="divide-y divide-slate-200 border border-slate-200 rounded-lg">
              {filteredItems.map((item) => (
                <div key={item.id} className="p-4 space-y-3 hover:bg-slate-50/70">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
                        <span
                          className={`font-semibold ${
                            item.status === "ACTIVE"
                              ? "text-emerald-700"
                              : item.status === "DUPLICATE"
                              ? "text-rose-700"
                              : item.status === "ARCHIVED"
                              ? "text-blue-700"
                              : "text-slate-600"
                          }`}
                        >
                          {STATUS_LABELS[item.status]}
                        </span>
                        <span aria-hidden="true" className="text-slate-300">·</span>
                        <span className="text-slate-500 tabular-nums">
                          Cập nhật: {formatTimeVi(item.updatedAt)}
                        </span>
                      </div>
                      <h3 className="text-base font-semibold text-slate-900 mt-0.5">{item.name}</h3>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        onClick={() => copyShiftHandoff([item], item.id)}
                        className="p-1.5 text-slate-600 hover:bg-slate-200 rounded-md cursor-pointer"
                        title="Sao chép 4 dòng chốt ca"
                        aria-label="Sao chép 4 dòng chốt ca"
                      >
                        {copiedKey === item.id ? (
                          <Check className="w-4 h-4 text-emerald-700" />
                        ) : (
                          <Copy className="w-4 h-4" />
                        )}
                      </button>
                      <button
                        onClick={() => onUpdateStatus(item.id, "ARCHIVED")}
                        className="p-1.5 text-slate-600 hover:bg-slate-200 rounded-md cursor-pointer"
                        title="Lưu trữ app dùng thật"
                        aria-label="Lưu trữ"
                      >
                        <Archive className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => onDeleteItem(item.id)}
                        className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-md cursor-pointer"
                        title="Xóa khỏi sổ cái"
                        aria-label="Xóa"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <dl className="grid grid-cols-1 gap-1.5 text-sm">
                    <div>
                      <dt className="inline text-xs font-medium text-slate-500">Mục đích: </dt>
                      <dd className="inline text-slate-800">{item.purpose}</dd>
                    </div>
                    <div>
                      <dt className="inline text-xs font-medium text-slate-500">Tham chiếu két sắt: </dt>
                      <dd className="inline font-mono text-xs text-slate-700">{item.vaultRef}</dd>
                    </div>
                    <div>
                      <dt className="inline text-xs font-medium text-slate-500">Việc tiếp theo: </dt>
                      <dd className="inline text-slate-900 font-medium">{item.nextStep}</dd>
                    </div>
                  </dl>

                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    {(["ACTIVE", "PAUSED", "ARCHIVED", "DUPLICATE"] as AppLedgerStatus[]).map((st) => (
                      <button
                        key={st}
                        onClick={() => onUpdateStatus(item.id, st)}
                        className={`px-2.5 py-1 text-[11px] font-medium rounded border transition-colors whitespace-nowrap cursor-pointer ${
                          item.status === st
                            ? "bg-slate-900 border-slate-900 text-white"
                            : "bg-white border-slate-200 text-slate-600 hover:bg-slate-100"
                        }`}
                      >
                        {STATUS_LABELS[st]}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Research Reference Section */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-8">
        <div className="border-b border-slate-200 pb-3">
          <h2 className="text-lg font-semibold text-slate-900">
            Cơ sở nhận thức: vì sao hiện tượng này xảy ra trên toàn thế giới (2025–2026)?
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {COGNITIVE_OVERLOAD_PHENOMENA.map((p) => (
            <div key={p.term} className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-1.5">
              <div className="text-xs font-mono text-blue-700 font-medium">{p.source}</div>
              <div className="text-base font-semibold text-slate-900">
                {p.term} <span className="text-sm font-normal text-slate-500">· {p.viTitle}</span>
              </div>
              <p className="text-sm text-slate-600 leading-relaxed">{p.description}</p>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 pt-2">
          <div className="lg:col-span-6 space-y-3">
            <h3 className="text-sm font-semibold text-slate-900">Vì sao quên cả mật khẩu lẫn nội dung app?</h3>
            <div className="divide-y divide-slate-100 border-t border-b border-slate-200">
              {MEMORY_LOSS_CAUSES.map((c) => (
                <div key={c.index} className="py-3 flex gap-4">
                  <span className="text-xs font-mono tabular-nums text-slate-400 font-semibold pt-0.5 shrink-0">
                    {c.index}
                  </span>
                  <div>
                    <div className="text-sm font-semibold text-slate-900">{c.title}</div>
                    <p className="text-sm text-slate-600 mt-0.5">{c.detail}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-6 space-y-3">
            <h3 className="text-sm font-semibold text-slate-900">4 quy tắc SOP áp dụng ngay</h3>
            <div className="divide-y divide-slate-100 border-t border-b border-slate-200">
              {COGNITIVE_SOP_RULES.map((r) => (
                <div key={r.index} className="py-3 flex gap-4">
                  <span className="text-xs font-mono tabular-nums text-blue-700 font-semibold pt-0.5 shrink-0">
                    {r.index}
                  </span>
                  <div>
                    <div className="text-sm font-semibold text-slate-900">{r.title}</div>
                    <p className="text-sm text-slate-600 mt-0.5">{r.detail}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
