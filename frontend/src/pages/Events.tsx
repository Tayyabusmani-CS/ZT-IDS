import { useEffect, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import api from "../api/client";
import { ArrowLeft, Radio, RefreshCw } from "lucide-react";
import { formatLocalTime } from "../utils/time";

interface SecurityEvent {
  id: string;
  event_type: string;
  severity: string;
  user_id: string | null;
  source_ip: string | null;
  confidence: number;
  source: string;
  resolved: boolean;
  timestamp: string;
}

function severityStyle(severity: string): string {
  switch (severity) {
    case "CRITICAL": return "text-risk-critical border-risk-critical/30 bg-risk-critical/10";
    case "HIGH": return "text-risk-high border-risk-high/30 bg-risk-high/10";
    case "MEDIUM": return "text-risk-medium border-risk-medium/30 bg-risk-medium/10";
    default: return "text-risk-low border-risk-low/30 bg-risk-low/10";
  }
}

function sourceBadge(source: string): { label: string; className: string } {
  if (source === "rule_engine") {
    return { label: "Real \u00b7 Rule Engine", className: "text-risk-low border-risk-low/30 bg-risk-low/10" };
  }
  if (source === "zeek" || source === "suricata") {
    return { label: `Real \u00b7 ${source}`, className: "text-risk-low border-risk-low/30 bg-risk-low/10" };
  }
  return { label: "Synthetic \u00b7 Simulator", className: "text-risk-medium border-risk-medium/30 bg-risk-medium/10" };
}

export default function Events() {
  const [events, setEvents] = useState<SecurityEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const navigate = useNavigate();

  async function fetchEvents() {
    try {
      const res = await api.get("/simulation/events");
      setEvents(res.data);
      setError("");
    } catch (err: any) {
      const status = err?.response?.status;
      if (status === 401) {
        localStorage.removeItem("zt_ids_token");
        navigate("/login");
      } else if (status === 403) {
        setError("Admin access required to view security events.");
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchEvents();
    const interval = setInterval(fetchEvents, 5000);
    return () => clearInterval(interval);
  }, []);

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

      <div className="flex items-center justify-between mb-1">
        <h1 className="font-mono text-lg text-text-primary tracking-wide">Security Events</h1>
        <div className="flex items-center gap-2 text-text-muted text-xs font-mono">
          <RefreshCw size={12} className="animate-spin" style={{ animationDuration: "3s" }} />
          Live &middot; refreshing every 5s
        </div>
      </div>
      <p className="text-text-muted text-sm mb-6">
        All detected security events, most recent first. <span className="text-risk-low">Real</span> events come from
        actual login behavior detected by the rule engine; <span className="text-risk-medium">Synthetic</span> events
        are admin-generated for testing the risk/policy pipeline.
      </p>

      {error && (
        <div className="text-risk-high text-sm font-mono bg-risk-high/10 border border-risk-high/30 rounded px-4 py-3 mb-4">
          {error}
        </div>
      )}

      {loading ? (
        <p className="text-text-muted text-sm">Loading...</p>
      ) : events.length === 0 && !error ? (
        <div className="flex flex-col items-center justify-center py-16 text-text-muted">
          <Radio size={32} className="mb-3 opacity-40" />
          <p className="text-sm">No security events detected yet.</p>
        </div>
      ) : (
        <div className="space-y-2">
          {events.map((e) => {
            const badge = sourceBadge(e.source);
            return (
              <div
                key={e.id}
                className={`bg-surface border border-border rounded-lg px-4 py-3 flex items-center justify-between ${
                  e.resolved ? "opacity-50" : ""
                }`}
              >
                <div className="flex items-center gap-3 flex-wrap">
                  <span
                    className={`text-xs font-mono font-semibold uppercase border rounded px-2 py-1 ${severityStyle(
                      e.severity
                    )}`}
                  >
                    {e.severity}
                  </span>
                  <span
                    className={`text-xs font-mono uppercase border rounded px-2 py-1 ${badge.className}`}
                  >
                    {badge.label}
                  </span>
                  <div>
                    <span className="text-sm text-text-primary">{e.event_type}</span>
                    {e.source_ip && (
                      <span className="text-text-muted text-xs font-mono ml-2">from {e.source_ip}</span>
                    )}
                    {e.resolved && (
                      <span className="text-text-muted text-xs font-mono ml-2">(resolved)</span>
                    )}
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-text-muted text-xs font-mono">{formatLocalTime(e.timestamp)}</p>
                  <p className="text-text-muted text-xs font-mono">confidence {e.confidence}</p>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
