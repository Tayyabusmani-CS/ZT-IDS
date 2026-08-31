interface TrustRingProps {
  trustScore: number;
}

function getColor(trust: number): string {
  if (trust >= 70) return "#3FB950";
  if (trust >= 40) return "#D4A72C";
  if (trust >= 20) return "#DB6B2A";
  return "#E5484D";
}

export default function TrustRing({ trustScore }: TrustRingProps) {
  const radius = 70;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (trustScore / 100) * circumference;
  const color = getColor(trustScore);

  return (
    <div className="relative flex items-center justify-center">
      <svg width="180" height="180" className="-rotate-90">
        <circle
          cx="90"
          cy="90"
          r={radius}
          fill="none"
          stroke="#232838"
          strokeWidth="12"
        />
        <circle
          cx="90"
          cy="90"
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth="12"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
          style={{ transition: "stroke-dashoffset 0.8s ease, stroke 0.8s ease" }}
        />
      </svg>
      <div className="absolute flex flex-col items-center">
        <span className="font-mono text-4xl font-semibold" style={{ color }}>
          {trustScore}
        </span>
        <span className="text-text-muted text-xs font-mono uppercase tracking-wide mt-1">
          Trust Score
        </span>
      </div>
    </div>
  );
}
