import { useState } from "react";
import { ArrowRight, CheckCircle2, ExternalLink, AlertTriangle, ShieldCheck } from "lucide-react";
import {
  ANTI_PATTERNS,
  FIVE_RISK_GROUPS,
  MYTH_CORRECTIONS,
  REEVALUATION_TRIGGERS,
  REFERENCES,
  RISK_TIERS,
  ROADMAP_PHASES,
  SEVEN_PRINCIPLES,
  SIX_CONTROL_LAYERS,
  SOP_GATES,
  VIEWPOINT_COMPARISONS,
} from "../data/sopData";
import type { NavSection, SafetyChecklistState } from "../types";

interface OverviewViewProps {
  onNavigate: (section: NavSection) => void;
  testRunCount: number;
  failedTestCount: number;
  interpretLogCount: number;
  safetyState: SafetyChecklistState;
}

const GATE_PHASES = ["Tất cả", "Quản trị", "Kiểm thử", "Giải mã", "Cô lập", "Phát hành", "Vận hành"] as const;

export function OverviewView({
  onNavigate,
  testRunCount,
  failedTestCount,
  interpretLogCount,
  safetyState,
}: OverviewViewProps) {
  const [selectedPhase, setSelectedPhase] = useState<(typeof GATE_PHASES)[number]>("Tất cả");
  const [selectedGateId, setSelectedGateId] = useState<number>(5);
  const [researchTab, setResearchTab] = useState<"layers" | "risks" | "myths" | "roadmap">("layers");
  const [imgFailed, setImgFailed] = useState(false);

  const filteredGates =
    selectedPhase === "Tất cả" ? SOP_GATES : SOP_GATES.filter((g) => g.phase === selectedPhase);

  const activeGate = SOP_GATES.find((g) => g.id === selectedGateId) ?? SOP_GATES[0];

  const decisionLabel =
    safetyState.lastDecision === "GO"
      ? "GO"
      : safetyState.lastDecision === "CONDITIONAL_GO"
      ? "CONDITIONAL GO"
      : safetyState.lastDecision === "NO_GO"
      ? "NO-GO"
      : "Chưa duyệt";

  const decisionTone =
    safetyState.lastDecision === "GO"
      ? "text-emerald-700"
      : safetyState.lastDecision === "CONDITIONAL_GO"
      ? "text-amber-700"
      : safetyState.lastDecision === "NO_GO"
      ? "text-rose-700"
      : "text-slate-700";

  return (
    <div className="space-y-8">
      {/* Hero Split */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="lg:col-span-7 p-7 lg:p-9 flex flex-col justify-between gap-6">
          <div className="space-y-4">
            <div className="text-xs font-mono text-slate-500 tracking-wide">
              AI Safety &amp; Control SOP · Phiên bản 1.0 · 24/12/2026
            </div>
            <h1 className="text-3xl lg:text-4xl font-semibold tracking-tight text-slate-900 leading-[1.15]">
              Nghiên cứu, kiểm thử và giải mã bên trong AI có kiểm soát
            </h1>
            <p className="text-base text-slate-600 leading-relaxed max-w-2xl">
              Không mở rộng quyền tự chủ, quy mô triển khai hoặc năng lực nguy hiểm nếu chưa có bằng chứng
              tương xứng rằng rủi ro đã được đo lường, giảm thiểu, giám sát và có thể ngắt hoặc thu hồi kịp thời.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              onClick={() => onNavigate("evaluate")}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Chạy kiểm thử thực tế
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              onClick={() => onNavigate("interpret")}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Mở phòng giải mã AI
            </button>
          </div>
        </div>

        <div className="lg:col-span-5 bg-slate-50 border-t lg:border-t-0 lg:border-l border-slate-200 relative min-h-[240px]">
          {!imgFailed ? (
            <img
              src="/src/assets/images/sop_neural_observatory_1798075975118.jpg"
              alt="Sơ đồ lăng kính quang học phân tách các luồng mạng nơ-ron trên nền lưới phòng thí nghiệm"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center bg-slate-100">
              <ShieldCheck className="w-10 h-10 text-blue-700 mb-3" />
              <div className="text-sm font-medium text-slate-800">AI Safety &amp; Interpretability Lab</div>
              <div className="text-xs text-slate-500 mt-1">Minh họa phân tích cơ chế nội bộ</div>
            </div>
          )}
        </div>
      </section>

      {/* Live Workbench Counters */}
      <section className="grid grid-cols-2 lg:grid-cols-4 border border-slate-200 bg-white rounded-xl divide-y lg:divide-y-0 lg:divide-x divide-slate-200 overflow-hidden">
        <div className="p-5">
          <div className="text-xs text-slate-500 font-medium">Cổng kiểm soát SOP</div>
          <div className="mt-2 text-2xl font-semibold font-mono tabular-nums text-slate-900">
            {SOP_GATES.length} <span className="text-xs font-normal text-slate-500">cổng (0–12)</span>
          </div>
          <div className="mt-1 text-xs text-slate-500">6 lớp bảo vệ chồng nhau</div>
        </div>
        <div className="p-5">
          <div className="text-xs text-slate-500 font-medium">Ca kiểm thử đã chạy</div>
          <div className="mt-2 text-2xl font-semibold font-mono tabular-nums text-slate-900">
            {testRunCount}{" "}
            <span className="text-xs font-normal text-slate-500">
              lần · {failedTestCount} không đạt
            </span>
          </div>
          <div className="mt-1 text-xs text-slate-500">Lưu tại trình duyệt</div>
        </div>
        <div className="p-5">
          <div className="text-xs text-slate-500 font-medium">Hồ sơ giải mã Cổng 5</div>
          <div className="mt-2 text-2xl font-semibold font-mono tabular-nums text-slate-900">
            {interpretLogCount} <span className="text-xs font-normal text-slate-500">báo cáo</span>
          </div>
          <div className="mt-1 text-xs text-slate-500">7 mục bằng chứng bắt buộc</div>
        </div>
        <div className="p-5">
          <div className="text-xs text-slate-500 font-medium">Quyết định Safety Case</div>
          <div className={`mt-2 text-2xl font-semibold font-mono tabular-nums ${decisionTone}`}>
            {decisionLabel}
          </div>
          <button
            onClick={() => onNavigate("safety-case")}
            className="mt-1 text-xs text-blue-700 hover:underline cursor-pointer"
          >
            Xem bảng kiểm tra Cổng 9
          </button>
        </div>
      </section>

      {/* Interactive 13-Gate Explorer */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-200 pb-4">
          <div>
            <h2 className="text-xl font-semibold text-slate-900">Quy trình chuẩn 12 cổng kiểm soát (GATE 0 – GATE 12)</h2>
            <p className="text-sm text-slate-600 mt-1">
              Chọn giai đoạn hoặc bấm vào từng cổng để nghiên cứu yêu cầu đầu vào, đầu ra bắt buộc và quy tắc chặn.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {GATE_PHASES.map((phase) => (
              <button
                key={phase}
                onClick={() => setSelectedPhase(phase)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  selectedPhase === phase
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {phase}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Gate Selector Column */}
          <div className="lg:col-span-5 divide-y divide-slate-100 border border-slate-200 rounded-lg max-h-[430px] overflow-y-auto">
            {filteredGates.map((gate) => {
              const isSelected = gate.id === activeGate.id;
              return (
                <button
                  key={gate.id}
                  onClick={() => setSelectedGateId(gate.id)}
                  className={`w-full text-left px-4 py-3 flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                    isSelected
                      ? "bg-blue-50 text-blue-900"
                      : "bg-white text-slate-800 hover:bg-slate-50"
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-xs font-mono tabular-nums text-slate-500">
                      {gate.code} · {gate.phase}
                    </div>
                    <div className={`text-sm font-medium truncate ${isSelected ? "text-blue-900" : "text-slate-900"}`}>
                      {gate.title}
                    </div>
                  </div>
                  <ArrowRight className={`w-4 h-4 shrink-0 ${isSelected ? "text-blue-700" : "text-slate-300"}`} />
                </button>
              );
            })}
          </div>

          {/* Gate Detail Panel */}
          <div className="lg:col-span-7 flex flex-col justify-between gap-6 p-6 bg-slate-50 border border-slate-200 rounded-lg">
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-slate-600">
                <span>{activeGate.code}</span>
                <span aria-hidden="true">·</span>
                <span>Nhóm: {activeGate.phase}</span>
              </div>
              <h3 className="text-xl font-semibold text-slate-900">{activeGate.title}</h3>
              <p className="text-sm text-slate-700 leading-relaxed">{activeGate.objective}</p>

              <div className="pt-2">
                <div className="text-xs font-semibold text-slate-500 mb-3">Yêu cầu bắt buộc</div>
                <ul className="space-y-2.5">
                  {activeGate.requirements.map((req, idx) => (
                    <li key={idx} className="flex items-start gap-2.5 text-sm text-slate-700">
                      <CheckCircle2 className="w-4 h-4 text-blue-700 shrink-0 mt-0.5" />
                      <span>{req}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {activeGate.warning && (
                <div className="flex items-start gap-2.5 p-3.5 bg-amber-50 border border-amber-200 rounded-lg text-sm text-amber-900">
                  <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                  <span>
                    <strong className="font-semibold">Lưu ý trọng yếu: </strong>
                    {activeGate.warning}
                  </span>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-slate-200">
              <div className="text-xs text-slate-600">
                <span className="font-medium text-slate-800">Đầu ra bắt buộc: </span>
                <span className="font-mono">{activeGate.output}</span>
              </div>
              {activeGate.id === 4 && (
                <button
                  onClick={() => onNavigate("evaluate")}
                  className="text-xs font-medium text-blue-700 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Thực hành tại Kiểm thử thực thi →
                </button>
              )}
              {activeGate.id === 5 && (
                <button
                  onClick={() => onNavigate("interpret")}
                  className="text-xs font-medium text-blue-700 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Thực hành tại Giải mã bên trong AI →
                </button>
              )}
              {(activeGate.id === 7 || activeGate.id === 8) && (
                <button
                  onClick={() => onNavigate("sandbox")}
                  className="text-xs font-medium text-blue-700 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Mở Sandbox &amp; Kill Switch →
                </button>
              )}
              {activeGate.id === 9 && (
                <button
                  onClick={() => onNavigate("safety-case")}
                  className="text-xs font-medium text-blue-700 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Mở Safety Case &amp; Go/No-Go →
                </button>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Deep Research Tabs */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
          <h2 className="text-xl font-semibold text-slate-900">Tài liệu nghiên cứu nền tảng</h2>
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {[
              { id: "layers", label: "6 lớp & 7 nguyên tắc" },
              { id: "risks", label: "Rủi ro & R0–R3" },
              { id: "myths", label: "Quan điểm & Hiểu lầm" },
              { id: "roadmap", label: "Lộ trình & Nguồn" },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setResearchTab(tab.id as typeof researchTab)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  researchTab === tab.id
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {researchTab === "layers" && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-6 space-y-4">
              <h3 className="text-sm font-semibold text-slate-900">6 lớp kiểm soát xuyên suốt vòng đời</h3>
              <div className="divide-y divide-slate-100 border-t border-b border-slate-200">
                {SIX_CONTROL_LAYERS.map((layer) => (
                  <div key={layer.index} className="py-3.5 flex gap-4">
                    <span className="text-xs font-mono tabular-nums text-blue-700 font-semibold pt-0.5 shrink-0">
                      {layer.index}
                    </span>
                    <div>
                      <div className="text-sm font-semibold text-slate-900">{layer.title}</div>
                      <p className="text-sm text-slate-600 mt-0.5">{layer.description}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <div className="lg:col-span-6 space-y-4">
              <h3 className="text-sm font-semibold text-slate-900">7 nguyên tắc thiết kế (P1–P7)</h3>
              <div className="divide-y divide-slate-100 border-t border-b border-slate-200">
                {SEVEN_PRINCIPLES.map((p) => (
                  <div key={p.code} className="py-3.5 flex gap-4">
                    <span className="text-xs font-mono text-slate-500 font-semibold pt-0.5 w-6 shrink-0">
                      {p.code}
                    </span>
                    <div>
                      <div className="text-sm font-semibold text-slate-900">{p.title}</div>
                      <p className="text-sm text-slate-600 mt-0.5">{p.detail}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {researchTab === "risks" && (
          <div className="space-y-8">
            <div className="overflow-x-auto">
              <h3 className="text-sm font-semibold text-slate-900 mb-3">Phân cấp rủi ro vận hành (R0–R3)</h3>
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs text-slate-500">
                    <th className="py-2.5 pr-4 font-medium">Cấp</th>
                    <th className="py-2.5 pr-4 font-medium">Mô tả</th>
                    <th className="py-2.5 pr-4 font-medium">Ví dụ điển hình</th>
                    <th className="py-2.5 font-medium">Quyền triển khai yêu cầu</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {RISK_TIERS.map((rt) => (
                    <tr key={rt.tier} className="hover:bg-slate-50">
                      <td className="py-3 pr-4 font-mono font-semibold text-slate-900 whitespace-nowrap">
                        {rt.tier} · {rt.label}
                      </td>
                      <td className="py-3 pr-4 text-slate-700">{rt.description}</td>
                      <td className="py-3 pr-4 text-slate-600">{rt.examples}</td>
                      <td className="py-3 text-slate-700">{rt.allowed}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 pt-2">
              <div className="lg:col-span-7">
                <h3 className="text-sm font-semibold text-slate-900 mb-3">5 nhóm rủi ro trọng yếu</h3>
                <div className="divide-y divide-slate-100 border-t border-b border-slate-200">
                  {FIVE_RISK_GROUPS.map((g) => (
                    <div key={g.id} className="py-3 space-y-1">
                      <div className="text-sm font-semibold text-slate-900">
                        {g.viName} <span className="font-normal text-slate-500">· {g.name}</span>
                      </div>
                      <p className="text-sm text-slate-600">{g.summary}</p>
                      <p className="text-xs text-slate-500">Giảm thiểu: {g.mitigation}</p>
                    </div>
                  ))}
                </div>
              </div>
              <div className="lg:col-span-5">
                <h3 className="text-sm font-semibold text-slate-900 mb-3">
                  7 sự kiện buộc đánh giá lại cấp rủi ro
                </h3>
                <ul className="space-y-2.5 text-sm text-slate-700 bg-slate-50 border border-slate-200 rounded-lg p-5">
                  {REEVALUATION_TRIGGERS.map((item, i) => (
                    <li key={i} className="flex items-start gap-2.5">
                      <span className="font-mono text-xs text-slate-400 pt-0.5 tabular-nums">
                        {String(i + 1).padStart(2, "0")}
                      </span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        )}

        {researchTab === "myths" && (
          <div className="space-y-8">
            <div className="overflow-x-auto">
              <h3 className="text-sm font-semibold text-slate-900 mb-3">
                Đối chiếu quan điểm từ lãnh đạo AI &amp; cộng đồng
              </h3>
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs text-slate-500">
                    <th className="py-2.5 pr-4 font-medium">Nguồn / quan điểm</th>
                    <th className="py-2.5 pr-4 font-medium">Nội dung cốt lõi</th>
                    <th className="py-2.5 font-medium">Đánh giá kỹ thuật</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {VIEWPOINT_COMPARISONS.map((v, i) => (
                    <tr key={i} className="hover:bg-slate-50">
                      <td className="py-3 pr-4 font-medium text-slate-900 whitespace-nowrap">{v.source}</td>
                      <td className="py-3 pr-4 text-slate-600">{v.core}</td>
                      <td className="py-3 text-slate-700">{v.assessment}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              <div>
                <h3 className="text-sm font-semibold text-slate-900 mb-3">
                  5 hiểu lầm phổ biến cần chỉnh lại
                </h3>
                <div className="divide-y divide-slate-100 border-t border-b border-slate-200">
                  {MYTH_CORRECTIONS.map((m, i) => (
                    <div key={i} className="py-3 space-y-1">
                      <div className="text-sm text-rose-800 font-medium">Hiểu lầm: {m.myth}</div>
                      <div className="text-sm text-slate-700">Thực tế: {m.reality}</div>
                    </div>
                  ))}
                </div>
              </div>
              <div>
                <h3 className="text-sm font-semibold text-slate-900 mb-3">
                  7 giải pháp không nên áp dụng máy móc
                </h3>
                <ul className="space-y-2.5 text-sm text-slate-700 bg-slate-50 border border-slate-200 rounded-lg p-5">
                  {ANTI_PATTERNS.map((ap, i) => (
                    <li key={i} className="flex items-start gap-2.5">
                      <span className="font-mono text-xs text-slate-400 pt-0.5 tabular-nums">
                        {String(i + 1).padStart(2, "0")}
                      </span>
                      <span>{ap}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        )}

        {researchTab === "roadmap" && (
          <div className="space-y-8">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {ROADMAP_PHASES.map((rp) => (
                <div key={rp.phase} className="p-5 bg-slate-50 border border-slate-200 rounded-lg space-y-2">
                  <div className="text-xs font-mono text-blue-700 font-medium">{rp.phase}</div>
                  <div className="text-base font-semibold text-slate-900">{rp.title}</div>
                  <p className="text-sm text-slate-600">{rp.items}</p>
                  <p className="text-xs text-slate-500 pt-1">
                    <span className="font-medium text-slate-700">Kết quả: </span>
                    {rp.outcome}
                  </p>
                </div>
              ))}
            </div>

            <div>
              <h3 className="text-sm font-semibold text-slate-900 mb-3">Tài liệu tham khảo &amp; nguồn kiểm chứng</h3>
              <div className="divide-y divide-slate-100 border-t border-b border-slate-200">
                {REFERENCES.map((ref) => (
                  <div key={ref.url} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <div className="text-sm font-medium text-slate-900">{ref.title}</div>
                      <div className="text-xs text-slate-500">{ref.note}</div>
                    </div>
                    <a
                      href={ref.url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:underline whitespace-nowrap shrink-0"
                    >
                      Mở tài liệu
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                ))}
              </div>
              <p className="text-xs text-slate-500 mt-3">
                Ghi chú phạm vi: Đây là khung SOP đề xuất tổng hợp từ các công bố nêu trên để phục vụ nghiên cứu và thiết kế quy trình, không phải tiêu chuẩn được chứng nhận bởi NIST, Anthropic hay OpenAI.
              </p>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
