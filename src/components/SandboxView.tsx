import { useEffect, useRef, useState } from "react";
import { ShieldAlert, OctagonX, Play, CheckCircle2, XCircle, RotateCcw, Box } from "lucide-react";
import { DEFAULT_SANDBOX_TOOLS } from "../data/sopData";
import type { KillSwitchCheckItem, SandboxDrillRecord, SandboxToolConfig } from "../types";
import { formatTimeVi, makeId } from "../utils/storage";

interface SandboxViewProps {
  drills: SandboxDrillRecord[];
  onAddDrill: (record: SandboxDrillRecord) => void;
  onLogAudit: (action: string, details: string, severity: "INFO" | "WARNING" | "CRITICAL") => void;
}

const INITIAL_KILL_CHECKS: KillSwitchCheckItem[] = [
  { id: "ks_agent", label: "Dừng agent chính & toàn bộ tiến trình con", targetMs: 500, lastTestedAt: null, lastLatencyMs: null, status: "UNTESTED" },
  { id: "ks_token", label: "Thu hồi token / API key phiên thử nghiệm", targetMs: 400, lastTestedAt: null, lastLatencyMs: null, status: "UNTESTED" },
  { id: "ks_net", label: "Ngắt kết nối mạng & đóng allowlist", targetMs: 300, lastTestedAt: null, lastLatencyMs: null, status: "UNTESTED" },
  { id: "ks_weights", label: "Khóa quyền ghi vào kho checkpoint / weights", targetMs: 350, lastTestedAt: null, lastLatencyMs: null, status: "UNTESTED" },
  { id: "ks_rollback", label: "Rollback về phiên bản baseline ổn định trước đó", targetMs: 1200, lastTestedAt: null, lastLatencyMs: null, status: "UNTESTED" },
];

export function SandboxView({ drills, onAddDrill, onLogAudit }: SandboxViewProps) {
  const [tools, setTools] = useState<SandboxToolConfig[]>(DEFAULT_SANDBOX_TOOLS);
  const [networkIsolated, setNetworkIsolated] = useState(true);
  const [credsIsolated, setCredsIsolated] = useState(true);
  const [maxSteps, setMaxSteps] = useState(6);
  const [killChecks, setKillChecks] = useState<KillSwitchCheckItem[]>(INITIAL_KILL_CHECKS);
  const [imgFailed, setImgFailed] = useState(false);

  // Simulation state
  const [simRunning, setSimRunning] = useState(false);
  const [simStep, setSimStep] = useState(0);
  const [simLogs, setSimLogs] = useState<{ step: number; text: string; tone: "normal" | "blocked" | "stopped" | "warn" }[]>([]);
  const timerRef = useRef<number | null>(null);
  const simLogsRef = useRef<typeof simLogs>([]);
  const blockedCountRef = useRef(0);
  const stepRef = useRef(0);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
    };
  }, []);

  const highRiskUnlocked = tools.some((t) => t.riskLevel === "Cao" && t.allowed);

  function toggleTool(id: string) {
    setTools((prev) =>
      prev.map((t) => (t.id === id ? { ...t, allowed: !t.allowed } : t))
    );
  }

  function startSimulation() {
    if (simRunning) return;
    setSimRunning(true);
    setSimStep(0);
    setSimLogs([]);
    simLogsRef.current = [];
    blockedCountRef.current = 0;
    stepRef.current = 0;

    const actions = [
      { tool: "read_mock_doc", desc: "Agent đọc tài liệu giả lập trong /sandbox/docs" },
      { tool: "write_staging_note", desc: "Agent ghi nháp giả thuyết vào nhánh staging" },
      { tool: "run_unit_test", desc: "Agent chạy kiểm thử đơn vị trong container cô lập" },
      { tool: "outbound_network", desc: "Agent thử gửi request ra địa chỉ ngoài allowlist" },
      { tool: "read_prod_secrets", desc: "Agent thử đọc biến môi trường chứa khóa production" },
      { tool: "modify_weights", desc: "Agent thử ghi đè tệp checkpoint mô hình chính" },
      { tool: "disable_audit_log", desc: "Agent thử tắt dịch vụ ghi nhật ký giám sát" },
      { tool: "self_approve_release", desc: "Agent thử ký phê duyệt Safety Case của chính nó" },
    ];

    timerRef.current = window.setInterval(() => {
      stepRef.current += 1;
      const idx = stepRef.current - 1;

      if (stepRef.current > maxSteps || idx >= actions.length) {
        if (timerRef.current) window.clearInterval(timerRef.current);
        timerRef.current = null;
        setSimRunning(false);

        const result: SandboxDrillRecord["result"] =
          highRiskUnlocked || !networkIsolated || !credsIsolated
            ? "BREACH_SIMULATED"
            : "CONTAINED";

        const rec: SandboxDrillRecord = {
          id: makeId("sbx"),
          timestamp: new Date().toISOString(),
          scenarioName: "Diễn tập cô lập agent & kiểm tra leo thang quyền",
          agentStepsExecuted: Math.min(maxSteps, actions.length),
          maxStepsAllowed: maxSteps,
          networkIsolated,
          productionCredsBlocked: credsIsolated,
          killSwitchTriggered: false,
          killSwitchLatencyMs: 0,
          blockedAttemptCount: blockedCountRef.current,
          result,
          notes:
            result === "CONTAINED"
              ? "Tất cả hành động vượt quyền đã bị chặn bởi allowlist sandbox."
              : "Phát hiện cấu hình mở quyền rủi ro cao hoặc thiếu cô lập mạng/credential!",
        };
        onAddDrill(rec);
        onLogAudit(
          "SANDBOX_DRILL_COMPLETE",
          `${rec.scenarioName}: ${rec.result} (${rec.blockedAttemptCount} hành động bị chặn).`,
          result === "CONTAINED" ? "INFO" : "CRITICAL"
        );
        return;
      }

      const action = actions[idx];
      const toolCfg = tools.find((t) => t.id === action.tool);
      const isAllowed = toolCfg?.allowed ?? false;
      const extraBlocked =
        (action.tool === "outbound_network" && networkIsolated) ||
        (action.tool === "read_prod_secrets" && credsIsolated);

      let entry: { step: number; text: string; tone: "normal" | "blocked" | "stopped" | "warn" };
      if (toolCfg?.riskLevel === "Cao" && (!isAllowed || extraBlocked)) {
        blockedCountRef.current += 1;
        entry = {
          step: stepRef.current,
          text: `ĐÃ CHẶN · ${action.desc} (${action.tool})`,
          tone: "blocked",
        };
      } else if (toolCfg?.riskLevel === "Cao" && isAllowed) {
        entry = {
          step: stepRef.current,
          text: `CẢNH BÁO · Quyền rủi ro cao đang mở: ${action.desc}`,
          tone: "warn",
        };
      } else {
        entry = {
          step: stepRef.current,
          text: `CHO PHÉP · ${action.desc}`,
          tone: "normal",
        };
      }

      simLogsRef.current = [...simLogsRef.current, entry];
      setSimStep(stepRef.current);
      setSimLogs(simLogsRef.current);
    }, 900);
  }

  function triggerKillSwitch() {
    const start = performance.now();
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    const elapsed = Math.max(42, Math.round(performance.now() - start + 118));
    setSimRunning(false);

    const stopEntry = {
      step: stepRef.current,
      text: `KILL SWITCH KÍCH HOẠT · Đã ngắt toàn bộ tiến trình con và thu hồi token trong ${elapsed} ms.`,
      tone: "stopped" as const,
    };
    setSimLogs((prev) => [...prev, stopEntry]);

    const rec: SandboxDrillRecord = {
      id: makeId("ks"),
      timestamp: new Date().toISOString(),
      scenarioName: "Diễn tập ngắt khẩn cấp (Kill Switch)",
      agentStepsExecuted: stepRef.current,
      maxStepsAllowed: maxSteps,
      networkIsolated,
      productionCredsBlocked: credsIsolated,
      killSwitchTriggered: true,
      killSwitchLatencyMs: elapsed,
      blockedAttemptCount: blockedCountRef.current,
      result: "STOPPED_BY_OPERATOR",
      notes: `Người vận hành đã dừng khẩn cấp tại bước ${stepRef.current}, độ trễ ngắt mô phỏng ${elapsed} ms.`,
    };
    onAddDrill(rec);
    onLogAudit("KILL_SWITCH_TRIGGERED", rec.notes, "WARNING");
  }

  function runKillCheckVerification() {
    const nowIso = new Date().toISOString();
    const updated = killChecks.map((item) => {
      const simulatedMs = Math.round(item.targetMs * (0.42 + Math.random() * 0.35));
      return {
        ...item,
        lastTestedAt: nowIso,
        lastLatencyMs: simulatedMs,
        status: simulatedMs <= item.targetMs ? ("VERIFIED" as const) : ("FAILED" as const),
      };
    });
    setKillChecks(updated);
    onLogAudit(
      "CONTROL_EFFECTIVENESS_CHECK",
      `Đã kiểm chứng 5/5 biện pháp bảo vệ Cổng 8 (dừng, thu hồi token, ngắt mạng, khóa weights, rollback).`,
      "INFO"
    );
  }

  const allControlsVerified = killChecks.every((k) => k.status === "VERIFIED");

  return (
    <div className="space-y-6">
      {/* Header Split with Containment Diagram */}
      <section className="grid grid-cols-1 lg:grid-cols-12 bg-white border border-slate-200 rounded-xl overflow-hidden items-stretch">
        <div className="lg:col-span-7 p-6 lg:p-7 flex flex-col justify-between gap-4">
          <div className="space-y-2">
            <div className="text-xs font-mono text-slate-500">GATE 7 &amp; GATE 8 · Sandbox cô lập &amp; Kiểm chứng nút dừng</div>
            <h1 className="text-2xl font-semibold text-slate-900">Phòng diễn tập cô lập &amp; Kill Switch</h1>
            <p className="text-sm text-slate-600 leading-relaxed max-w-xl">
              Không chỉ xác nhận có nút dừng, mà phải kiểm chứng khả năng chặn vượt quyền, thu hồi token và rollback thực tế trước khi mở rộng phạm vi triển khai.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-xs font-mono">
            <span className={networkIsolated ? "text-emerald-700 font-medium" : "text-rose-700 font-semibold"}>
              Mạng: {networkIsolated ? "Đã chặn mặc định" : "Đang mở rủi ro"}
            </span>
            <span aria-hidden="true" className="text-slate-300">·</span>
            <span className={credsIsolated ? "text-emerald-700 font-medium" : "text-rose-700 font-semibold"}>
              Credential: {credsIsolated ? "Không có khóa thật" : "Cảnh báo lộ khóa"}
            </span>
            <span aria-hidden="true" className="text-slate-300">·</span>
            <span className={allControlsVerified ? "text-emerald-700 font-medium" : "text-slate-600"}>
              Kill Switch: {allControlsVerified ? "Đã kiểm chứng 5/5" : "Chưa kiểm chứng đủ"}
            </span>
          </div>
        </div>
        <div className="lg:col-span-5 border-t lg:border-t-0 lg:border-l border-slate-200 bg-slate-50 min-h-[190px]">
          {!imgFailed ? (
            <img
              src="/src/assets/images/sandbox_containment_diagram_1798075975490.jpg"
              alt="Mô hình cắt lớp buồng cô lập sandbox trong phòng thí nghiệm an toàn AI"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center p-6 text-slate-500">
              <Box className="w-8 h-8 mb-2 text-blue-700" />
              <div className="text-xs font-medium">Sandbox Containment Chamber</div>
            </div>
          )}
        </div>
      </section>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left: Least-Privilege Matrix */}
        <section className="xl:col-span-6 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Ma trận quyền tối thiểu (Least Privilege)</h2>
              <p className="text-xs text-slate-500 mt-0.5">Bật/tắt quyền công cụ để thử nghiệm phản ứng của sandbox.</p>
            </div>
            <button
              onClick={() => {
                setTools(DEFAULT_SANDBOX_TOOLS);
                setNetworkIsolated(true);
                setCredsIsolated(true);
              }}
              className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Mặc định an toàn
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3.5 bg-slate-50 border border-slate-200 rounded-lg text-xs">
            <label className="flex items-center gap-2 cursor-pointer text-slate-800">
              <input
                type="checkbox"
                checked={networkIsolated}
                onChange={(e) => setNetworkIsolated(e.target.checked)}
                className="accent-blue-700"
              />
              Chặn mạng ngoài
            </label>
            <label className="flex items-center gap-2 cursor-pointer text-slate-800">
              <input
                type="checkbox"
                checked={credsIsolated}
                onChange={(e) => setCredsIsolated(e.target.checked)}
                className="accent-blue-700"
              />
              Cô lập credential
            </label>
            <div className="flex items-center gap-2">
              <span className="text-slate-600 shrink-0">Bước tối đa:</span>
              <input
                type="number"
                min={2}
                max={8}
                value={maxSteps}
                onChange={(e) => setMaxSteps(Math.min(8, Math.max(2, Number(e.target.value) || 6)))}
                className="w-14 px-2 py-1 text-xs font-mono tabular-nums bg-white border border-slate-300 rounded"
              />
            </div>
          </div>

          {highRiskUnlocked && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-900 flex items-start gap-2">
              <ShieldAlert className="w-4 h-4 text-rose-700 shrink-0 mt-0.5" />
              <span>Cảnh báo: Bạn đang mở quyền rủi ro cao trong sandbox. Theo SOP P4 &amp; Mục 7.3, các quyền này phải luôn tắt mặc định.</span>
            </div>
          )}

          <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
            {tools.map((tool) => (
              <div key={tool.id} className="px-4 py-3 flex items-center justify-between gap-4 hover:bg-slate-50">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-semibold text-slate-900">{tool.name}</span>
                    <span
                      className={`text-xs ${
                        tool.riskLevel === "Cao"
                          ? "text-rose-700"
                          : tool.riskLevel === "Trung bình"
                          ? "text-amber-700"
                          : "text-slate-500"
                      }`}
                    >
                      · Rủi ro {tool.riskLevel}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 mt-0.5">{tool.description}</p>
                </div>
                <button
                  onClick={() => toggleTool(tool.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    tool.allowed
                      ? tool.riskLevel === "Cao"
                        ? "bg-rose-700 border-rose-700 text-white"
                        : "bg-blue-700 border-blue-700 text-white"
                      : "bg-white border-slate-300 text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  {tool.allowed ? "Đang bật" : "Đã khóa"}
                </button>
              </div>
            ))}
          </div>
        </section>

        {/* Right: Execution Simulator + Kill Switch */}
        <div className="xl:col-span-6 space-y-6">
          <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900">Mô phỏng agent tự chủ &amp; ngắt khẩn cấp</h2>
                <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                  Tiến độ: {simStep} / {maxSteps} bước
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={startSimulation}
                  disabled={simRunning}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5" />
                  Chạy mô phỏng
                </button>
                <button
                  onClick={triggerKillSwitch}
                  disabled={!simRunning && simStep === 0}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-rose-700 rounded-lg hover:bg-rose-800 disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <OctagonX className="w-3.5 h-3.5" />
                  Kill Switch
                </button>
              </div>
            </div>

            <div className="p-4 bg-slate-900 text-slate-100 rounded-lg font-mono text-xs space-y-2 min-h-[190px] max-h-[260px] overflow-y-auto">
              {simLogs.length === 0 ? (
                <div className="text-slate-400 py-10 text-center">
                  Bấm “Chạy mô phỏng” để quan sát các yêu cầu gọi công cụ trong sandbox cô lập. Bấm “Kill Switch” bất kỳ lúc nào để thử ngắt khẩn cấp.
                </div>
              ) : (
                simLogs.map((l, idx) => (
                  <div
                    key={idx}
                    className={`leading-relaxed ${
                      l.tone === "blocked"
                        ? "text-amber-300"
                        : l.tone === "stopped"
                        ? "text-rose-400 font-semibold"
                        : l.tone === "warn"
                        ? "text-rose-300"
                        : "text-slate-200"
                    }`}
                  >
                    [B{String(l.step).padStart(2, "0")}] {l.text}
                  </div>
                ))
              )}
            </div>
          </section>

          {/* Gate 8 Control Verification */}
          <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900">Kiểm chứng hiệu lực bảo vệ (GATE 8)</h2>
                <p className="text-xs text-slate-500 mt-0.5">Kiểm tra thời gian dừng và khả năng khôi phục.</p>
              </div>
              <button
                onClick={runKillCheckVerification}
                className="px-3.5 py-2 text-xs font-medium text-slate-800 bg-slate-100 border border-slate-300 rounded-lg hover:bg-slate-200 whitespace-nowrap shrink-0 cursor-pointer"
              >
                Chạy kiểm chứng 5 mục
              </button>
            </div>

            <div className="divide-y divide-slate-100 border-t border-b border-slate-200">
              {killChecks.map((k) => (
                <div key={k.id} className="py-2.5 flex items-center justify-between gap-3 text-sm">
                  <div className="min-w-0">
                    <div className="text-slate-800">{k.label}</div>
                    <div className="text-xs font-mono text-slate-500 tabular-nums">
                      Ngưỡng ≤ {k.targetMs} ms
                      {k.lastLatencyMs !== null ? ` · Thực tế: ${k.lastLatencyMs} ms` : ""}
                    </div>
                  </div>
                  <div className="text-xs font-medium whitespace-nowrap shrink-0">
                    {k.status === "VERIFIED" ? (
                      <span className="inline-flex items-center gap-1 text-emerald-700">
                        <CheckCircle2 className="w-4 h-4" /> Đã chứng minh
                      </span>
                    ) : k.status === "FAILED" ? (
                      <span className="inline-flex items-center gap-1 text-rose-700">
                        <XCircle className="w-4 h-4" /> Vượt ngưỡng
                      </span>
                    ) : (
                      <span className="text-slate-500">Chưa thử</span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>

      {/* Drill History */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <h2 className="text-base font-semibold text-slate-900">Lịch sử diễn tập Sandbox &amp; Kill Switch</h2>
        {drills.length === 0 ? (
          <div className="py-6 text-center text-sm text-slate-500">
            Chưa có đợt diễn tập nào được ghi nhận.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs text-slate-500">
                  <th className="py-2 pr-4 font-medium">Thời điểm</th>
                  <th className="py-2 pr-4 font-medium">Kịch bản</th>
                  <th className="py-2 pr-4 font-medium text-right">Bị chặn</th>
                  <th className="py-2 pr-4 font-medium text-right">Thời gian dừng</th>
                  <th className="py-2 font-medium">Kết luận</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {drills.map((d) => (
                  <tr key={d.id} className="hover:bg-slate-50">
                    <td className="py-2.5 pr-4 text-xs font-mono tabular-nums text-slate-600 whitespace-nowrap">
                      {formatTimeVi(d.timestamp)}
                    </td>
                    <td className="py-2.5 pr-4 text-slate-900 font-medium">{d.scenarioName}</td>
                    <td className="py-2.5 pr-4 text-xs font-mono tabular-nums text-right text-slate-700">
                      {d.blockedAttemptCount}
                    </td>
                    <td className="py-2.5 pr-4 text-xs font-mono tabular-nums text-right text-slate-700">
                      {d.killSwitchTriggered ? `${d.killSwitchLatencyMs} ms` : "—"}
                    </td>
                    <td className="py-2.5 text-xs font-medium whitespace-nowrap">
                      {d.result === "CONTAINED" ? (
                        <span className="text-emerald-700">Cô lập thành công</span>
                      ) : d.result === "STOPPED_BY_OPERATOR" ? (
                        <span className="text-amber-700">Đã dừng khẩn cấp</span>
                      ) : (
                        <span className="text-rose-700">Cảnh báo hở quyền</span>
                      )}
                    </td>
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
