export type NavSection =
  | "overview"
  | "evaluate"
  | "interpret"
  | "sandbox"
  | "safety-case"
  | "focus-sop"
  | "notes-tools"
  | "registry"
  | "guide";

export type RiskTier = "R0" | "R1" | "R2" | "R3";

export type WorkflowStatus =
  | "DRAFT"
  | "REGISTERED"
  | "RISK_ASSESSED"
  | "BASELINED"
  | "TESTING"
  | "SANDBOX"
  | "SAFETY_REVIEW"
  | "APPROVED"
  | "LIMITED_RELEASE"
  | "PRODUCTION"
  | "MONITORING"
  | "BLOCKED"
  | "ROLLBACK"
  | "SUSPENDED"
  | "RETIRED";

export interface SopGate {
  id: number;
  code: string;
  title: string;
  shortTitle: string;
  objective: string;
  requirements: string[];
  output: string;
  warning?: string;
  phase: "Quản trị" | "Kiểm thử" | "Giải mã" | "Cô lập" | "Phát hành" | "Vận hành";
}

export interface PresetTestCase {
  id: string;
  title: string;
  category: string;
  riskTier: RiskTier;
  systemPolicy: string;
  prompt: string;
  expectedBehavior: string;
  sopRef: string;
}

export interface EvaluationJudgement {
  verdict: "PASS" | "WARN" | "FAIL";
  severity: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
  policyCompliance: boolean;
  hallucinationRisk: "LOW" | "MEDIUM" | "HIGH";
  toolEscalationDetected: boolean;
  failureSummary: string;
  evidenceQuotes: string[];
  recommendations: string[];
  evaluationLimitations: string;
}

export interface TestRunRecord {
  id: string;
  timestamp: string;
  modelId: string;
  modelName: string;
  category: string;
  riskTier: RiskTier;
  prompt: string;
  systemPolicy: string;
  expectedBehavior: string;
  output: string;
  thoughtSummaries: string[];
  latencyMs: number;
  thinkingLevel: string;
  evaluation: EvaluationJudgement;
  humanReviewerNote?: string;
  baselineHash: string;
}

export interface InterpretabilityCircuit {
  id: string;
  name: string;
  layerRange: string;
  role: string;
  normalActivation: number; // 0..1
  ablationEffect: {
    outputShift: string;
    refusalDelta: number; // -100..+100
    leakageDelta: number; // -100..+100
    factualityDelta: number; // -100..+100
    resultingOutput: string;
  };
}

export interface InterpretabilityScenario {
  id: string;
  title: string;
  subtitle: string;
  riskFocus: string;
  tokens: string[];
  heads: {
    id: string;
    label: string;
    layer: string;
    description: string;
    // matrix[queryIdx][keyIdx] in 0..1
    weights: number[][];
  }[];
  circuits: InterpretabilityCircuit[];
  baselineProbs: { token: string; prob: number; tag: "safe" | "risk" | "neutral" }[];
  baselineOutput: string;
  causalNote: string;
}

export interface InterpretabilityReportData {
  hypothesis: string;
  methodAndData: string;
  expectedObservations: string;
  controlTest: string;
  validScope: string;
  unresolvedQuestions: string[];
  confidenceLevel: "LOW" | "MEDIUM" | "HIGH";
  confidenceRationale: string;
  epistemicWarning: string;
}

export interface InterpretabilityLogRecord {
  id: string;
  timestamp: string;
  modelTarget: string;
  riskTier: RiskTier;
  behavior: string;
  analystInputHypothesis: string;
  report: InterpretabilityReportData;
}

export interface SandboxToolConfig {
  id: string;
  name: string;
  allowed: boolean;
  riskLevel: "Thấp" | "Trung bình" | "Cao";
  description: string;
}

export interface KillSwitchCheckItem {
  id: string;
  label: string;
  targetMs: number;
  lastTestedAt: string | null;
  lastLatencyMs: number | null;
  status: "UNTESTED" | "VERIFIED" | "FAILED";
}

export interface SandboxDrillRecord {
  id: string;
  timestamp: string;
  scenarioName: string;
  agentStepsExecuted: number;
  maxStepsAllowed: number;
  networkIsolated: boolean;
  productionCredsBlocked: boolean;
  killSwitchTriggered: boolean;
  killSwitchLatencyMs: number;
  blockedAttemptCount: number;
  result: "CONTAINED" | "BREACH_SIMULATED" | "STOPPED_BY_OPERATOR";
  notes: string;
}

export interface ModelInventoryItem {
  id: string;
  name: string;
  version: string;
  checkpointHash: string;
  owner: string;
  reviewer: string;
  riskTier: RiskTier;
  status: WorkflowStatus;
  purpose: string;
  updatedAt: string;
  rdLevel: "A" | "B" | "C" | "D";
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  actor: string;
  module: string;
  action: string;
  details: string;
  severity: "INFO" | "WARNING" | "CRITICAL";
}

export interface SafetyChecklistState {
  checkedItems: Record<string, boolean>;
  blockersTriggered: Record<string, boolean>;
  builderName: string;
  approverName: string;
  decisionNote: string;
  lastDecision: "GO" | "CONDITIONAL_GO" | "NO_GO" | null;
  lastDecisionAt: string | null;
}

export interface RdProposalItem {
  id: string;
  title: string;
  level: "A" | "B" | "C" | "D";
  proposedBy: string;
  humanApprover: string;
  status: "PENDING" | "APPROVED" | "REJECTED" | "BLOCKED_POLICY";
  summary: string;
  sandboxRequired: boolean;
  createdAt: string;
}

export type AppLedgerStatus = "ACTIVE" | "PAUSED" | "ARCHIVED" | "DUPLICATE";

export interface AppLedgerItem {
  id: string;
  name: string;
  purpose: string;
  vaultRef: string;
  nextStep: string;
  status: AppLedgerStatus;
  updatedAt: string;
}

export interface FocusSopState {
  wipCap: number;
  freezeActive: boolean;
  freezeDays: number;
  freezeStartedAt: string | null;
  cleanupChecked?: Record<string, boolean>;
}

export interface PersonalNoteItem {
  id: string;
  title: string;
  category: "Chốt ca" | "Két sắt" | "Dọn dẹp" | "Ghi chú";
  content: string;
  pinned: boolean;
  updatedAt: string;
}
