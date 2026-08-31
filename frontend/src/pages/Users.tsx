import { useEffect, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import api from "../api/client";
import { ArrowLeft, Users as UsersIcon, Zap, RotateCcw, Monitor, ChevronDown, ChevronUp, XCircle, CheckCircle2 } from "lucide-react";
import { formatLocalTime } from "../utils/time";

interface UserRow {
  id: string;
  username: string;
  email: string;
  role: string;
  is_active: boolean;
  mfa_enabled: boolean;
  risk_score: number;
  trust_score: number;
}

interface UserSession {
  id: string;
  ip_address: string;
  created_at: string;
  last_active: string;
  expires_at: string;
  revoked: boolean;
}

const ATTACKS = [
  { label: "Brute Force", event_type: "BRUTE_FORCE", severity: "HIGH", confidence: 0.9 },
  { label: "Port Scan", event_type: "PORT_SCAN", severity: "HIGH", confidence: 0.9 },
  { label: "Data Transfer", event_type: "ABNORMAL_DATA_TRANSFER", severity: "HIGH", confidence: 0.9 },
  { label: "Unusual Access", event_type: "UNUSUAL_RESOURCE_ACCESS", severity: "MEDIUM", confidence: 0.8 },
];

function trustColor(trust: number): string {
  if (trust >= 70) return "text-risk-low";
  if (trust >= 40) return "text-risk-medium";
  if (trust >= 20) return "text-risk-high";
  return "text-risk-critical";
}

export default function Users() {
  const [users, setUsers] = useState<UserRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyUser, setBusyUser] = useState<string | null>(null);
  const [expandedUser, setExpandedUser] = useState<string | null>(null);
  const [sessions, setSessions] = useState<UserSession[]>([]);
  const [sessionsLoading, setSessionsLoading] = useState(false);
  const [revokingSession, setRevokingSession] = useState<string | null>(null);
  const navigate = useNavigate();

  async function fetchUsers() {
    try {
      const res = await api.get("/admin/users");
      setUsers(res.data);
    } catch (err: any) {
      if (err?.response?.status === 401) {
        localStorage.removeItem("zt_ids_token");
        navigate("/login");
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchUsers();
    const interval = setInterval(fetchUsers, 5000);
    return () => clearInterval(interval);
  }, []);

  async function fireAttack(userId: string, attack: typeof ATTACKS[number]) {
    setBusyUser(userId);
    try {
      await api.post("/simulation/events", {
        event_type: attack.event_type,
        severity: attack.severity,
        user_id: userId,
        confidence: attack.confidence,
      });
      await fetchUsers();
    } finally {
      setBusyUser(null);
    }
  }

  async function clearRisk(userId: string) {
    setBusyUser(userId);
    try {
      await api.post(`/admin/users/${userId}/clear-risk`);
      await fetchUsers();
    } finally {
      setBusyUser(null);
    }
  }

  async function toggleSessions(userId: string) {
    if (expandedUser === userId) {
      setExpandedUser(null);
      return;
    }
    setExpandedUser(userId);
    setSessionsLoading(true);
    try {
      const res = await api.get(`/admin/users/${userId}/sessions`);
      setSessions(res.data);
    } finally {
      setSessionsLoading(false);
    }
  }

  async function revokeUserSession(userId: string, sessionId: string) {
    setRevokingSession(sessionId);
    try {
      await api.post(`/admin/users/${userId}/sessions/${sessionId}/revoke`);
      const res = await api.get(`/admin/users/${userId}/sessions`);
      setSessions(res.data);
    } finally {
      setRevokingSession(null);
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
        <UsersIcon size={18} className="text-text-muted" />
        <h1 className="font-mono text-lg text-text-primary tracking-wide">Users</h1>
      </div>
      <p className="text-text-muted text-sm mb-6">
        All registered accounts. Simulate attacks, clear risk, or manage sessions for any user.
      </p>

      {loading ? (
        <p className="text-text-muted text-sm">Loading...</p>
      ) : (
        <div className="space-y-3">
          {users.map((u) => (
            <div key={u.id} className="bg-surface border border-border rounded-lg p-4">
              <div className="flex items-center justify-between mb-3 flex-wrap gap-2">
                <div className="flex items-center gap-3">
                  <span className="text-sm text-text-primary font-medium">{u.username}</span>
                  <span className="text-xs text-text-muted font-mono">{u.email}</span>
                  <span className="text-xs font-mono uppercase text-accent border border-accent/30 rounded px-2 py-0.5">
                    {u.role}
                  </span>
                  {u.mfa_enabled && (
                    <span className="text-xs font-mono uppercase text-risk-low border border-risk-low/30 rounded px-2 py-0.5">
                      MFA
                    </span>
                  )}
                </div>
                <div className="font-mono text-sm">
                  <span className="text-text-muted">Trust </span>
                  <span className={trustColor(u.trust_score)}>{u.trust_score}</span>
                  <span className="text-text-muted"> / Risk </span>
                  <span className="text-text-primary">{u.risk_score}</span>
                </div>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                {ATTACKS.map((attack) => (
                  <button
                    key={attack.event_type}
                    onClick={() => fireAttack(u.id, attack)}
                    disabled={busyUser === u.id}
                    className="flex items-center gap-1 text-xs border border-border rounded px-2 py-1.5 text-text-muted hover:text-text-primary hover:border-accent transition-colors disabled:opacity-50"
                  >
                    <Zap size={12} /> {attack.label}
                  </button>
                ))}
                <button
                  onClick={() => clearRisk(u.id)}
                  disabled={busyUser === u.id}
                  className="flex items-center gap-1 text-xs border border-risk-low/30 rounded px-2 py-1.5 text-risk-low hover:bg-risk-low/10 transition-colors disabled:opacity-50"
                >
                  <RotateCcw size={12} /> Clear Risk
                </button>
                <button
                  onClick={() => toggleSessions(u.id)}
                  className="flex items-center gap-1 text-xs border border-border rounded px-2 py-1.5 text-text-muted hover:text-text-primary hover:border-accent transition-colors ml-auto"
                >
                  <Monitor size={12} /> Sessions
                  {expandedUser === u.id ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
                </button>
              </div>

              {expandedUser === u.id && (
                <div className="mt-3 pt-3 border-t border-border space-y-2">
                  {sessionsLoading ? (
                    <p className="text-text-muted text-xs">Loading sessions...</p>
                  ) : sessions.length === 0 ? (
                    <p className="text-text-muted text-xs">No sessions found.</p>
                  ) : (
                    sessions.map((s) => (
                      <div
                        key={s.id}
                        className={`flex items-center justify-between text-xs rounded px-3 py-2 border ${
                          s.revoked ? "border-border opacity-50" : "border-border"
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-text-primary">{s.ip_address}</span>
                          {s.revoked ? (
                            <span className="flex items-center gap-1 text-risk-high font-mono uppercase">
                              <XCircle size={10} /> Revoked
                            </span>
                          ) : (
                            <span className="flex items-center gap-1 text-risk-low font-mono uppercase">
                              <CheckCircle2 size={10} /> Active
                            </span>
                          )}
                          <span className="text-text-muted font-mono">
                            Last active {formatLocalTime(s.last_active)}
                          </span>
                        </div>
                        {!s.revoked && (
                          <button
                            onClick={() => revokeUserSession(u.id, s.id)}
                            disabled={revokingSession === s.id}
                            className="text-risk-high border border-risk-high/30 hover:bg-risk-high/10 rounded px-2 py-1 transition-colors disabled:opacity-50"
                          >
                            {revokingSession === s.id ? "Revoking..." : "Revoke"}
                          </button>
                        )}
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
