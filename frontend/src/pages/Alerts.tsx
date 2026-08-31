import { useEffect, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import api from "../api/client";
import { ArrowLeft, Siren, ChevronDown } from "lucide-react";
import { formatLocalTime } from "../utils/time";

interface AlertItem {
  id: string;
  user_id: string | null;
  target_username: string | null;
  severity: string;
  title: string;
  evidence: string;
  risk_score: number;
  recommended_action: string;
  status: string;
  created_at: string;
  updated_at: string;
}

const STATUS_OPTIONS = ["OPEN", "INVESTIGATING", "RESOLVED", "FALSE_POSITIVE"];

function severityStyle(severity: string): string {
  switch (severity) {
    case "CRITICAL": return "text-risk-critical border-risk-critical/30 bg-risk-critical/10";
    case "HIGH": return "text-risk-high border-risk-high/30 bg-risk-high/10";
    case "MEDIUM": return "text-risk-medium border-risk-medium/30 bg-risk-medium/10";
    default: return "text-risk-low border-risk-low/30 bg-risk-low/10";
  }
}

function statusStyle(status: string): string {
  switch (status) {
    case "OPEN": return "text-risk-high border-risk-high/30";
    case "INVESTIGATING": return "text-risk-medium border-risk-medium/30";
    case "RESOLVED": return "text-risk-low border-risk-low/30";
    default: return "text-text-muted border-border";
  }
}

export default function Alerts() {
  const [alerts, setAlerts] = useState<AlertItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [updating, setUpdating] = useState<string | null>(null);
  const navigate = useNavigate();

  async function fetchAlerts() {
    try {
      const res = await api.get("/alerts/");
      setAlerts(res.data);
      setError("");
    } catch (err: any) {
      const status = err?.response?.status;
      if (status === 401) {
        localStorage.removeItem("zt_ids_token");
        navigate("/login");
      } else if (status === 403) {
        setError("Admin access required to view alerts.");
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchAlerts();
    const interval = setInterval(fetchAlerts, 5000);
    return () => clearInterval(interval);
  }, []);

  async function updateStatus(id: string, newStatus: string) {
    setUpdating(id);
    try {
      await api.patch(`/alerts/${id}/status`, { status: newStatus });
      await fetchAlerts();
    } finally {
      setUpdating(null);
    }
  }

  return (
    <div className="min-h-screen bg-bg p-6">
      <div className="flex items-center gap-3 mb-8">
        <Link
          to="/dashboard"
          className="flex items-center gap-1 text-text-muted hover:text-text-primary text-sm transition-colors"
        >
          <ArrowLeft size={16} /> Dashboard
        </Link>
      </div>

      <div className="flex items-center gap-2 mb-1">
        <Siren size={18} className="text-text-muted" />
        <h1 className="font-mono text-lg text-text-primary tracking-wide">Alerts</h1>
      </div>
      <p className="text-text-muted text-sm mb-6">
        Incidents raised when the Policy Engine escalates beyond normal monitoring.
      </p>

      {error && (
        <div className="text-risk-high text-sm font-mono bg-risk-high/10 border border-risk-high/30 rounded px-4 py-3 mb-4">
          {error}
        </div>
      )}

      {loading ? (
        <p className="text-text-muted text-sm">Loading...</p>
      ) : alerts.length === 0 && !error ? (
        <div className="flex flex-col items-center justify-center py-16 text-text-muted">
          <Siren size={32} className="mb-3 opacity-40" />
          <p className="text-sm">No alerts raised yet.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {alerts.map((a) => (
            <div key={a.id} className="bg-surface border border-border rounded-lg p-4">
              <div className="flex items-start justify-between mb-2 flex-wrap gap-2">
                <div className="flex items-center gap-2 flex-wrap">
                  <span
                    className={`text-xs font-mono font-semibold uppercase border rounded px-2 py-1 ${severityStyle(
                      a.severity
                    )}`}
                  >
                    {a.severity}
                  </span>
                  <span className="text-sm text-text-primary font-medium">{a.title}</span>
                  {!a.user_id && a.target_username && (
                    <span className="text-xs font-mono uppercase text-risk-high border border-risk-high/30 rounded px-2 py-0.5">
                      Unregistered target: {a.target_username}
                    </span>
                  )}
                </div>

                <div className="relative">
                  <select
                    value={a.status}
                    onChange={(e) => updateStatus(a.id, e.target.value)}
                    disabled={updating === a.id}
                    className={`appearance-none text-xs font-mono uppercase border rounded pl-3 pr-7 py-1.5 bg-bg cursor-pointer disabled:opacity-50 ${statusStyle(
                      a.status
                    )}`}
                  >
                    {STATUS_OPTIONS.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                  <ChevronDown
                    size={12}
                    className="absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none text-text-muted"
                  />
                </div>
              </div>

              {a.evidence && (
                <p className="text-text-muted text-xs font-mono mb-2 leading-relaxed">{a.evidence}</p>
              )}

              <div className="flex items-center justify-between text-xs text-text-muted font-mono">
                <span>
                  Risk {a.risk_score} &middot; Recommended: {a.recommended_action}
                </span>
                <span>{formatLocalTime(a.created_at)}</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
