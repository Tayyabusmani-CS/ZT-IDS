import { useEffect, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import api from "../api/client";
import { ArrowLeft, Monitor, XCircle, CheckCircle2 } from "lucide-react";
import { formatLocalTime } from "../utils/time";

interface SessionItem {
  id: string;
  device_id: string;
  ip_address: string;
  created_at: string;
  last_active: string;
  expires_at: string;
  revoked: boolean;
  is_current: boolean;
}

export default function Sessions() {
  const [sessions, setSessions] = useState<SessionItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [revoking, setRevoking] = useState<string | null>(null);
  const navigate = useNavigate();

  async function fetchSessions() {
    try {
      const res = await api.get("/sessions/");
      setSessions(res.data);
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
    fetchSessions();
  }, []);

  async function handleRevoke(id: string, isCurrent: boolean) {
    if (isCurrent) {
      const confirmed = window.confirm(
        "This is your current session. Revoking it will sign you out immediately. Continue?"
      );
      if (!confirmed) return;
    }

    setRevoking(id);
    try {
      await api.post(`/sessions/${id}/revoke`);
      if (isCurrent) {
        localStorage.removeItem("zt_ids_token");
        navigate("/login");
        return;
      }
      await fetchSessions();
    } catch (err) {
      console.error("Revoke failed", err);
    } finally {
      setRevoking(null);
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

      <h1 className="font-mono text-lg text-text-primary tracking-wide mb-1">Active Sessions</h1>
      <p className="text-text-muted text-sm mb-6">
        All sessions tied to your account. Revoking a session immediately blocks that session's access, regardless of its token's remaining validity.
      </p>

      {loading ? (
        <p className="text-text-muted text-sm">Loading...</p>
      ) : sessions.length === 0 ? (
        <p className="text-text-muted text-sm">No sessions found.</p>
      ) : (
        <div className="space-y-3">
          {sessions.map((s) => (
            <div
              key={s.id}
              className={`bg-surface border rounded-lg p-4 flex items-center justify-between ${
                s.revoked ? "border-border opacity-50" : s.is_current ? "border-accent/50" : "border-border"
              }`}
            >
              <div className="flex items-start gap-3">
                <Monitor size={18} className="text-text-muted mt-1" />
                <div>
                  <div className="flex items-center gap-2 mb-1 flex-wrap">
                    <span className="font-mono text-sm text-text-primary">{s.ip_address}</span>
                    {s.is_current && !s.revoked && (
                      <span className="text-xs text-accent font-mono uppercase bg-accent/10 border border-accent/30 rounded px-2 py-0.5">
                        This device
                      </span>
                    )}
                    {s.revoked ? (
                      <span className="flex items-center gap-1 text-xs text-risk-high font-mono uppercase">
                        <XCircle size={12} /> Revoked
                      </span>
                    ) : (
                      <span className="flex items-center gap-1 text-xs text-risk-low font-mono uppercase">
                        <CheckCircle2 size={12} /> Active
                      </span>
                    )}
                  </div>
                  <p className="text-text-muted text-xs font-mono">
                    Created {formatLocalTime(s.created_at)} &middot; Last active {formatLocalTime(s.last_active)}
                  </p>
                  <p className="text-text-muted text-xs font-mono">
                    Expires {formatLocalTime(s.expires_at)}
                  </p>
                </div>
              </div>

              {!s.revoked && (
                <button
                  onClick={() => handleRevoke(s.id, s.is_current)}
                  disabled={revoking === s.id}
                  className="text-xs text-risk-high border border-risk-high/30 hover:bg-risk-high/10 rounded px-3 py-2 transition-colors disabled:opacity-50 whitespace-nowrap"
                >
                  {revoking === s.id ? "Revoking..." : "Revoke"}
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
