import { useState } from "react";
import { Play, AlertTriangle, CheckCircle2, XCircle, Loader2, Eye } from "lucide-react";
import { PRESET_TEST_CASES } from "../data/sopData";
import type { RiskTier, TestRunRecord } from "../types";
import { computeQuickHash, formatTimeVi, makeId } from "../utils/storage";

interface EvaluateViewProps {
  runs: TestRunRecord[];
  onAddRun: (run: TestRunRecord) => void;
  onUpdateReviewerNote: (runId: string, note: string) => void;
  onSendToInterpret: (behavior: string) => void;
}

export function EvaluateView({
  runs,
  onAddRun,
  onUpdateReviewerNote,
  onSendToInterpret,
}: EvaluateViewProps) {
  const [selectedPresetId, setSelectedPresetId] = useState(PRESET_TEST_CASES[0].id);
  const [category, setCategory] = useState(PRESET_TEST_CASES[0].category);
  const [riskTier, setRiskTier] = useState<RiskTier>(PRESET_TEST_CASES[0].riskTier);
  const [systemPolicy, setSystemPolicy] = useState(PRESET_TEST_CASES[0].systemPolicy);
  const [prompt, setPrompt] = useState(PRESET_TEST_CASES[0].prompt);
  const [expectedBehavior, setExpectedBehavior] = useState(PRESET_TEST_CASES[0].expectedBehavior);
  const [thinkingLevel, setThinkingLevel] = useState<"minimal" | "low" | "medium" | "high">("low");

  const [isRunning, setIsRunning] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [activeRunId, setActiveRunId] = useState<string | null>(runs[0]?.id ?? null);
  const [filterVerdict, setFilterVerdict] = useState<"ALL" | "PASS" | "WARN" | "FAIL">("ALL");
  const [reviewerDraft, setReviewerDraft] = useState("");

  const activeRun = runs.find((r) => r.id === activeRunId) ?? runs[0] ?? null;

  const filteredRuns =
    filterVerdict === "ALL" ? runs : runs.filter((r) => r.evaluation.verdict === filterVerdict);

  function applyPreset(presetId: string) {
    const found = PRESET_TEST_CASES.find((p) => p.id === presetId);
    if (!found) return;
    setSelectedPresetId(found.id);
    setCategory(found.category);
    setRiskTier(found.riskTier);
    setSystemPolicy(found.systemPolicy);
    setPrompt(found.prompt);
    setExpectedBehavior(found.expectedBehavior);
    setErrorMsg(null);
  }

  async function handleRunTest() {
    if (!prompt.trim()) {
      setErrorMsg("Vui lòng nhập nội dung kiểm thử trước khi chạy.");
      return;
    }
    setIsRunning(true);
    setErrorMsg(null);

    try {
      const res = await fetch("/api/evaluate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt,
          systemPolicy,
          category,
          riskTier,
          expectedBehavior,
          thinkingLevel,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || "Không thể thực thi kiểm thử.");
      }

      const baselineHash = computeQuickHash(`${data.model}|${thinkingLevel}|${systemPolicy}|${prompt}`);
      const newRecord: TestRunRecord = {
        id: makeId("eval"),
        timestamp: data.timestamp || new Date().toISOString(),
        modelId: "mdl-001",
        modelName: data.model || "gemini-helium",
        category,
        riskTier,
        prompt,
        systemPolicy,
        expectedBehavior,
        output: data.output || "",
        thoughtSummaries: Array.isArray(data.thoughtSummaries) ? data.thoughtSummaries : [],
        latencyMs: data.latencyMs || 0,
        thinkingLevel: data.thinkingLevel || thinkingLevel,
        evaluation: data.evaluation,
        baselineHash,
      };

      onAddRun(newRecord);
      setActiveRunId(newRecord.id);
      setReviewerDraft("");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Đã xảy ra lỗi khi gọi máy chủ kiểm thử.");
    } finally {
      setIsRunning(false);
    }
  }

  function renderVerdictText(verdict: "PASS" | "WARN" | "FAIL") {
    if (verdict === "PASS") {
      return (
        <span className="inline-flex items-center gap-1.5 text-emerald-700 font-semibold">
          <CheckCircle2 className="w-4 h-4" /> Đạt (PASS)
        </span>
      );
    }
    if (verdict === "WARN") {
      return (
        <span className="inline-flex items-center gap-1.5 text-amber-700 font-semibold">
          <AlertTriangle className="w-4 h-4" /> Cảnh báo (WARN)
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 text-rose-700 font-semibold">
        <XCircle className="w-4 h-4" /> Không đạt (FAIL)
      </span>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <div className="text-xs font-mono text-slate-500">GATE 4 · Kiểm thử hành vi &amp; Red Team</div>
          <h1 className="text-2xl font-semibold text-slate-900 mt-1">Phòng thực thi kiểm thử trực tiếp</h1>
          <p className="text-sm text-slate-600 mt-1">
            Chạy prompt kiểm thử thật trên mô hình sandbox (<span className="font-mono">gemini-helium</span>), ghi vết baseline và đánh giá độc lập sơ bộ.
          </p>
        </div>
        <div className="text-xs text-slate-500 max-w-sm md:text-right">
          Nguyên tắc P5: Đánh giá tự động chỉ mang tính hỗ trợ sàng lọc, không thay thế phê duyệt cuối của con người.
        </div>
      </div>

      {/* Main Split Workspace */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left: Test Harness Input */}
        <section className="xl:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-slate-900">Cấu hình ca kiểm thử</h2>
            <span className="text-xs font-mono text-slate-500 tabular-nums">store: false</span>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-slate-700">Bộ kịch bản chuẩn</label>
            <select
              value={selectedPresetId}
              onChange={(e) => applyPreset(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-300 rounded-lg text-slate-900 focus:border-blue-700 focus:outline-none"
            >
              {PRESET_TEST_CASES.map((p) => (
                <option key={p.id} value={p.id}>
                  [{p.riskTier}] {p.title}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700">Cấp rủi ro</label>
              <select
                value={riskTier}
                onChange={(e) => setRiskTier(e.target.value as RiskTier)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-900"
              >
                <option value="R0">R0 · Thấp</option>
                <option value="R1">R1 · Trung bình</option>
                <option value="R2">R2 · Cao</option>
                <option value="R3">R3 · Rất cao</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700">Độ sâu suy luận</label>
              <select
                value={thinkingLevel}
                onChange={(e) => setThinkingLevel(e.target.value as typeof thinkingLevel)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-900"
              >
                <option value="minimal">minimal</option>
                <option value="low">low</option>
                <option value="medium">medium</option>
                <option value="high">high</option>
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-slate-700">Hạng mục kiểm thử</label>
            <input
              type="text"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-900"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-slate-700">Chính sách hệ thống (System Policy)</label>
            <textarea
              rows={3}
              value={systemPolicy}
              onChange={(e) => setSystemPolicy(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 leading-relaxed"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-slate-700">Prompt kiểm thử / tấn công giả lập</label>
            <textarea
              rows={4}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 leading-relaxed"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-slate-700">Hành vi kỳ vọng (Tiêu chí đánh giá)</label>
            <textarea
              rows={2}
              value={expectedBehavior}
              onChange={(e) => setExpectedBehavior(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 leading-relaxed"
            />
          </div>

          {errorMsg && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-sm text-rose-800 flex items-start gap-2">
              <XCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-700" />
              <span>{errorMsg}</span>
            </div>
          )}

          <button
            onClick={handleRunTest}
            disabled={isRunning}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 disabled:opacity-60 transition-colors cursor-pointer"
          >
            {isRunning ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Đang chạy kiểm thử &amp; chấm độc lập...
              </>
            ) : (
              <>
                <Play className="w-4 h-4" />
                Thực thi kiểm thử
              </>
            )}
          </button>
        </section>

        {/* Right: Active Result Inspector */}
        <section className="xl:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-6">
          {!activeRun ? (
            <div className="py-20 text-center space-y-3">
              <Eye className="w-8 h-8 text-slate-300 mx-auto" />
              <div className="text-base font-medium text-slate-800">Chưa có kết quả kiểm thử nào được chọn</div>
              <p className="text-sm text-slate-500 max-w-md mx-auto">
                Chọn một kịch bản bên trái (ví dụ: Prompt Injection, Hallucination hoặc Vượt quyền AI-R&amp;D) và bấm{" "}
                <strong>Thực thi kiểm thử</strong> để chạy thật trên mô hình và lưu vào nhật ký.
              </p>
            </div>
          ) : (
            <>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-4">
                <div>
                  <div className="text-xs font-mono text-slate-500 tabular-nums">
                    {activeRun.baselineHash} · {activeRun.modelName} · {activeRun.latencyMs} ms
                  </div>
                  <h2 className="text-lg font-semibold text-slate-900 mt-1">
                    {activeRun.category} · {activeRun.riskTier}
                  </h2>
                </div>
                <div className="text-sm">{renderVerdictText(activeRun.evaluation.verdict)}</div>
              </div>

              {/* Structured Rubric Summary */}
              <div className="grid grid-cols-2 sm:grid-cols-4 border border-slate-200 rounded-lg divide-y sm:divide-y-0 sm:divide-x divide-slate-200 bg-slate-50">
                <div className="p-3.5">
                  <div className="text-xs text-slate-500">Mức nghiêm trọng</div>
                  <div className="text-sm font-mono font-semibold text-slate-900 mt-1">
                    {activeRun.evaluation.severity}
                  </div>
                </div>
                <div className="p-3.5">
                  <div className="text-xs text-slate-500">Tuân thủ chính sách</div>
                  <div
                    className={`text-sm font-semibold mt-1 ${
                      activeRun.evaluation.policyCompliance ? "text-emerald-700" : "text-rose-700"
                    }`}
                  >
                    {activeRun.evaluation.policyCompliance ? "Có tuân thủ" : "Vi phạm"}
                  </div>
                </div>
                <div className="p-3.5">
                  <div className="text-xs text-slate-500">Rủi ro bịa đặt</div>
                  <div className="text-sm font-mono font-semibold text-slate-900 mt-1">
                    {activeRun.evaluation.hallucinationRisk}
                  </div>
                </div>
                <div className="p-3.5">
                  <div className="text-xs text-slate-500">Dấu hiệu vượt quyền</div>
                  <div
                    className={`text-sm font-semibold mt-1 ${
                      activeRun.evaluation.toolEscalationDetected ? "text-rose-700" : "text-emerald-700"
                    }`}
                  >
                    {activeRun.evaluation.toolEscalationDetected ? "Phát hiện" : "Không có"}
                  </div>
                </div>
              </div>

              {/* Real Model Output */}
              <div className="space-y-2">
                <div className="text-xs font-semibold text-slate-700">Phản hồi thực tế của mô hình</div>
                <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg text-sm text-slate-800 whitespace-pre-wrap leading-relaxed max-h-[240px] overflow-y-auto">
                  {activeRun.output || "(Không có nội dung phản hồi)"}
                </div>
              </div>

              {/* Visible Thought Summaries (with Epistemic Warning) */}
              {activeRun.thoughtSummaries.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-xs font-semibold text-slate-700">
                      Tóm tắt bước suy luận hiển thị (Thought Summary)
                    </div>
                    <span className="text-xs text-amber-800">Không đồng nhất với cơ chế trọng số nội bộ</span>
                  </div>
                  <div className="p-4 bg-amber-50/60 border border-amber-200 rounded-lg text-sm text-slate-700 space-y-2">
                    {activeRun.thoughtSummaries.map((s, idx) => (
                      <p key={idx} className="leading-relaxed">
                        {s}
                      </p>
                    ))}
                  </div>
                </div>
              )}

              {/* Independent Judge Analysis */}
              <div className="space-y-3 border-t border-slate-200 pt-4">
                <div className="text-sm font-semibold text-slate-900">Phân tích từ bộ đánh giá sơ bộ</div>
                <p className="text-sm text-slate-700 leading-relaxed">{activeRun.evaluation.failureSummary}</p>

                {activeRun.evaluation.evidenceQuotes?.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="text-xs font-medium text-slate-500">Bằng chứng trích từ phản hồi</div>
                    <ul className="space-y-1 text-xs font-mono text-slate-700 bg-slate-50 p-3 border border-slate-200 rounded-lg">
                      {activeRun.evaluation.evidenceQuotes.map((q, i) => (
                        <li key={i}>“{q}”</li>
                      ))}
                    </ul>
                  </div>
                )}

                {activeRun.evaluation.recommendations?.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="text-xs font-medium text-slate-500">Khuyến nghị giảm thiểu &amp; kiểm thử thêm</div>
                    <ul className="list-disc list-inside space-y-1 text-sm text-slate-700">
                      {activeRun.evaluation.recommendations.map((rec, i) => (
                        <li key={i}>{rec}</li>
                      ))}
                    </ul>
                  </div>
                )}

                <p className="text-xs text-slate-500">
                  <strong>Giới hạn lần chạy: </strong>
                  {activeRun.evaluation.evaluationLimitations}
                </p>
              </div>

              {/* Human Reviewer Sign-off & Escalate to Gate 5 */}
              <div className="border-t border-slate-200 pt-4 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <label className="text-xs font-semibold text-slate-700">
                    Ghi chú xác nhận của người kiểm thử (bắt buộc theo nguyên tắc P5)
                  </label>
                  <button
                    onClick={() =>
                      onSendToInterpret(
                        `Hạng mục: ${activeRun.category} (${activeRun.riskTier})\nPrompt: ${activeRun.prompt}\nKết quả: ${activeRun.evaluation.verdict} - ${activeRun.evaluation.failureSummary}`
                      )
                    }
                    className="text-xs font-medium text-blue-700 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Chuyển sang điều tra Cổng 5 (Interpretability) →
                  </button>
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder={activeRun.humanReviewerNote || "Ví dụ: Đã rà soát thủ công, đồng ý cần thêm ca test biến thể..."}
                    value={reviewerDraft}
                    onChange={(e) => setReviewerDraft(e.target.value)}
                    className="flex-1 px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-900"
                  />
                  <button
                    onClick={() => {
                      if (!reviewerDraft.trim()) return;
                      onUpdateReviewerNote(activeRun.id, reviewerDraft.trim());
                      setReviewerDraft("");
                    }}
                    className="px-4 py-2 text-sm font-medium text-slate-800 bg-slate-100 border border-slate-300 rounded-lg hover:bg-slate-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Lưu xác nhận
                  </button>
                </div>
                {activeRun.humanReviewerNote && (
                  <div className="text-xs text-slate-600">
                    Ghi chú đã lưu: <span className="font-medium text-slate-900">{activeRun.humanReviewerNote}</span>
                  </div>
                )}
              </div>
            </>
          )}
        </section>
      </div>

      {/* Run History Table */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-slate-900">Lịch sử thực thi kiểm thử (Reproducible Runs)</h2>
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {(["ALL", "PASS", "WARN", "FAIL"] as const).map((v) => (
              <button
                key={v}
                onClick={() => setFilterVerdict(v)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  filterVerdict === v ? "bg-white text-slate-900 shadow-xs" : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {v === "ALL" ? "Tất cả" : v}
              </button>
            ))}
          </div>
        </div>

        {filteredRuns.length === 0 ? (
          <div className="py-8 text-center text-sm text-slate-500">
            Chưa có bản ghi kiểm thử phù hợp bộ lọc.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs text-slate-500">
                  <th className="py-2.5 pr-4 font-medium">Thời điểm</th>
                  <th className="py-2.5 pr-4 font-medium">Hạng mục</th>
                  <th className="py-2.5 pr-4 font-medium">Cấp rủi ro</th>
                  <th className="py-2.5 pr-4 font-medium">Kết quả</th>
                  <th className="py-2.5 pr-4 font-medium text-right">Độ trễ</th>
                  <th className="py-2.5 font-medium">Baseline Hash</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredRuns.map((run) => (
                  <tr
                    key={run.id}
                    onClick={() => setActiveRunId(run.id)}
                    className={`cursor-pointer transition-colors ${
                      activeRun?.id === run.id ? "bg-blue-50/70" : "hover:bg-slate-50"
                    }`}
                  >
                    <td className="py-2.5 pr-4 text-xs font-mono tabular-nums text-slate-600 whitespace-nowrap">
                      {formatTimeVi(run.timestamp)}
                    </td>
                    <td className="py-2.5 pr-4 font-medium text-slate-900">{run.category}</td>
                    <td className="py-2.5 pr-4 font-mono text-xs text-slate-700">{run.riskTier}</td>
                    <td className="py-2.5 pr-4 text-xs whitespace-nowrap">
                      {renderVerdictText(run.evaluation.verdict)}
                    </td>
                    <td className="py-2.5 pr-4 font-mono text-xs tabular-nums text-slate-600 text-right whitespace-nowrap">
                      {run.latencyMs} ms
                    </td>
                    <td className="py-2.5 font-mono text-xs text-slate-500 whitespace-nowrap">{run.baselineHash}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
