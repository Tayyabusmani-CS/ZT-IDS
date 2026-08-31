from enum import Enum


class PolicyAction(str, Enum):
    ALLOW = "ALLOW"
    ALLOW_WITH_MONITORING = "ALLOW_WITH_MONITORING"
    STEP_UP_MFA = "STEP_UP_MFA"
    LIMIT_RESOURCE_ACCESS = "LIMIT_RESOURCE_ACCESS"
    SESSION_REAUTHENTICATION = "SESSION_REAUTHENTICATION"
    SESSION_REVOCATION = "SESSION_REVOCATION"
    ACCOUNT_LOCK = "ACCOUNT_LOCK"


class PolicyDecision:
    def __init__(self, action: PolicyAction, risk_score: int, reasons: list[str]):
        self.action = action
        self.risk_score = risk_score
        self.reasons = reasons

    def to_dict(self):
        return {
            "action": self.action.value,
            "risk_score": self.risk_score,
            "reasons": self.reasons,
        }


# Deterministic decision layer. The Risk Engine (rules + later ML) only ever
# PRODUCES a score -- this table is what actually DECIDES access. Matches
# spec section 17 thresholds.
RISK_THRESHOLDS = [
    (30, PolicyAction.ALLOW),
    (50, PolicyAction.ALLOW_WITH_MONITORING),
    (70, PolicyAction.STEP_UP_MFA),
    (85, PolicyAction.LIMIT_RESOURCE_ACCESS),
    (100, PolicyAction.SESSION_REVOCATION),
]


def decide_action(risk_score: int) -> PolicyAction:
    for threshold, action in RISK_THRESHOLDS:
        if risk_score <= threshold:
            return action
    return PolicyAction.SESSION_REVOCATION


def evaluate_session_context(session_valid: bool, risk_score: int = 0, contributors: list | None = None) -> PolicyDecision:
    reasons = []

    if not session_valid:
        reasons.append("Session is revoked or expired")
        return PolicyDecision(PolicyAction.SESSION_REVOCATION, 100, reasons)

    action = decide_action(risk_score)

    if contributors:
        for c in contributors:
            reasons.append(f"+{c['contribution']} {c['event_type']}")
    else:
        reasons.append("No recent risk-contributing events")

    return PolicyDecision(action, risk_score, reasons)
