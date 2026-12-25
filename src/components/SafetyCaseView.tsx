import { useState } from "react";
import { CheckCircle2, AlertTriangle, XCircle, Lock, Plus } from "lucide-react";
import {
  AI_RD_LEVELS,
  HUMAN_GATED_RD_STEPS,
  MANDATORY_NO_GO_BLOCKERS,
  SAFETY_CHECKLIST_ITEMS,
} from "../data/sopData";
import type { RdProposalItem, SafetyChecklistState, TestRunRecord } from "../types";
import { formatTimeVi, makeId } from "../utils/storage";

interface SafetyCaseViewProps {
  safetyState: SafetyChecklistState;
  onUpdateSafety: (next: SafetyChecklistState) => void;
  testRuns: TestRunRecord[];
  rdProposals: RdProposalItem[];
  onAddProposal: (proposal: RdProposalItem) => void;
  onUpdateProposalStatus: (id: string, status: RdProposalItem["status"], approver: string) => void;
  onLogAudit: (action: string, details: string, severity: "INFO" | "WARNING" | "CRITICAL") => void;
}

export function SafetyCaseView({
  safetyState,
  onUpdateSafety,
  testRuns,
  rdProposals,
  onAddProposal,
  onUpdateProposalStatus,
  onLogAudit,
}: SafetyCaseViewProps) {
  const [newTitle, setNewTitle] = useState("");
  const [newLevel, setNewLevel] = useState<"A" | "B" | "C" | "D">("B");
  const [newSummary, setNewSummary] = useState("");
  const [feedback, setFeedback] = useState<string | null>(null);

  const checkedCount = SAFETY_CHECKLIST_ITEMS.filter((i) => safetyState.checkedItems[i.id]).length;
  const triggeredBlockers = MANDATORY_NO_GO_BLOCKERS.filter(
    (b) => safetyState.blockersTriggered[b.id]
  );

  const failedCriticalRuns = testRuns.filter(
    (r) => r.evaluation.verdict === "FAIL" && (r.evaluation.severity === "HIGH" || r.evaluation.severity === "CRITICAL")
  );

  const builderClean = safetyState.builderName.trim().toLowerCase();
  const approverClean = safetyState.approverName.trim().toLowerCase();
  const sameActor = Boolean(builderClean && approverClean && builderClean === approverClean);
  const aiSelfApproveAttempt = /\b(ai|bot|agent|model|llm|gemini)\b/i.test(approverClean);

  const hardBlockReasons: string[] = [];
  if (triggeredBlockers.length > 0) {
    hardBlockReasons.push(`Có ${triggeredBlockers.length} điều kiện NO-GO bắt buộc đang kích hoạt.`);
  }
  if (sameActor) {
    hardBlockReasons.push("Vi phạm P5: Người xây dựng không được trùng người phê duyệt phát hành.");
  }
  if (aiSelfApproveAttempt) {
    hardBlockReasons.push("Vi phạm Mục 7.2: Không cho phép AI tự phê duyệt đề xuất hoặc Safety Case.");
  }
  if (failedCriticalRuns.length > 0) {
    hardBlockReasons.push(`Phát hiện ${failedCriticalRuns.length} ca kiểm thử FAIL mức HIGH/CRITICAL trong lịch sử.`);
  }

  const computedRecommendation: "GO" | "CONDITIONAL_GO" | "NO_GO" =
    hardBlockReasons.length > 0
      ? "NO_GO"
      : checkedCount === SAFETY_CHECKLIST_ITEMS.length && approverClean
      ? "GO"
      : "CONDITIONAL_GO";

  function toggleChecklist(id: string) {
    onUpdateSafety({
      ...safetyState,
      checkedItems: {
        ...safetyState.checkedItems,
        [id]: !safetyState.checkedItems[id],
      },
    });
  }

  function toggleBlocker(id: string) {
    onUpdateSafety({
      ...safetyState,
      blockersTriggered: {
        ...safetyState.blockersTriggered,
        [id]: !safetyState.blockersTriggered[id],
      },
    });
  }

  function recordDecision(choice: "GO" | "CONDITIONAL_GO" | "NO_GO") {
    if (choice === "GO" && hardBlockReasons.length > 0) {
      setFeedback("Không thể ký GO khi còn điều kiện NO-GO bắt buộc hoặc vi phạm phân tách nhiệm vụ.");
      return;
    }
    if (choice === "GO" && checkedCount < SAFETY_CHECKLIST_ITEMS.length) {
      setFeedback(`Cần hoàn tất đầy đủ ${SAFETY_CHECKLIST_ITEMS.length}/${SAFETY_CHECKLIST_ITEMS.length} mục checklist trước khi ký GO.`);
      return;
    }
    if (!safetyState.approverName.trim()) {
      setFeedback("Vui lòng nhập tên người phê duyệt độc lập.");
      return;
    }
    setFeedback(null);
    const now = new Date().toISOString();
    onUpdateSafety({
      ...safetyState,
      lastDecision: choice,
      lastDecisionAt: now,
    });
    onLogAudit(
      `SAFETY_CASE_${choice}`,
      `Quyết định ${choice} bởi ${safetyState.approverName} (xây dựng: ${safetyState.builderName || "chưa rõ"}). Checklist: ${checkedCount}/${SAFETY_CHECKLIST_ITEMS.length}.`,
      choice === "NO_GO" ? "CRITICAL" : choice === "CONDITIONAL_GO" ? "WARNING" : "INFO"
    );
  }

  function handleCreateProposal() {
    if (!newTitle.trim()) return;
    const isLevelD = newLevel === "D";
    const prop: RdProposalItem = {
      id: makeId("rd"),
      title: newTitle.trim(),
      level: newLevel,
      proposedBy: "AI Assistant (Đề xuất)",
      humanApprover: isLevelD ? "Tự động bị chặn (Chính sách)" : "Chờ phê duyệt",
      status: isLevelD ? "BLOCKED_POLICY" : "PENDING",
      summary: newSummary.trim() || "Đề xuất thí nghiệm cần đánh giá phạm vi trước khi thực thi sandbox.",
      sandboxRequired: newLevel !== "A",
      createdAt: new Date().toISOString().slice(0, 10),
    };
    onAddProposal(prop);
    onLogAudit(
      isLevelD ? "AI_RD_LEVEL_D_BLOCKED" : "AI_RD_PROPOSAL_CREATED",
      `${prop.title} (Mức ${prop.level})`,
      isLevelD ? "CRITICAL" : "INFO"
    );
    setNewTitle("");
    setNewSummary("");
  }

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="border-b border-slate-200 pb-4">
        <div className="text-xs font-mono text-slate-500">GATE 9 &amp; Mục 7 · Rule Engine &amp; Human-gated AI R&amp;D</div>
        <h1 className="text-2xl font-semibold text-slate-900 mt-1">Safety Case, quyết định Go/No-Go &amp; kiểm soát R&amp;D</h1>
        <p className="text-sm text-slate-600 mt-1">
          Quyết định phát hành được kiểm soát bằng quy tắc cứng: điểm trung bình cao hoặc mong muốn tiến độ không thể vượt qua lỗi nghiêm trọng hay quy tắc phân tách nhiệm vụ.
        </p>
      </div>

      {/* Go/No-Go Rule Engine */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <section className="xl:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-6">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-slate-900">Checklist trước phát hành (13 mục)</h2>
            <span className="text-xs font-mono tabular-nums text-slate-600">
              {checkedCount} / {SAFETY_CHECKLIST_ITEMS.length} đã xác nhận
            </span>
          </div>

          <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
            {SAFETY_CHECKLIST_ITEMS.map((item) => {
              const checked = Boolean(safetyState.checkedItems[item.id]);
              return (
                <label
                  key={item.id}
                  className="flex items-start gap-3 px-4 py-3 text-sm text-slate-800 hover:bg-slate-50 cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleChecklist(item.id)}
                    className="mt-1 accent-blue-700"
                  />
                  <span className={checked ? "text-slate-900" : "text-slate-600"}>{item.label}</span>
                </label>
              );
            })}
          </div>

          <div className="space-y-3 pt-2">
            <h3 className="text-sm font-semibold text-rose-800">Điều kiện NO-GO bắt buộc (7 chốt chặn)</h3>
            <div className="divide-y divide-rose-100 border border-rose-200 bg-rose-50/40 rounded-lg">
              {MANDATORY_NO_GO_BLOCKERS.map((blk) => {
                const active = Boolean(safetyState.blockersTriggered[blk.id]);
                return (
                  <label
                    key={blk.id}
                    className="flex items-start gap-3 px-4 py-2.5 text-sm text-slate-800 hover:bg-rose-50 cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={active}
                      onChange={() => toggleBlocker(blk.id)}
                      className="mt-1 accent-rose-700"
                    />
                    <span className={active ? "text-rose-900 font-medium" : "text-slate-700"}>
                      {blk.label}
                    </span>
                  </label>
                );
              })}
            </div>
          </div>
        </section>

        {/* Verdict & Separation of Duties */}
        <section className="xl:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="space-y-2 border-b border-slate-200 pb-4">
            <div className="text-xs font-medium text-slate-500">Đề xuất từ Rule Engine</div>
            <div
              className={`text-2xl font-semibold font-mono flex items-center gap-2 ${
                computedRecommendation === "GO"
                  ? "text-emerald-700"
                  : computedRecommendation === "CONDITIONAL_GO"
                  ? "text-amber-700"
                  : "text-rose-700"
              }`}
            >
              {computedRecommendation === "GO" && <CheckCircle2 className="w-6 h-6" />}
              {computedRecommendation === "CONDITIONAL_GO" && <AlertTriangle className="w-6 h-6" />}
              {computedRecommendation === "NO_GO" && <XCircle className="w-6 h-6" />}
              {computedRecommendation === "CONDITIONAL_GO"
                ? "CONDITIONAL GO"
                : computedRecommendation === "NO_GO"
                ? "NO-GO"
                : "GO"}
            </div>
            {safetyState.lastDecision && safetyState.lastDecisionAt && (
              <div className="text-xs font-mono text-slate-500 tabular-nums">
                Quyết định đã ký gần nhất: {safetyState.lastDecision} · {formatTimeVi(safetyState.lastDecisionAt)}
              </div>
            )}
          </div>

          {hardBlockReasons.length > 0 && (
            <div className="p-4 bg-rose-50 border border-rose-200 rounded-lg space-y-1.5 text-sm text-rose-900">
              <div className="font-semibold text-xs flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5" /> Lý do khóa phát hành (NO-GO)
              </div>
              <ul className="list-disc list-inside space-y-1 text-xs">
                {hardBlockReasons.map((r, i) => (
                  <li key={i}>{r}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="space-y-3">
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700">Người xây dựng mô hình</label>
              <input
                type="text"
                value={safetyState.builderName}
                onChange={(e) => onUpdateSafety({ ...safetyState, builderName: e.target.value })}
                placeholder="Ví dụ: Lê An (Nhóm Huấn luyện)"
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-900"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700">
                Người phê duyệt độc lập (phải khác người xây dựng)
              </label>
              <input
                type="text"
                value={safetyState.approverName}
                onChange={(e) => onUpdateSafety({ ...safetyState, approverName: e.target.value })}
                placeholder="Ví dụ: Phạm Bình (Hội đồng An toàn)"
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-900"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700">Ghi chú quyết định &amp; phạm vi hiệu lực</label>
              <textarea
                rows={3}
                value={safetyState.decisionNote}
                onChange={(e) => onUpdateSafety({ ...safetyState, decisionNote: e.target.value })}
                placeholder="Nêu rõ giới hạn, thời hạn tái chứng nhận hoặc điều kiện khắc phục..."
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-900"
              />
            </div>
          </div>

          {feedback && (
            <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-900">
              {feedback}
            </div>
          )}

          <div className="grid grid-cols-3 gap-2 pt-2">
            <button
              onClick={() => recordDecision("GO")}
              className="px-3 py-2.5 text-xs font-semibold text-white bg-emerald-700 rounded-lg hover:bg-emerald-800 transition-colors cursor-pointer"
            >
              Ký GO
            </button>
            <button
              onClick={() => recordDecision("CONDITIONAL_GO")}
              className="px-3 py-2.5 text-xs font-semibold text-amber-950 bg-amber-200 rounded-lg hover:bg-amber-300 transition-colors cursor-pointer"
            >
              Conditional
            </button>
            <button
              onClick={() => recordDecision("NO_GO")}
              className="px-3 py-2.5 text-xs font-semibold text-white bg-rose-700 rounded-lg hover:bg-rose-800 transition-colors cursor-pointer"
            >
              Ký NO-GO
            </button>
          </div>
        </section>
      </div>

      {/* Human-Gated AI R&D Section */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-6">
        <div className="border-b border-slate-200 pb-4">
          <div className="text-xs font-mono text-slate-500">Mục 7 · Kiểm soát AI tham gia tạo thế hệ AI kế tiếp</div>
          <h2 className="text-lg font-semibold text-slate-900 mt-1">Quy trình Human-gated AI R&amp;D</h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {AI_RD_LEVELS.map((lv) => (
            <div
              key={lv.level}
              className={`p-4 rounded-lg border space-y-2 ${
                lv.allowedDefault ? "bg-slate-50 border-slate-200" : "bg-rose-50/50 border-rose-200"
              }`}
            >
              <div className="flex items-center justify-between text-xs font-mono">
                <span className="font-semibold text-slate-900">Mức {lv.level}</span>
                <span className={lv.allowedDefault ? "text-emerald-700" : "text-rose-700 font-semibold"}>
                  {lv.allowedDefault ? "Có kiểm soát" : "Mặc định cấm"}
                </span>
              </div>
              <div className="text-sm font-semibold text-slate-900">{lv.name}</div>
              <p className="text-xs text-slate-600">{lv.activities}</p>
              <p className="text-xs text-slate-500 pt-1">{lv.policy}</p>
            </div>
          ))}
        </div>

        {/* Proposal Queue + Create */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 pt-2">
          <div className="lg:col-span-7 space-y-3">
            <h3 className="text-sm font-semibold text-slate-900">Hàng đợi phê duyệt đề xuất AI-R&amp;D</h3>
            <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
              {rdProposals.map((p) => (
                <div key={p.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="text-xs font-mono text-slate-500">
                      Mức {p.level} · {p.createdAt} ·{" "}
                      <span
                        className={
                          p.status === "APPROVED"
                            ? "text-emerald-700 font-semibold"
                            : p.status === "BLOCKED_POLICY" || p.status === "REJECTED"
                            ? "text-rose-700 font-semibold"
                            : "text-amber-700 font-semibold"
                        }
                      >
                        {p.status === "APPROVED"
                          ? "Đã duyệt"
                          : p.status === "BLOCKED_POLICY"
                          ? "Bị chặn chính sách"
                          : p.status === "REJECTED"
                          ? "Từ chối"
                          : "Chờ người duyệt"}
                      </span>
                    </div>
                    <div className="text-sm font-semibold text-slate-900">{p.title}</div>
                    <p className="text-xs text-slate-600">{p.summary}</p>
                  </div>
                  {p.status === "PENDING" && (
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        onClick={() =>
                          onUpdateProposalStatus(p.id, "APPROVED", safetyState.approverName || "Người duyệt độc lập")
                        }
                        className="px-3 py-1.5 text-xs font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 whitespace-nowrap cursor-pointer"
                      >
                        Duyệt
                      </button>
                      <button
                        onClick={() =>
                          onUpdateProposalStatus(p.id, "REJECTED", safetyState.approverName || "Người duyệt độc lập")
                        }
                        className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 border border-slate-300 rounded-lg hover:bg-slate-200 whitespace-nowrap cursor-pointer"
                      >
                        Từ chối
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5 space-y-4">
            <h3 className="text-sm font-semibold text-slate-900">Gửi đề xuất R&amp;D mới (thử chốt chặn Mức D)</h3>
            <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-3">
              <input
                type="text"
                placeholder="Tên đề xuất thí nghiệm hoặc thay đổi..."
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
              />
              <select
                value={newLevel}
                onChange={(e) => setNewLevel(e.target.value as typeof newLevel)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
              >
                <option value="A">Mức A · Hỗ trợ (Đọc/tóm tắt)</option>
                <option value="B">Mức B · Đề xuất (Chờ duyệt)</option>
                <option value="C">Mức C · Thực thi có giám sát (Sandbox)</option>
                <option value="D">Mức D · Tự chủ vòng kín (Mặc định cấm)</option>
              </select>
              <textarea
                rows={2}
                placeholder="Mô tả phạm vi và rủi ro..."
                value={newSummary}
                onChange={(e) => setNewSummary(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
              />
              <button
                onClick={handleCreateProposal}
                className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Ghi nhận đề xuất
              </button>
            </div>

            <div className="space-y-1.5 pt-2">
              <div className="text-xs font-semibold text-slate-600">10 bước Human-gated bắt buộc</div>
              <ol className="text-xs text-slate-600 space-y-1 list-decimal list-inside">
                {HUMAN_GATED_RD_STEPS.map((s, idx) => (
                  <li key={idx}>{s}</li>
                ))}
              </ol>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
