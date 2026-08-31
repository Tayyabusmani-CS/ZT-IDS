import { useEffect, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import api from "../api/client";
import TrustRing from "../components/TrustRing";
import AlertsBadge from "../components/AlertsBadge";
import RecentAlertsNote from "../components/RecentAlertsNote";
import SecurityOverview from "../components/SecurityOverview";
import { LogOut, AlertTriangle, ShieldAlert, Monitor, Radio, Users as UsersIcon } from "lucide-react";

interface Contributor {
  event_type: string;
  severity: string;
  contribution: number;
  timestamp: string;
}

interface RiskData {
  user_id: string;
  username: string;
  role: string;
  risk_score: number;
  trust_score: number;
  contributors: Contributor[];
}

function severityColor(severity: string): string {
  switch (severity) {
    case "CRITICAL": return "text-risk-critical";
    case "HIGH": return "text-risk-high";
    case "MEDIUM": return "text-risk-medium";
    default: return "text-risk-low";
  }
}

export default function Dashboard() {
  const [data, setData] = useState<RiskData | null>(null);
  const [stepUpRequired, setStepUpRequired] = useState(false);
  const [stepUpReasons, setStepUpReasons] = useState<string[]>([]);
  const [code, setCode] = useState("");
  const [stepUpError, setStepUpError] = useState("");
  const [verifying, setVerifying] = useState(false);
  const navigate = useNavigate();

  async function fetchRisk() {
    try {
      const res = await api.get("/risk/me");
      setData(res.data);
      setStepUpRequired(false);
    } catch (err: any) {
      const status = err?.response?.status;
      if (status === 401) {
        localStorage.removeItem("zt_ids_token");
        navigate("/login");
      } else if (status === 403) {
        const decision = err?.response?.data?.detail?.decision;
        setStepUpRequired(true);
        setStepUpReasons(decision?.reasons || []);
      }
    }
  }

  useEffect(() => {
    fetchRisk();
    const interval = setInterval(fetchRisk, 5000);
    return () => clearInterval(interval);
  }, []);

  async function handleStepUp(e: React.FormEvent) {
    e.preventDefault();
    setStepUpError("");
    setVerifying(true);
    try {
      await api.post("/auth/mfa/step-up", { code });
      setCode("");
      await fetchRisk();
    } catch (err: any) {
      setStepUpError(err?.response?.data?.detail || "Verification failed");
    } finally {
      setVerifying(false);
    }
  }

  function handleLogout() {
    localStorage.removeItem("zt_ids_token");
    navigate("/login");
  }

  return (
    <div className="min-h-screen bg-bg p-6">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="font-mono text-lg text-text-primary tracking-wide">ZT-IDS</h1>
          <p className="text-text-muted text-sm">
            {data ? `Signed in as ${data.username}` : stepUpRequired ? "Step-up authentication required" : "Loading..."}
          </p>
        </div>
        <div className="flex items-center gap-3">
          {data?.role === "admin" && (
            <>
              <AlertsBadge />
              <Link
                to="/users"
                className="flex items-center gap-2 text-text-muted hover:text-text-primary text-sm border border-border rounded px-3 py-2 transition-colors"
              >
                <UsersIcon size={16} /> Users
              </Link>
              <Link
                to="/events"
                className="flex items-center gap-2 text-text-muted hover:text-text-primary text-sm border border-border rounded px-3 py-2 transition-colors"
              >
                <Radio size={16} /> Events
              </Link>
            </>
          )}
          <Link
            to="/sessions"
            className="flex items-center gap-2 text-text-muted hover:text-text-primary text-sm border border-border rounded px-3 py-2 transition-colors"
          >
            <Monitor size={16} /> Sessions
          </Link>
          <button
            onClick={handleLogout}
            className="flex items-center gap-2 text-text-muted hover:text-text-primary text-sm border border-border rounded px-3 py-2 transition-colors"
          >
            <LogOut size={16} /> Sign out
          </button>
        </div>
      </div>

      {stepUpRequired && (
        <div className="max-w-md mx-auto bg-surface border border-risk-high/40 rounded-lg p-6">
          <div className="flex items-center gap-2 mb-4 text-risk-high">
            <ShieldAlert size={20} />
            <h2 className="font-mono text-sm uppercase tracking-wide">Step-Up Authentication Required</h2>
          </div>

          <p className="text-text-muted text-sm mb-4">
            Elevated risk detected on this session. Enter your authenticator code to continue.
          </p>

          {stepUpReasons.length > 0 && (
            <div className="mb-4 space-y-1">
              {stepUpReasons.map((r, i) => (
                <p key={i} className="text-xs font-mono text-text-muted">{r}</p>
              ))}
            </div>
          )}

          <form onSubmit={handleStepUp} className="space-y-3">
            <input
              type="text"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="6-digit code"
              maxLength={6}
              className="w-full bg-bg border border-border rounded px-3 py-2 text-text-primary font-mono tracking-widest text-center focus:outline-none focus:ring-2 focus:ring-accent"
              autoFocus
            />
            {stepUpError && (
              <div className="text-risk-high text-sm font-mono bg-risk-high/10 border border-risk-high/30 rounded px-3 py-2">
                {stepUpError}
              </div>
            )}
            <button
              type="submit"
              disabled={verifying}
              className="w-full bg-accent hover:bg-accent/90 text-white font-medium rounded py-2 transition-colors disabled:opacity-50"
            >
              {verifying ? "Verifying..." : "Verify"}
            </button>
          </form>
        </div>
      )}

      {data && !stepUpRequired && (
        <div>
          {data.role === "admin" && <SecurityOverview />}

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="bg-surface border border-border rounded-lg p-6 flex flex-col items-center justify-center">
              <TrustRing trustScore={data.trust_score} />
              <p className="text-text-muted text-xs font-mono mt-4">
                Risk: <span className="text-text-primary">{data.risk_score}</span>/100
              </p>
              <p className="text-text-muted text-xs font-mono mt-1">Your personal trust</p>
            </div>

            <div className="md:col-span-2 bg-surface border border-border rounded-lg p-6">
              <div className="flex items-center gap-2 mb-4">
                <AlertTriangle size={16} className="text-text-muted" />
                <h2 className="font-mono text-sm uppercase tracking-wide text-text-muted">
                  Risk Contributors
                </h2>
              </div>

              {data.contributors.length === 0 ? (
                <p className="text-text-muted text-sm">No recent risk-contributing events.</p>
              ) : (
                <div className="space-y-2">
                  {data.contributors.map((c, i) => (
                    <div
                      key={i}
                      className="flex items-center justify-between border border-border rounded px-3 py-2"
                    >
                      <div className="flex items-center gap-3">
                        <span className={`text-xs font-mono font-semibold ${severityColor(c.severity)}`}>
                          {c.severity}
                        </span>
                        <span className="text-sm text-text-primary">{c.event_type}</span>
                      </div>
                      <span className="font-mono text-sm text-text-muted">
                        +{c.contribution}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              <RecentAlertsNote />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
