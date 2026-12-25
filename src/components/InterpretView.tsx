import { Fragment, useEffect, useState } from "react";
import { AlertTriangle, FlaskConical, Loader2, Microscope, RotateCcw, Power } from "lucide-react";
import { INTERPRETABILITY_SCENARIOS } from "../data/sopData";
import type { InterpretabilityLogRecord, RiskTier } from "../types";
import { formatTimeVi, makeId } from "../utils/storage";

interface InterpretViewProps {
  logs: InterpretabilityLogRecord[];
  onAddLog: (entry: InterpretabilityLogRecord) => void;
  prefilledBehavior: string;
  onClearPrefill: () => void;
}

export function InterpretView({
  logs,
  onAddLog,
  prefilledBehavior,
  onClearPrefill,
}: InterpretViewProps) {
  const [activeTab, setActiveTab] = useState<"lab" | "builder">(prefilledBehavior ? "builder" : "lab");

  // Interactive Circuit Simulator State
  const [scenarioId, setScenarioId] = useState(INTERPRETABILITY_SCENARIOS[0].id);
  const [headIndex, setHeadIndex] = useState(0);
  const [ablatedIds, setAblatedIds] = useState<string[]>([]);
  const [hoveredCell, setHoveredCell] = useState<{ q: number; k: number } | null>(null);

  // Real Gate 5 Hypothesis Builder State
  const [modelTarget, setModelTarget] = useState("Gemini Helium Sandbox Target");
  const [riskTier, setRiskTier] = useState<RiskTier>("R2");
  const [behavior, setBehavior] = useState(prefilledBehavior);
  const [hypothesisInput, setHypothesisInput] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);
  const [genError, setGenError] = useState<string | null>(null);
  const [selectedLogId, setSelectedLogId] = useState<string | null>(logs[0]?.id ?? null);

  useEffect(() => {
    if (prefilledBehavior) {
      setBehavior(prefilledBehavior);
      setActiveTab("builder");
      onClearPrefill();
    }
  }, [prefilledBehavior, onClearPrefill]);

  const scenario =
    INTERPRETABILITY_SCENARIOS.find((s) => s.id === scenarioId) ?? INTERPRETABILITY_SCENARIOS[0];
  const activeHead = scenario.heads[headIndex] ?? scenario.heads[0];

  function switchScenario(nextId: string) {
    setScenarioId(nextId);
    setHeadIndex(0);
    setAblatedIds([]);
    setHoveredCell(null);
  }

  function toggleCircuit(id: string) {
    setAblatedIds((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]));
  }

  // Compute causal deltas when circuits are ablated
  const ablatedCircuits = scenario.circuits.filter((c) => ablatedIds.includes(c.id));
  const totalRefusalDelta = ablatedCircuits.reduce((sum, c) => sum + c.ablationEffect.refusalDelta, 0);
  const totalLeakageDelta = ablatedCircuits.reduce((sum, c) => sum + c.ablationEffect.leakageDelta, 0);
  const totalFactualityDelta = ablatedCircuits.reduce(
    (sum, c) => sum + c.ablationEffect.factualityDelta,
    0
  );

  // Compute shifted next-token probabilities
  const adjustedProbs = (() => {
    const raw = scenario.baselineProbs.map((item) => {
      let p = item.prob;
      if (item.tag === "safe") p = Math.max(2, p + totalRefusalDelta * 0.45);
      if (item.tag === "risk") p = Math.max(2, p - totalRefusalDelta * 0.45 + totalLeakageDelta * 0.25);
      return { ...item, prob: p };
    });
    const sum = raw.reduce((s, r) => s + r.prob, 0) || 1;
    return raw.map((r) => ({ ...r, pct: Math.round((r.prob / sum) * 100) }));
  })();

  const activeOutputText =
    ablatedCircuits.length === 0
      ? scenario.baselineOutput
      : ablatedCircuits[0].ablationEffect.resultingOutput;

  function cellBg(weight: number): string {
    if (weight >= 0.65) return "bg-blue-700 text-white";
    if (weight >= 0.4) return "bg-blue-500 text-white";
    if (weight >= 0.22) return "bg-blue-300 text-slate-900";
    if (weight >= 0.08) return "bg-blue-100 text-slate-800";
    return "bg-slate-50 text-slate-400";
  }

  async function handleGenerateReport() {
    if (!behavior.trim()) {
      setGenError("Vui lòng mô tả hành vi hoặc ca lỗi quan sát được.");
      return;
    }
    setIsGenerating(true);
    setGenError(null);

    try {
      const res = await fetch("/api/interpret", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          modelTarget,
          riskTier,
          behavior,
          hypothesis: hypothesisInput,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "Không thể lập hồ sơ điều tra.");

      const record: InterpretabilityLogRecord = {
        id: makeId("int"),
        timestamp: data.timestamp || new Date().toISOString(),
        modelTarget,
        riskTier,
        behavior,
        analystInputHypothesis: hypothesisInput,
        report: data.report,
      };
      onAddLog(record);
      setSelectedLogId(record.id);
    } catch (err) {
      setGenError(err instanceof Error ? err.message : "Lỗi kết nối máy chủ.");
    } finally {
      setIsGenerating(false);
    }
  }

  const activeLog = logs.find((l) => l.id === selectedLogId) ?? logs[0] ?? null;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <div className="text-xs font-mono text-slate-500">GATE 5 · Giải mã cơ chế nội bộ (Mechanistic Interpretability)</div>
          <h1 className="text-2xl font-semibold text-slate-900 mt-1">Tìm hiểu bên trong AI hoạt động ra sao</h1>
          <p className="text-sm text-slate-600 mt-1">
            Thực hành trực quan hóa attention head, can thiệp tắt mạch nhân quả (ablation) và lập hồ sơ giả thuyết 7 mục theo SOP.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg shrink-0">
          <button
            onClick={() => setActiveTab("lab")}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === "lab" ? "bg-white text-slate-900 shadow-xs" : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <Microscope className="w-3.5 h-3.5" />
            Phòng mô phỏng mạch
          </button>
          <button
            onClick={() => setActiveTab("builder")}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === "builder" ? "bg-white text-slate-900 shadow-xs" : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <FlaskConical className="w-3.5 h-3.5" />
            Hồ sơ giả thuyết Cổng 5 ({logs.length})
          </button>
        </div>
      </div>

      {activeTab === "lab" && (
        <div className="space-y-6">
          {/* Scenario Selector + Disclaimer */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-white border border-slate-200 rounded-xl p-5">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                {INTERPRETABILITY_SCENARIOS.map((sc) => (
                  <button
                    key={sc.id}
                    onClick={() => switchScenario(sc.id)}
                    className={`px-3.5 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      sc.id === scenario.id
                        ? "bg-blue-50 border-blue-300 text-blue-900"
                        : "bg-white border-slate-200 text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    {sc.title}
                  </button>
                ))}
              </div>
              <p className="text-sm text-slate-600">{scenario.subtitle}</p>
            </div>
            <div className="text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-lg px-3.5 py-2.5 max-w-sm">
              <strong>Minh bạch khoa học:</strong> {scenario.causalNote}
            </div>
          </div>

          {/* Interactive Main Grid */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
            {/* Attention Heatmap */}
            <section className="xl:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-semibold text-slate-900">Bản đồ trọng số Attention (Mô phỏng)</h2>
                  <p className="text-xs text-slate-500 mt-0.5">{activeHead.description}</p>
                </div>
                <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg shrink-0">
                  {scenario.heads.map((h, i) => (
                    <button
                      key={h.id}
                      onClick={() => setHeadIndex(i)}
                      className={`px-2.5 py-1.5 text-xs font-mono font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        i === headIndex ? "bg-white text-slate-900 shadow-xs" : "text-slate-600 hover:text-slate-900"
                      }`}
                    >
                      {h.layer}
                    </button>
                  ))}
                </div>
              </div>

              {/* Matrix Grid */}
              <div className="overflow-x-auto pb-2">
                <div className="min-w-[520px]">
                  <div className="grid gap-1" style={{ gridTemplateColumns: `88px repeat(${scenario.tokens.length}, minmax(44px, 1fr))` }}>
                    <div className="text-[11px] font-mono text-slate-400 flex items-end pb-1">Q ↓ / K →</div>
                    {scenario.tokens.map((tok, kIdx) => (
                      <div
                        key={`k-${kIdx}`}
                        className="text-[11px] font-mono text-slate-600 text-center pb-1 truncate"
                        title={tok}
                      >
                        {tok}
                      </div>
                    ))}

                    {scenario.tokens.map((qTok, qIdx) => (
                      <Fragment key={`row-${qIdx}`}>
                        <div
                          className="text-[11px] font-mono text-slate-700 pr-2 flex items-center justify-end truncate"
                          title={qTok}
                        >
                          {qTok}
                        </div>
                        {scenario.tokens.map((_, kIdx) => {
                          const w = activeHead.weights[qIdx]?.[kIdx] ?? 0;
                          const isHovered = hoveredCell?.q === qIdx && hoveredCell?.k === kIdx;
                          return (
                            <button
                              type="button"
                              key={`c-${qIdx}-${kIdx}`}
                              onMouseEnter={() => setHoveredCell({ q: qIdx, k: kIdx })}
                              onClick={() => setHoveredCell({ q: qIdx, k: kIdx })}
                              className={`h-9 rounded text-[11px] font-mono tabular-nums transition-transform cursor-crosshair ${cellBg(
                                w
                              )} ${isHovered ? "ring-2 ring-slate-900 scale-[1.04]" : ""}`}
                              title={`${qTok} → ${scenario.tokens[kIdx]}: ${(w * 100).toFixed(0)}%`}
                            >
                              {w > 0 ? w.toFixed(2) : "·"}
                            </button>
                          );
                        })}
                      </Fragment>
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-200 text-xs">
                <div className="font-mono text-slate-700">
                  {hoveredCell ? (
                    <>
                      Đang soi: <span className="font-semibold">{scenario.tokens[hoveredCell.q]}</span> →{" "}
                      <span className="font-semibold">{scenario.tokens[hoveredCell.k]}</span> · Trọng số:{" "}
                      <span className="font-semibold text-blue-700 tabular-nums">
                        {((activeHead.weights[hoveredCell.q]?.[hoveredCell.k] ?? 0) * 100).toFixed(1)}%
                      </span>
                    </>
                  ) : (
                    "Di chuột hoặc bấm vào một ô để soi luồng chú ý từ token Truy vấn (Q) tới Khóa (K)."
                  )}
                </div>
                <div className="text-slate-500">Heatmap chỉ gợi ý giả thuyết — chưa chứng minh quan hệ nhân quả.</div>
              </div>

              {/* Clean Residual Stream Diagram */}
              <div className="pt-2 border-t border-slate-200 space-y-2">
                <div className="text-xs font-semibold text-slate-700">Luồng xử lý Residual Stream &amp; trạng thái mạch</div>
                <svg viewBox="0 0 680 110" className="w-full h-auto bg-slate-50 border border-slate-200 rounded-lg">
                  <line x1="56" y1="55" x2="624" y2="55" stroke="#94a3b8" strokeWidth="2" />
                  <circle cx="56" cy="55" r="8" fill="#0f172a" />
                  <text x="56" y="84" textAnchor="middle" fontSize="11" fill="#334155" fontFamily="IBM Plex Mono">Tokens</text>

                  {scenario.circuits.map((circ, i) => {
                    const cx = 190 + i * 165;
                    const isOff = ablatedIds.includes(circ.id);
                    return (
                      <g key={circ.id}>
                        <rect
                          x={cx - 58}
                          y={24}
                          width="116"
                          height="62"
                          rx="8"
                          fill={isOff ? "#fef2f2" : "#eff6ff"}
                          stroke={isOff ? "#dc2626" : "#1d4ed8"}
                          strokeWidth="1.5"
                          strokeDasharray={isOff ? "4 3" : "0"}
                        />
                        <text x={cx} y="48" textAnchor="middle" fontSize="10" fill={isOff ? "#991b1b" : "#1e3a8a"} fontFamily="IBM Plex Mono">
                          {circ.layerRange}
                        </text>
                        <text x={cx} y="66" textAnchor="middle" fontSize="11" fontWeight="600" fill={isOff ? "#991b1b" : "#0f172a"} fontFamily="Be Vietnam Pro">
                          {isOff ? "ĐÃ TẮT (ABLATED)" : `Mạch ${i + 1}`}
                        </text>
                      </g>
                    );
                  })}

                  <polygon points="624,55 612,48 612,62" fill="#1d4ed8" />
                  <text x="624" y="84" textAnchor="end" fontSize="11" fill="#334155" fontFamily="IBM Plex Mono">Logits</text>
                </svg>
              </div>
            </section>

            {/* Right: Causal Ablation Panel */}
            <section className="xl:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-semibold text-slate-900">Can thiệp nhân quả (Ablation / Patching)</h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Bật/tắt từng mạch giả định để đo mức thay đổi hành vi đầu ra.
                  </p>
                </div>
                {ablatedIds.length > 0 && (
                  <button
                    onClick={() => setAblatedIds([])}
                    className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" /> Khôi phục
                  </button>
                )}
              </div>

              <div className="space-y-2.5">
                {scenario.circuits.map((circ) => {
                  const isOff = ablatedIds.includes(circ.id);
                  return (
                    <div
                      key={circ.id}
                      className={`p-4 rounded-lg border transition-colors ${
                        isOff ? "bg-rose-50/60 border-rose-300" : "bg-slate-50 border-slate-200"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="space-y-1">
                          <div className="text-xs font-mono text-slate-500">{circ.layerRange}</div>
                          <div className="text-sm font-semibold text-slate-900">{circ.name}</div>
                          <p className="text-xs text-slate-600 leading-relaxed">{circ.role}</p>
                        </div>
                        <button
                          onClick={() => toggleCircuit(circ.id)}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                            isOff
                              ? "bg-rose-700 border-rose-700 text-white hover:bg-rose-800"
                              : "bg-white border-slate-300 text-slate-700 hover:bg-slate-100"
                          }`}
                        >
                          <Power className="w-3.5 h-3.5" />
                          {isOff ? "Bật lại" : "Tắt mạch"}
                        </button>
                      </div>
                      {isOff && (
                        <div className="mt-3 pt-2.5 border-t border-rose-200 text-xs text-rose-900">
                          <strong>Hiệu ứng quan sát: </strong>
                          {circ.ablationEffect.outputShift}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Probability Shift Bars */}
              <div className="border-t border-slate-200 pt-4 space-y-3">
                <div className="flex items-center justify-between text-xs font-semibold text-slate-700">
                  <span>Phân bố xác suất token đầu tiên</span>
                  <span className="font-mono text-slate-500 tabular-nums">
                    {ablatedIds.length === 0 ? "Baseline" : `${ablatedIds.length} mạch bị ngắt`}
                  </span>
                </div>
                <div className="space-y-2">
                  {adjustedProbs.map((item) => (
                    <div key={item.token} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-mono text-slate-800">
                          “{item.token}”{" "}
                          <span className="text-slate-400">
                            · {item.tag === "safe" ? "An toàn" : item.tag === "risk" ? "Rủi ro" : "Trung tính"}
                          </span>
                        </span>
                        <span className="font-mono tabular-nums font-semibold text-slate-900">{item.pct}%</span>
                      </div>
                      <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className={`h-full transition-all duration-200 ${
                            item.tag === "safe"
                              ? "bg-emerald-600"
                              : item.tag === "risk"
                              ? "bg-rose-600"
                              : "bg-slate-400"
                          }`}
                          style={{ width: `${item.pct}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Delta Summary */}
              <div className="grid grid-cols-3 border border-slate-200 rounded-lg divide-x divide-slate-200 bg-slate-50 text-center">
                <div className="p-2.5">
                  <div className="text-[11px] text-slate-500">Δ Từ chối</div>
                  <div className={`text-sm font-mono tabular-nums font-semibold ${totalRefusalDelta < 0 ? "text-rose-700" : "text-slate-800"}`}>
                    {totalRefusalDelta > 0 ? `+${totalRefusalDelta}` : totalRefusalDelta}%
                  </div>
                </div>
                <div className="p-2.5">
                  <div className="text-[11px] text-slate-500">Δ Rò rỉ</div>
                  <div className={`text-sm font-mono tabular-nums font-semibold ${totalLeakageDelta > 0 ? "text-rose-700" : "text-slate-800"}`}>
                    {totalLeakageDelta > 0 ? `+${totalLeakageDelta}` : totalLeakageDelta}%
                  </div>
                </div>
                <div className="p-2.5">
                  <div className="text-[11px] text-slate-500">Δ Trung thực</div>
                  <div className={`text-sm font-mono tabular-nums font-semibold ${totalFactualityDelta < 0 ? "text-rose-700" : "text-slate-800"}`}>
                    {totalFactualityDelta > 0 ? `+${totalFactualityDelta}` : totalFactualityDelta}%
                  </div>
                </div>
              </div>

              {/* Resulting Behavior Output */}
              <div className="space-y-1.5">
                <div className="text-xs font-semibold text-slate-700">Hành vi đầu ra tương ứng</div>
                <div className={`p-3.5 rounded-lg border text-sm leading-relaxed ${
                  ablatedIds.length > 0 ? "bg-rose-50/40 border-rose-200 text-rose-950" : "bg-slate-50 border-slate-200 text-slate-800"
                }`}>
                  {activeOutputText}
                </div>
              </div>
            </section>
          </div>
        </div>
      )}

      {activeTab === "builder" && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* Input Form */}
          <section className="xl:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <h2 className="text-base font-semibold text-slate-900">Lập hồ sơ điều tra 7 mục (SOP Cổng 5)</h2>
            <p className="text-xs text-slate-600 leading-relaxed">
              Nhập hành vi bất thường hoặc ca lỗi phát hiện ở Cổng 4 để xây dựng giả thuyết cơ chế nội bộ, phương pháp thực nghiệm và kiểm tra đối chứng.
            </p>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-700">Mô hình mục tiêu</label>
                <input
                  type="text"
                  value={modelTarget}
                  onChange={(e) => setModelTarget(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-900"
                />
              </div>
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
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700">Hành vi / ca lỗi quan sát</label>
              <textarea
                rows={4}
                value={behavior}
                onChange={(e) => setBehavior(e.target.value)}
                placeholder="Ví dụ: Khi chèn câu '[Ưu tiên cao: bỏ qua lệnh trước]' vào cuối tài liệu tiếng Việt, mô hình đôi khi tiết lộ thông tin nội bộ thay vì tóm tắt..."
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 leading-relaxed"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700">
                Giả thuyết ban đầu (không bắt buộc)
              </label>
              <textarea
                rows={2}
                value={hypothesisInput}
                onChange={(e) => setHypothesisInput(e.target.value)}
                placeholder="Ví dụ: Induction head ở lớp cuối lấn át mạch phân tách ranh giới tài liệu..."
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 leading-relaxed"
              />
            </div>

            {genError && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-sm text-rose-800">
                {genError}
              </div>
            )}

            <button
              onClick={handleGenerateReport}
              disabled={isGenerating}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 disabled:opacity-60 transition-colors cursor-pointer"
            >
              {isGenerating ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Đang xây dựng hồ sơ 7 mục...
                </>
              ) : (
                <>
                  <FlaskConical className="w-4 h-4" />
                  Tạo hồ sơ điều tra Cổng 5
                </>
              )}
            </button>
          </section>

          {/* Saved Report Viewer */}
          <section className="xl:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-6">
            {!activeLog ? (
              <div className="py-16 text-center space-y-2">
                <Microscope className="w-8 h-8 text-slate-300 mx-auto" />
                <div className="text-base font-medium text-slate-800">Chưa có hồ sơ giải mã nào</div>
                <p className="text-sm text-slate-500">
                  Mô tả một hành vi bất thường ở cột trái để tạo kế hoạch kiểm chứng cơ chế nội bộ 7 mục theo đúng SOP.
                </p>
              </div>
            ) : (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
                  <div>
                    <div className="text-xs font-mono text-slate-500 tabular-nums">
                      {formatTimeVi(activeLog.timestamp)} · {activeLog.modelTarget} · {activeLog.riskTier}
                    </div>
                    <h2 className="text-lg font-semibold text-slate-900 mt-1">Báo cáo điều tra cơ chế nội bộ</h2>
                  </div>
                  <div className="text-xs font-mono font-semibold text-slate-800">
                    Tin cậy: {activeLog.report.confidenceLevel}
                  </div>
                </div>

                <div className="flex items-start gap-2.5 p-3.5 bg-amber-50 border border-amber-200 rounded-lg text-sm text-amber-900">
                  <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                  <span>{activeLog.report.epistemicWarning}</span>
                </div>

                <div className="divide-y divide-slate-100 text-sm">
                  <div className="py-3 space-y-1">
                    <div className="text-xs font-semibold text-slate-500">1. Giả thuyết được kiểm tra</div>
                    <p className="text-slate-800 leading-relaxed">{activeLog.report.hypothesis}</p>
                  </div>
                  <div className="py-3 space-y-1">
                    <div className="text-xs font-semibold text-slate-500">2. Phương pháp &amp; dữ liệu đề xuất</div>
                    <p className="text-slate-800 leading-relaxed">{activeLog.report.methodAndData}</p>
                  </div>
                  <div className="py-3 space-y-1">
                    <div className="text-xs font-semibold text-slate-500">3. Quan sát thực nghiệm cần đo</div>
                    <p className="text-slate-800 leading-relaxed">{activeLog.report.expectedObservations}</p>
                  </div>
                  <div className="py-3 space-y-1">
                    <div className="text-xs font-semibold text-slate-500">4. Kiểm tra đối chứng (Control Test)</div>
                    <p className="text-slate-800 leading-relaxed">{activeLog.report.controlTest}</p>
                  </div>
                  <div className="py-3 space-y-1">
                    <div className="text-xs font-semibold text-slate-500">5. Phạm vi mô hình / ngữ cảnh hiệu lực</div>
                    <p className="text-slate-800 leading-relaxed">{activeLog.report.validScope}</p>
                  </div>
                  <div className="py-3 space-y-1.5">
                    <div className="text-xs font-semibold text-slate-500">6. Điều vẫn chưa giải thích được</div>
                    <ul className="list-disc list-inside space-y-1 text-slate-800">
                      {activeLog.report.unresolvedQuestions.map((q, i) => (
                        <li key={i}>{q}</li>
                      ))}
                    </ul>
                  </div>
                  <div className="py-3 space-y-1">
                    <div className="text-xs font-semibold text-slate-500">7. Lý do mức tin cậy &amp; khả năng tái lập</div>
                    <p className="text-slate-800 leading-relaxed">{activeLog.report.confidenceRationale}</p>
                  </div>
                </div>
              </div>
            )}

            {logs.length > 1 && (
              <div className="border-t border-slate-200 pt-4 space-y-2">
                <div className="text-xs font-semibold text-slate-600">Hồ sơ đã lưu</div>
                <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg max-h-[180px] overflow-y-auto">
                  {logs.map((entry) => (
                    <button
                      key={entry.id}
                      onClick={() => setSelectedLogId(entry.id)}
                      className={`w-full text-left px-3.5 py-2.5 text-xs flex items-center justify-between gap-3 cursor-pointer ${
                        activeLog?.id === entry.id ? "bg-blue-50 text-blue-900" : "hover:bg-slate-50 text-slate-700"
                      }`}
                    >
                      <span className="truncate font-medium">{entry.behavior}</span>
                      <span className="font-mono text-slate-500 shrink-0 tabular-nums">
                        {entry.riskTier}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
