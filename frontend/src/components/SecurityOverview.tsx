import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../api/client";
import { Siren, Users as UsersIcon, Radio, ArrowRight } from "lucide-react";

interface OverviewUser {
  id: string;
  username: string;
  risk_score: number;
  trust_score: number;
}

interface OverviewAlert {
  id: string;
  severity: string;
  title: string;
  status: string;
}

interface OverviewEvent {
  id: string;
  event_type: string;
  severity: string;
  source: string;
  timestamp: string;
}

function severityColor(severity: string): string {
  switch (severity) {
    case "CRITICAL": return "text-risk-critical";
    case "HIGH": return "text-risk-high";
    case "MEDIUM": return "text-risk-medium";
    default: return "text-risk-low";
  }
}

export default function SecurityOverview() {
  const [openAlerts, setOpenAlerts] = useState<OverviewAlert[]>([]);
  const [atRiskUsers, setAtRiskUsers] = useState<OverviewUser[]>([]);
  const [recentEvents, setRecentEvents] = useState<OverviewEvent[]>([]);

  async function fetchOverview() {
    try {
      const [alertsRes, usersRes, eventsRes] = await Promise.all([
        api.get("/alerts/"),
        api.get("/admin/users"),
        api.get("/simulation/events"),
      ]);

      const open = alertsRes.data.filter((a: any) => a.status === "OPEN" || a.status === "INVESTIGATING");
      setOpenAlerts(open.slice(0, 4));

      const risky = usersRes.data
        .filter((u: OverviewUser) => u.risk_score > 0)
        .sort((a: OverviewUser, b: OverviewUser) => b.risk_score - a.risk_score)
        .slice(0, 4);
      setAtRiskUsers(risky);

      setRecentEvents(eventsRes.data.slice(0, 4));
    } catch {
      // supplementary panel -- fail silently, non-admins simply won't see this
    }
  }

  useEffect(() => {
    fetchOverview();
    const interval = setInterval(fetchOverview, 5000);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="mb-6">
      <h2 className="font-mono text-xs uppercase tracking-wide text-text-muted mb-3">
        Security Overview \u2014 All Users
      </h2>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-surface border border-border rounded-lg p-4">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <Siren size={14} className="text-risk-high" />
              <span className="text-xs font-mono uppercase text-text-muted">Open Alerts</span>
            </div>
            <Link to="/alerts" className="text-text-muted hover:text-text-primary">
              <ArrowRight size={14} />
            </Link>
          </div>
          {openAlerts.length === 0 ? (
            <p className="text-text-muted text-xs">No open alerts.</p>
          ) : (
            <div className="space-y-1.5">
              {openAlerts.map((a) => (
                <div key={a.id} className="flex items-center gap-2 text-xs">
                  <span className={`font-mono font-semibold ${severityColor(a.severity)}`}>{a.severity}</span>
                  <span className="text-text-primary truncate">{a.title}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-surface border border-border rounded-lg p-4">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <UsersIcon size={14} className="text-risk-medium" />
              <span className="text-xs font-mono uppercase text-text-muted">Users At Risk</span>
            </div>
            <Link to="/users" className="text-text-muted hover:text-text-primary">
              <ArrowRight size={14} />
            </Link>
          </div>
          {atRiskUsers.length === 0 ? (
            <p className="text-text-muted text-xs">All users at baseline trust.</p>
          ) : (
            <div className="space-y-1.5">
              {atRiskUsers.map((u) => (
                <div key={u.id} className="flex items-center justify-between text-xs">
                  <span className="text-text-primary">{u.username}</span>
                  <span className="font-mono text-text-muted">risk {u.risk_score}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-surface border border-border rounded-lg p-4">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <Radio size={14} className="text-accent" />
              <span className="text-xs font-mono uppercase text-text-muted">Recent Events</span>
            </div>
            <Link to="/events" className="text-text-muted hover:text-text-primary">
              <ArrowRight size={14} />
            </Link>
          </div>
          {recentEvents.length === 0 ? (
            <p className="text-text-muted text-xs">No events yet.</p>
          ) : (
            <div className="space-y-1.5">
              {recentEvents.map((e) => (
                <div key={e.id} className="flex items-center gap-2 text-xs">
                  <span className={`font-mono font-semibold ${severityColor(e.severity)}`}>{e.severity}</span>
                  <span className="text-text-primary truncate">{e.event_type}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
