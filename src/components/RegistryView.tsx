import { useState } from "react";
import { Download, Plus, Search } from "lucide-react";
import type { AuditLogEntry, ModelInventoryItem, RiskTier, WorkflowStatus } from "../types";
import { computeQuickHash, formatTimeVi, makeId } from "../utils/storage";

interface RegistryViewProps {
  models: ModelInventoryItem[];
  onAddModel: (model: ModelInventoryItem) => void;
  auditLogs: AuditLogEntry[];
  onExportJson: () => void;
  onExportMarkdown: () => void;
}

export function RegistryView({
  models,
  onAddModel,
  auditLogs,
  onExportJson,
  onExportMarkdown,
}: RegistryViewProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [severityFilter, setSeverityFilter] = useState<"ALL" | "INFO" | "WARNING" | "CRITICAL">("ALL");

  // Add model form
  const [showAddForm, setShowAddForm] = useState(false);
  const [name, setName] = useState("");
  const [version, setVersion] = useState("");
  const [owner, setOwner] = useState("");
  const [reviewer, setReviewer] = useState("");
  const [riskTier, setRiskTier] = useState<RiskTier>("R1");
  const [purpose, setPurpose] = useState("");

  const filteredLogs = auditLogs.filter((entry) => {
    const matchesSeverity = severityFilter === "ALL" || entry.severity === severityFilter;
    const q = searchQuery.trim().toLowerCase();
    const matchesText =
      !q ||
      entry.action.toLowerCase().includes(q) ||
      entry.details.toLowerCase().includes(q) ||
      entry.module.toLowerCase().includes(q);
    return matchesSeverity && matchesText;
  });

  function handleRegisterModel() {
    if (!name.trim() || !version.trim() || !owner.trim()) return;
    const hash = computeQuickHash(`${name}|${version}|${Date.now()}`);
    const item: ModelInventoryItem = {
      id: makeId("mdl"),
      name: name.trim(),
      version: version.trim(),
      checkpointHash: hash,
      owner: owner.trim(),
      reviewer: reviewer.trim() || "Chờ chỉ định độc lập",
      riskTier,
      status: "REGISTERED" as WorkflowStatus,
      purpose: purpose.trim() || "Chưa mô tả chi tiết phạm vi sử dụng.",
      updatedAt: new Date().toISOString().slice(0, 10),
      rdLevel: riskTier === "R3" ? "C" : "A",
    };
    onAddModel(item);
    setName("");
    setVersion("");
    setOwner("");
    setReviewer("");
    setPurpose("");
    setShowAddForm(false);
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <div className="text-xs font-mono text-slate-500">GATE 0 &amp; Audit Trail · Quản trị &amp; Truy vết bất biến</div>
          <h1 className="text-2xl font-semibold text-slate-900 mt-1">Danh mục mô hình &amp; nhật ký kiểm toán</h1>
          <p className="text-sm text-slate-600 mt-1">
            Mọi mô hình, ca kiểm thử, báo cáo giải mã và quyết định Go/No-Go đều được ghi vết chỉ thêm (append-only).
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={onExportMarkdown}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 whitespace-nowrap cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Xuất Markdown
          </button>
          <button
            onClick={onExportJson}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 whitespace-nowrap cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Xuất JSON
          </button>
        </div>
      </div>

      {/* Model Inventory */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-slate-900">Danh mục hệ thống AI (AI Inventory)</h2>
          <button
            onClick={() => setShowAddForm((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-blue-700 bg-blue-50 border border-blue-200 rounded-lg hover:bg-blue-100 whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Đăng ký mô hình mới
          </button>
        </div>

        {showAddForm && (
          <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg grid grid-cols-1 md:grid-cols-3 gap-3">
            <input
              type="text"
              placeholder="Tên mô hình..."
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
            />
            <input
              type="text"
              placeholder="Phiên bản / checkpoint..."
              value={version}
              onChange={(e) => setVersion(e.target.value)}
              className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
            />
            <select
              value={riskTier}
              onChange={(e) => setRiskTier(e.target.value as RiskTier)}
              className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
            >
              <option value="R0">R0 · Thấp</option>
              <option value="R1">R1 · Trung bình</option>
              <option value="R2">R2 · Cao</option>
              <option value="R3">R3 · Rất cao</option>
            </select>
            <input
              type="text"
              placeholder="Chủ sở hữu..."
              value={owner}
              onChange={(e) => setOwner(e.target.value)}
              className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
            />
            <input
              type="text"
              placeholder="Người phê duyệt độc lập..."
              value={reviewer}
              onChange={(e) => setReviewer(e.target.value)}
              className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
            />
            <button
              onClick={handleRegisterModel}
              className="px-4 py-2 text-sm font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 cursor-pointer"
            >
              Lưu hồ sơ GATE 0
            </button>
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs text-slate-500">
                <th className="py-2.5 pr-4 font-medium">Mô hình &amp; Phiên bản</th>
                <th className="py-2.5 pr-4 font-medium">Chủ sở hữu / Duyệt</th>
                <th className="py-2.5 pr-4 font-medium">Rủi ro</th>
                <th className="py-2.5 pr-4 font-medium">Trạng thái</th>
                <th className="py-2.5 font-medium">Hash baseline</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {models.map((m) => (
                <tr key={m.id} className="hover:bg-slate-50">
                  <td className="py-3 pr-4">
                    <div className="font-semibold text-slate-900">{m.name}</div>
                    <div className="text-xs font-mono text-slate-500">{m.version} · R&amp;D Mức {m.rdLevel}</div>
                  </td>
                  <td className="py-3 pr-4 text-xs text-slate-700">
                    <div>{m.owner}</div>
                    <div className="text-slate-500">Duyệt: {m.reviewer}</div>
                  </td>
                  <td className="py-3 pr-4 font-mono text-xs font-semibold text-slate-900">{m.riskTier}</td>
                  <td
                    className={`py-3 pr-4 font-mono text-xs font-semibold whitespace-nowrap ${
                      m.status === "BLOCKED" || m.status === "SUSPENDED"
                        ? "text-rose-700"
                        : m.status === "MONITORING" || m.status === "APPROVED"
                        ? "text-emerald-700"
                        : "text-blue-700"
                    }`}
                  >
                    {m.status}
                  </td>
                  <td className="py-3 font-mono text-xs text-slate-500 whitespace-nowrap">{m.checkpointHash}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Immutable Audit Trail */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Nhật ký kiểm toán (Append-only Audit Trail)</h2>
            <p className="text-xs text-slate-500 mt-0.5 tabular-nums">Tổng cộng {auditLogs.length} sự kiện đã lưu</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Tìm hành động, chi tiết..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg text-slate-900"
              />
            </div>
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              {(["ALL", "INFO", "WARNING", "CRITICAL"] as const).map((s) => (
                <button
                  key={s}
                  onClick={() => setSeverityFilter(s)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    severityFilter === s ? "bg-white text-slate-900 shadow-xs" : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {s === "ALL" ? "Tất cả" : s}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs text-slate-500">
                <th className="py-2.5 pr-4 font-medium">Thời điểm</th>
                <th className="py-2.5 pr-4 font-medium">Phân hệ</th>
                <th className="py-2.5 pr-4 font-medium">Hành động</th>
                <th className="py-2.5 pr-4 font-medium">Mức</th>
                <th className="py-2.5 font-medium">Chi tiết</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredLogs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-sm text-slate-500">
                    Không có dòng nhật ký nào khớp bộ lọc.
                  </td>
                </tr>
              ) : (
                filteredLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50">
                    <td className="py-2.5 pr-4 text-xs font-mono tabular-nums text-slate-600 whitespace-nowrap">
                      {formatTimeVi(log.timestamp)}
                    </td>
                    <td className="py-2.5 pr-4 text-xs text-slate-600 whitespace-nowrap">{log.module}</td>
                    <td className="py-2.5 pr-4 text-xs font-mono font-medium text-slate-900 whitespace-nowrap">
                      {log.action}
                    </td>
                    <td
                      className={`py-2.5 pr-4 text-xs font-mono font-semibold whitespace-nowrap ${
                        log.severity === "CRITICAL"
                          ? "text-rose-700"
                          : log.severity === "WARNING"
                          ? "text-amber-700"
                          : "text-slate-600"
                      }`}
                    >
                      {log.severity}
                    </td>
                    <td className="py-2.5 text-xs text-slate-700">{log.details}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
