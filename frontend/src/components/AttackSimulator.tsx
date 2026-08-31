import { useState } from "react";
import api from "../api/client";
import { Zap, RotateCcw } from "lucide-react";

interface AttackSimulatorProps {
  userId: string;
  onEventFired: () => void;
}

const ATTACKS = [
  { label: "Port Scan", event_type: "PORT_SCAN", severity: "HIGH", confidence: 0.9 },
  { label: "Abnormal Data Transfer", event_type: "ABNORMAL_DATA_TRANSFER", severity: "HIGH", confidence: 0.9 },
  { label: "Unusual Resource Access", event_type: "UNUSUAL_RESOURCE_ACCESS", severity: "MEDIUM", confidence: 0.8 },
  { label: "Suspicious Connection", event_type: "SUSPICIOUS_CONNECTION", severity: "MEDIUM", confidence: 0.75 },
];

export default function AttackSimulator({ userId, onEventFired }: AttackSimulatorProps) {
  const [firing, setFiring] = useState<string | null>(null);
  const [clearing, setClearing] = useState(false);

  async function fireEvent(attack: typeof ATTACKS[number]) {
    setFiring(attack.event_type);
    try {
      await api.post("/simulation/events", {
        event_type: attack.event_type,
        severity: attack.severity,
        user_id: userId,
        confidence: attack.confidence,
      });
      onEventFired();
    } catch (err) {
      console.error("Simulation failed", err);
    } finally {
      setFiring(null);
    }
  }

  async function clearRisk() {
    setClearing(true);
    try {
      await api.post(`/admin/users/${userId}/clear-risk`);
      onEventFired();
    } catch (err) {
      console.error("Clear risk failed", err);
    } finally {
      setClearing(false);
    }
  }

  return (
    <div className="bg-surface border border-border rounded-lg p-6">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <Zap size={16} className="text-text-muted" />
          <h2 className="font-mono text-sm uppercase tracking-wide text-text-muted">
            Attack Simulator
          </h2>
        </div>
        <button
          onClick={clearRisk}
          disabled={clearing}
          className="flex items-center gap-1 text-xs text-risk-low border border-risk-low/30 hover:bg-risk-low/10 rounded px-2 py-1 transition-colors disabled:opacity-50"
        >
          <RotateCcw size={12} />
          {clearing ? "Clearing..." : "Clear Risk"}
        </button>
      </div>
      <p className="text-text-muted text-xs mb-4">
        Admin only. Generates synthetic security events to demonstrate adaptive risk scoring.
      </p>
      <div className="grid grid-cols-2 gap-2">
        {ATTACKS.map((attack) => (
          <button
            key={attack.event_type}
            onClick={() => fireEvent(attack)}
            disabled={firing === attack.event_type}
            className="text-left border border-border rounded px-3 py-2 text-sm text-text-primary hover:border-accent hover:bg-accent/10 transition-colors disabled:opacity-50"
          >
            {firing === attack.event_type ? "Firing..." : attack.label}
          </button>
        ))}
      </div>
    </div>
  );
}
