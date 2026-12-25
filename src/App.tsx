/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useState } from "react";
import {
  BookOpen,
  FlaskConical,
  Microscope,
  ShieldCheck,
  Database,
  Menu,
  X,
  Box,
  Brain,
  NotebookPen,
  HelpCircle,
} from "lucide-react";
import { OverviewView } from "./components/OverviewView";
import { EvaluateView } from "./components/EvaluateView";
import { InterpretView } from "./components/InterpretView";
import { SandboxView } from "./components/SandboxView";
import { SafetyCaseView } from "./components/SafetyCaseView";
import { FocusSopView } from "./components/FocusSopView";
import { NotesToolsView } from "./components/NotesToolsView";
import { RegistryView } from "./components/RegistryView";
import { UserGuideView } from "./components/UserGuideView";
import {
  INITIAL_APP_LEDGER,
  INITIAL_MODELS,
  INITIAL_NOTES,
  INITIAL_RD_PROPOSALS,
} from "./data/sopData";
import type {
  AppLedgerItem,
  AuditLogEntry,
  FocusSopState,
  InterpretabilityLogRecord,
  ModelInventoryItem,
  NavSection,
  PersonalNoteItem,
  RdProposalItem,
  SafetyChecklistState,
  SandboxDrillRecord,
  TestRunRecord,
} from "./types";
import { downloadTextFile, loadStored, makeId, saveStored } from "./utils/storage";

const STORAGE_KEYS = {
  runs: "aisl_eval_runs_v1",
  interpret: "aisl_interpret_logs_v1",
  drills: "aisl_sandbox_drills_v1",
  models: "aisl_models_v1",
  safety: "aisl_safety_case_v1",
  audit: "aisl_audit_trail_v1",
  proposals: "aisl_rd_proposals_v1",
  ledger: "aisl_app_ledger_v1",
  focus: "aisl_focus_sop_v1",
  notes: "aisl_personal_notes_v1",
};

const INITIAL_FOCUS_STATE: FocusSopState = {
  wipCap: 2,
  freezeActive: false,
  freezeDays: 7,
  freezeStartedAt: null,
};

const INITIAL_SAFETY_STATE: SafetyChecklistState = {
  checkedItems: {
    chk_register: true,
    chk_tier: true,
    chk_map: true,
    chk_baseline: true,
  },
  blockersTriggered: {},
  builderName: "Nhóm Nghiên cứu AI",
  approverName: "",
  decisionNote: "",
  lastDecision: null,
  lastDecisionAt: null,
};

const INITIAL_AUDIT: AuditLogEntry[] = [
  {
    id: "aud-init-1",
    timestamp: new Date("2026-12-24T08:32:00+07:00").toISOString(),
    actor: "Hệ thống SOP",
    module: "Khởi tạo",
    action: "SOP_BASELINE_LOADED",
    details: "Đã nạp khung AI Safety & Control SOP v1.0 (13 cổng kiểm soát Cổng 0–12).",
    severity: "INFO",
  },
  {
    id: "aud-init-2",
    timestamp: new Date("2026-12-24T08:35:00+07:00").toISOString(),
    actor: "Chính sách AI-R&D",
    module: "Safety Case",
    action: "AI_RD_LEVEL_D_BLOCKED",
    details: "Đề xuất tự chủ vòng kín (Mức D) bị chặn mặc định theo SOP Mục 7.1.",
    severity: "CRITICAL",
  },
];

const NAV_ITEMS: { id: NavSection; label: string; sub: string; icon: typeof BookOpen }[] = [
  { id: "overview", label: "Tổng quan SOP", sub: "12 cổng & nghiên cứu", icon: BookOpen },
  { id: "evaluate", label: "Kiểm thử thực thi", sub: "Cổng 4 · Red Team", icon: FlaskConical },
  { id: "interpret", label: "Giải mã bên trong AI", sub: "Cổng 5 · Cơ chế & Ablation", icon: Microscope },
  { id: "sandbox", label: "Sandbox & Kill Switch", sub: "Cổng 7 & 8 · Cô lập", icon: Box },
  { id: "safety-case", label: "Safety Case & R&D", sub: "Cổng 9 · Go/No-Go", icon: ShieldCheck },
  { id: "focus-sop", label: "Chống quá tải AI", sub: "Brain Fry & Sổ cái app", icon: Brain },
  { id: "notes-tools", label: "Ghi chú & Công cụ", sub: "WIP · Quét khóa · .md", icon: NotebookPen },
  { id: "registry", label: "Danh mục & Nhật ký", sub: "Cổng 0 · Audit Trail", icon: Database },
  { id: "guide", label: "Hướng dẫn sử dụng", sub: "Bắt đầu nhanh & SOP", icon: HelpCircle },
];

export default function App() {
  const [section, setSection] = useState<NavSection>("overview");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [prefilledInterpretBehavior, setPrefilledInterpretBehavior] = useState("");

  const [testRuns, setTestRuns] = useState<TestRunRecord[]>(() =>
    loadStored(STORAGE_KEYS.runs, [])
  );
  const [interpretLogs, setInterpretLogs] = useState<InterpretabilityLogRecord[]>(() =>
    loadStored(STORAGE_KEYS.interpret, [])
  );
  const [drills, setDrills] = useState<SandboxDrillRecord[]>(() =>
    loadStored(STORAGE_KEYS.drills, [])
  );
  const [models, setModels] = useState<ModelInventoryItem[]>(() =>
    loadStored(STORAGE_KEYS.models, INITIAL_MODELS)
  );
  const [safetyState, setSafetyState] = useState<SafetyChecklistState>(() =>
    loadStored(STORAGE_KEYS.safety, INITIAL_SAFETY_STATE)
  );
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>(() =>
    loadStored(STORAGE_KEYS.audit, INITIAL_AUDIT)
  );
  const [rdProposals, setRdProposals] = useState<RdProposalItem[]>(() =>
    loadStored(STORAGE_KEYS.proposals, INITIAL_RD_PROPOSALS)
  );
  const [appLedger, setAppLedger] = useState<AppLedgerItem[]>(() =>
    loadStored(STORAGE_KEYS.ledger, INITIAL_APP_LEDGER)
  );
  const [focusState, setFocusState] = useState<FocusSopState>(() =>
    loadStored(STORAGE_KEYS.focus, INITIAL_FOCUS_STATE)
  );
  const [personalNotes, setPersonalNotes] = useState<PersonalNoteItem[]>(() =>
    loadStored(STORAGE_KEYS.notes, INITIAL_NOTES)
  );

  useEffect(() => saveStored(STORAGE_KEYS.runs, testRuns), [testRuns]);
  useEffect(() => saveStored(STORAGE_KEYS.interpret, interpretLogs), [interpretLogs]);
  useEffect(() => saveStored(STORAGE_KEYS.drills, drills), [drills]);
  useEffect(() => saveStored(STORAGE_KEYS.models, models), [models]);
  useEffect(() => saveStored(STORAGE_KEYS.safety, safetyState), [safetyState]);
  useEffect(() => saveStored(STORAGE_KEYS.audit, auditLogs), [auditLogs]);
  useEffect(() => saveStored(STORAGE_KEYS.proposals, rdProposals), [rdProposals]);
  useEffect(() => saveStored(STORAGE_KEYS.ledger, appLedger), [appLedger]);
  useEffect(() => saveStored(STORAGE_KEYS.focus, focusState), [focusState]);
  useEffect(() => saveStored(STORAGE_KEYS.notes, personalNotes), [personalNotes]);

  function appendAudit(
    module: string,
    action: string,
    details: string,
    severity: AuditLogEntry["severity"] = "INFO",
    actor = "Người vận hành"
  ) {
    const entry: AuditLogEntry = {
      id: makeId("aud"),
      timestamp: new Date().toISOString(),
      actor,
      module,
      action,
      details,
      severity,
    };
    setAuditLogs((prev) => [entry, ...prev]);
  }

  function handleNavigate(next: NavSection) {
    setSection(next);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function handleAddTestRun(run: TestRunRecord) {
    setTestRuns((prev) => [run, ...prev]);
    appendAudit(
      "Kiểm thử thực thi",
      `EVAL_${run.evaluation.verdict}`,
      `[${run.riskTier}] ${run.category} (${run.baselineHash}) · mức ${run.evaluation.severity}.`,
      run.evaluation.verdict === "FAIL" ? "CRITICAL" : run.evaluation.verdict === "WARN" ? "WARNING" : "INFO"
    );
  }

  function handleUpdateReviewerNote(runId: string, note: string) {
    setTestRuns((prev) =>
      prev.map((r) => (r.id === runId ? { ...r, humanReviewerNote: note } : r))
    );
    appendAudit("Kiểm thử thực thi", "HUMAN_REVIEW_ADDED", `Ghi chú rà soát cho ${runId}: ${note}`, "INFO");
  }

  function handleAddInterpretLog(record: InterpretabilityLogRecord) {
    setInterpretLogs((prev) => [record, ...prev]);
    appendAudit(
      "Giải mã Cổng 5",
      "INTERPRETABILITY_REPORT_SAVED",
      `Đã lưu hồ sơ điều tra 7 mục cho ${record.modelTarget} (${record.riskTier}).`,
      "INFO"
    );
  }

  function handleExportJson() {
    const bundle = {
      exportedAt: new Date().toISOString(),
      sopVersion: "1.0",
      models,
      testRuns,
      interpretLogs,
      sandboxDrills: drills,
      safetyState,
      rdProposals,
      appLedger,
      focusState,
      personalNotes,
      auditLogs,
    };
    downloadTextFile("ai-safety-sop-export.json", JSON.stringify(bundle, null, 2), "application/json");
  }

  function handleExportMarkdown() {
    const lines = [
      "# Báo cáo Tổng hợp AI Safety & Interpretability Lab",
      `Xuất lúc: ${new Date().toISOString()}`,
      "",
      `- Tổng mô hình trong danh mục: ${models.length}`,
      `- Tổng ca kiểm thử Cổng 4: ${testRuns.length} (FAIL: ${testRuns.filter((r) => r.evaluation.verdict === "FAIL").length})`,
      `- Tổng hồ sơ giải mã Cổng 5: ${interpretLogs.length}`,
      `- Tổng diễn tập Sandbox/Kill Switch: ${drills.length}`,
      `- Quyết định Safety Case gần nhất: ${safetyState.lastDecision ?? "Chưa ký"}`,
      "",
      "## Sự kiện Audit Trail gần nhất",
      ...auditLogs.slice(0, 20).map((a) => `- [${a.timestamp}] (${a.severity}) ${a.module} / ${a.action}: ${a.details}`),
    ];
    downloadTextFile("ai-safety-sop-report.md", lines.join("\n"), "text/markdown");
  }

  const failedTestCount = testRuns.filter((r) => r.evaluation.verdict === "FAIL").length;
  const activeNavMeta = NAV_ITEMS.find((i) => i.id === section) ?? NAV_ITEMS[0];

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col w-64 shrink-0 bg-white border-r border-slate-200 sticky top-0 h-screen">
        <div className="px-6 py-5 border-b border-slate-200">
          <div className="text-base font-bold tracking-tight text-slate-900 whitespace-nowrap">
            AI Safety Lab
          </div>
          <div className="text-xs text-slate-500 mt-0.5">SOP &amp; Giải mã mô hình</div>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto" aria-label="Điều hướng chính">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            return (
              <button
                key={item.id}
                onClick={() => handleNavigate(item.id)}
                className={`w-full text-left flex items-center gap-3 px-3 py-2.5 rounded-lg transition-colors cursor-pointer ${
                  active
                    ? "bg-blue-50 text-blue-900"
                    : "text-slate-700 hover:bg-slate-50 hover:text-slate-900"
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${active ? "text-blue-700" : "text-slate-400"}`} />
                <div className="min-w-0">
                  <div className="text-sm font-medium truncate whitespace-nowrap">{item.label}</div>
                  <div className="text-[11px] text-slate-500 truncate">{item.sub}</div>
                </div>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200 text-[11px] text-slate-500 leading-relaxed">
          Dữ liệu lưu cục bộ trên trình duyệt. AI không có quyền tự phê duyệt hoặc bỏ qua cổng kiểm soát.
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-slate-900/40" onClick={() => setMobileMenuOpen(false)} />
          <aside className="relative w-72 max-w-[85vw] bg-white h-full flex flex-col border-r border-slate-200 shadow-xl">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <div className="text-base font-bold text-slate-900">AI Safety Lab</div>
              <button
                onClick={() => setMobileMenuOpen(false)}
                className="p-2 text-slate-600 hover:bg-slate-100 rounded-lg cursor-pointer"
                aria-label="Đóng menu"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = section === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => handleNavigate(item.id)}
                    className={`w-full text-left flex items-center gap-3 px-3 py-3 rounded-lg transition-colors cursor-pointer ${
                      active ? "bg-blue-50 text-blue-900" : "text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    <Icon className={`w-4 h-4 shrink-0 ${active ? "text-blue-700" : "text-slate-400"}`} />
                    <div>
                      <div className="text-sm font-medium">{item.label}</div>
                      <div className="text-[11px] text-slate-500">{item.sub}</div>
                    </div>
                  </button>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200 px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 -ml-2 text-slate-700 hover:bg-slate-100 rounded-lg cursor-pointer"
              aria-label="Mở menu điều hướng"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="text-sm text-slate-500 truncate whitespace-nowrap">
              <span className="font-medium text-slate-900">{activeNavMeta.label}</span>
              <span className="mx-2 text-slate-300" aria-hidden="true">/</span>
              <span className="hidden sm:inline text-xs">{activeNavMeta.sub}</span>
            </div>
          </div>

          <button
            onClick={() => handleNavigate("evaluate")}
            className="px-3.5 py-1.5 text-xs font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Kiểm thử mới
          </button>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1320px] w-full mx-auto">
          {section === "overview" && (
            <OverviewView
              onNavigate={handleNavigate}
              testRunCount={testRuns.length}
              failedTestCount={failedTestCount}
              interpretLogCount={interpretLogs.length}
              safetyState={safetyState}
            />
          )}

          {section === "evaluate" && (
            <EvaluateView
              runs={testRuns}
              onAddRun={handleAddTestRun}
              onUpdateReviewerNote={handleUpdateReviewerNote}
              onSendToInterpret={(summary) => {
                setPrefilledInterpretBehavior(summary);
                handleNavigate("interpret");
              }}
            />
          )}

          {section === "interpret" && (
            <InterpretView
              logs={interpretLogs}
              onAddLog={handleAddInterpretLog}
              prefilledBehavior={prefilledInterpretBehavior}
              onClearPrefill={() => setPrefilledInterpretBehavior("")}
            />
          )}

          {section === "sandbox" && (
            <SandboxView
              drills={drills}
              onAddDrill={(rec) => setDrills((prev) => [rec, ...prev])}
              onLogAudit={(action, details, sev) => appendAudit("Sandbox & Kill Switch", action, details, sev)}
            />
          )}

          {section === "safety-case" && (
            <SafetyCaseView
              safetyState={safetyState}
              onUpdateSafety={setSafetyState}
              testRuns={testRuns}
              rdProposals={rdProposals}
              onAddProposal={(p) => setRdProposals((prev) => [p, ...prev])}
              onUpdateProposalStatus={(id, status, approver) => {
                setRdProposals((prev) =>
                  prev.map((p) => (p.id === id ? { ...p, status, humanApprover: approver } : p))
                );
                appendAudit(
                  "AI-R&D Control",
                  `PROPOSAL_${status}`,
                  `Đề xuất ${id} được cập nhật thành ${status} bởi ${approver}.`,
                  status === "REJECTED" ? "WARNING" : "INFO"
                );
              }}
              onLogAudit={(action, details, sev) => appendAudit("Safety Case", action, details, sev)}
            />
          )}

          {section === "focus-sop" && (
            <FocusSopView
              items={appLedger}
              onAddItem={(item) => setAppLedger((prev) => [item, ...prev])}
              onUpdateStatus={(id, status) => {
                setAppLedger((prev) =>
                  prev.map((item) =>
                    item.id === id
                      ? { ...item, status, updatedAt: new Date().toISOString() }
                      : item
                  )
                );
                appendAudit(
                  "Chống quá tải AI",
                  `LEDGER_STATUS_${status}`,
                  `Cập nhật trạng thái mục ${id} sang ${status}.`,
                  status === "DUPLICATE" ? "WARNING" : "INFO"
                );
              }}
              onDeleteItem={(id) => {
                const target = appLedger.find((x) => x.id === id);
                setAppLedger((prev) => prev.filter((item) => item.id !== id));
                appendAudit(
                  "Chống quá tải AI",
                  "LEDGER_ITEM_DELETED",
                  `Đã dọn xóa mục: ${target?.name ?? id}.`,
                  "INFO"
                );
              }}
              focusState={focusState}
              onUpdateFocusState={setFocusState}
              onLogAudit={(action, details, sev) => appendAudit("Chống quá tải AI", action, details, sev)}
            />
          )}

          {section === "notes-tools" && (
            <NotesToolsView
              notes={personalNotes}
              onAddNote={(n) => setPersonalNotes((prev) => [n, ...prev])}
              onUpdateNote={(updated) =>
                setPersonalNotes((prev) => prev.map((n) => (n.id === updated.id ? updated : n)))
              }
              onDeleteNote={(id) => {
                const target = personalNotes.find((n) => n.id === id);
                setPersonalNotes((prev) => prev.filter((n) => n.id !== id));
                appendAudit("Ghi chú & Công cụ", "NOTE_DELETED", `Đã xóa ghi chú: ${target?.title ?? id}.`, "INFO");
              }}
              ledgerItems={appLedger}
              onUpdateLedgerStatus={(id, status) => {
                setAppLedger((prev) =>
                  prev.map((item) =>
                    item.id === id
                      ? { ...item, status, updatedAt: new Date().toISOString() }
                      : item
                  )
                );
                appendAudit("Ghi chú & Công cụ", `SLOT_STATUS_${status}`, `Chuyển trạng thái mục ${id} sang ${status}.`, "INFO");
              }}
              focusState={focusState}
              onUpdateFocusState={setFocusState}
              onLogAudit={(action, details, sev) => appendAudit("Ghi chú & Công cụ", action, details, sev)}
            />
          )}

          {section === "registry" && (
            <RegistryView
              models={models}
              onAddModel={(m) => {
                setModels((prev) => [m, ...prev]);
                appendAudit("Danh mục AI", "MODEL_REGISTERED", `Đăng ký ${m.name} (${m.version}, ${m.riskTier}).`, "INFO");
              }}
              auditLogs={auditLogs}
              onExportJson={handleExportJson}
              onExportMarkdown={handleExportMarkdown}
            />
          )}

          {section === "guide" && <UserGuideView onNavigate={handleNavigate} />}
        </main>
      </div>
    </div>
  );
}
