import { useEffect, useState } from "react";
import api from "../api/client";
import { Bell } from "lucide-react";
import { timeAgoLocal } from "../utils/time";

interface MyAlert {
  id: string;
  severity: string;
  title: string;
  status: string;
  created_at: string;
}

function severityColor(severity: string): string {
  switch (severity) {
    case "CRITICAL": return "text-risk-critical";
    case "HIGH": return "text-risk-high";
    case "MEDIUM": return "text-risk-medium";
    default: return "text-risk-low";
  }
}

export default function RecentAlertsNote() {
  const [alerts, setAlerts] = useState<MyAlert[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    async function fetchAlerts() {
      try {
        const res = await api.get("/alerts/me");
        setAlerts(res.data);
      } catch {
        // fail silently -- this is a supplementary panel, not critical path
      } finally {
        setLoaded(true);
      }
    }
    fetchAlerts();
    const interval = setInterval(fetchAlerts, 5000);
    return () => clearInterval(interval);
  }, []);

  if (!loaded || alerts.length === 0) return null;

  return (
    <div className="bg-surface border border-border rounded-lg p-4 mt-4">
      <div className="flex items-center gap-2 mb-3">
        <Bell size={14} className="text-text-muted" />
        <h3 className="font-mono text-xs uppercase tracking-wide text-text-muted">
          Recent Activity on Your Account
        </h3>
      </div>
      <div className="space-y-2">
        {alerts.map((a) => (
          <div key={a.id} className="flex items-center justify-between text-xs">
            <div className="flex items-center gap-2">
              <span className={`font-mono font-semibold ${severityColor(a.severity)}`}>{a.severity}</span>
              <span className="text-text-primary">{a.title}</span>
              {a.status === "RESOLVED" && (
                <span className="text-text-muted font-mono">(resolved)</span>
              )}
            </div>
            <span className="text-text-muted font-mono">{timeAgoLocal(a.created_at)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
