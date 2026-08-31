import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../api/client";
import { Siren } from "lucide-react";

export default function AlertsBadge() {
  const [openCount, setOpenCount] = useState(0);

  async function fetchCount() {
    try {
      const res = await api.get("/alerts/");
      const open = res.data.filter((a: any) => a.status === "OPEN" || a.status === "INVESTIGATING");
      setOpenCount(open.length);
    } catch {
      // silently ignore -- non-admin or transient error, badge just stays at 0
    }
  }

  useEffect(() => {
    fetchCount();
    const interval = setInterval(fetchCount, 5000);
    return () => clearInterval(interval);
  }, []);

  return (
    <Link
      to="/alerts"
      className={`relative flex items-center gap-2 text-sm border rounded px-3 py-2 transition-colors ${
        openCount > 0
          ? "text-risk-high border-risk-high/40 bg-risk-high/10 animate-pulse"
          : "text-text-muted border-border hover:text-text-primary"
      }`}
    >
      <Siren size={16} /> Alerts
      {openCount > 0 && (
        <span className="bg-risk-high text-white text-xs font-mono font-bold rounded-full w-5 h-5 flex items-center justify-center">
          {openCount}
        </span>
      )}
    </Link>
  );
}
