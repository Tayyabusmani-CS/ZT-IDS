from sqlalchemy.orm import Session as DBSession

from app.policy.risk_engine import calculate_risk_score
from app.policy.engine import decide_action, PolicyAction
from app.policy.alerting import maybe_create_alert, create_event_alert


def evaluate_and_alert(db: DBSession, user_id, triggering_event=None, target_username=None):
    if triggering_event is not None:
        create_event_alert(db, triggering_event, target_username=target_username)

    if user_id is None:
        return None

    risk_result = calculate_risk_score(db, user_id)
    action = decide_action(risk_result["risk_score"])

    if action in (PolicyAction.STEP_UP_MFA, PolicyAction.LIMIT_RESOURCE_ACCESS, PolicyAction.SESSION_REVOCATION):
        reasons = [f"+{c['contribution']} {c['event_type']}" for c in risk_result["contributors"]]
        maybe_create_alert(db, user_id, action, risk_result["risk_score"], reasons)

    return risk_result
