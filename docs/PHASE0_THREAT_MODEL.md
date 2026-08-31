# ZT-IDS — Phase 0: Threat Model & Architecture

**Project:** Adaptive Zero-Trust Intrusion Defense System (ZT-IDS)
**Tagline:** Authenticate once. Trust continuously.

---

## 1. Purpose of This Document

Before any code is written, this document defines *what* we are protecting, *who* we are defending against, *how* trust is calculated, and *what* the system does when trust degrades. Every later phase implements a piece of this design — nothing here should be improvised mid-code.

---

## 2. Assets (What We Are Protecting)

| Asset | Description | Sensitivity |
|---|---|---|
| User accounts | Credentials, identity, roles | High |
| Active sessions | JWTs, refresh tokens, session state | High |
| Sensitive resources | Financial reports, customer DB, admin functions | Very High |
| Internal resources | Dashboards, internal docs | Medium |
| Public resources | Public documentation | Low |
| Audit logs | Record of all security decisions | High (integrity-critical) |
| User behavioral data | Baselines used for anomaly detection | Medium |

---

## 3. Threat Actors

| Actor | Capability | Motivation |
|---|---|---|
| External attacker with stolen credentials | Valid password, no MFA device | Unauthorized data access |
| Malicious/compromised device | Malware on user's known device | Session hijacking, data exfiltration |
| Insider (malicious or negligent) | Valid legitimate access | Privilege abuse, data theft |
| Network-level attacker (simulated) | Can generate scan/brute-force traffic in lab | Reconnaissance, credential stuffing |

**Explicitly out of scope:** attacks against real-world/internet-facing systems. All threat simulation occurs via the internal event simulator or within an isolated lab network.

---

## 4. Threat Scenarios → Detection Signal Mapping

| Scenario | Primary Signal(s) | Risk Contribution |
|---|---|---|
| Stolen credentials, no MFA | New device + unusual login time | +15 / +10 |
| Brute-force login attempt | Failed login burst (rule engine) | +20 |
| Session hijacking | New device mid-session, IP change | +15–25 |
| Port scanning (recon) | IDS event: PORT_SCAN | +25–30 |
| Abnormal data transfer | Baseline deviation (data volume) | +15–25 |
| Unusual sensitive-resource access | Baseline deviation (access pattern) | +10–18 |
| Privilege abuse | Behavioral anomaly + resource sensitivity mismatch | +10–15 |
| Compound compromise | Multiple weak signals correlated into one incident | Escalates to CRITICAL |

*(Exact weights are configurable in the Policy Center — these are starting defaults, refined during Phase 8 testing.)*

---

## 5. Core Security Principle: Layered Decision-Making

```
Telemetry / Simulated Events
        ↓
   Detection (rules)
        ↓
  Risk Engine (rules + ML + context)
        ↓
   Policy Engine (deterministic)
        ↓
   Security Decision
```

**The AI/ML model never makes the final access decision.** It contributes a risk *score* as one input among several. The Policy Engine — a deterministic, auditable, configurable rule set — makes the final call. This is intentional: an AI model is not treated as an authoritative security control.

---

## 6. Trust & Risk Model

```
Risk (0–100)  =  auth_component
              + device_component
              + network_component
              + ids_component
              + behavior_component
              + resource_sensitivity_component

Trust = 100 - Risk
```

### Risk Levels

| Range | Level |
|---|---|
| 0–30 | LOW |
| 31–60 | MEDIUM |
| 61–80 | HIGH |
| 81–100 | CRITICAL |

### Trust Levels

| Range | Level |
|---|---|
| 90–100 | HIGH TRUST |
| 70–89 | NORMAL |
| 40–69 | CAUTION |
| 20–39 | HIGH RISK |
| 0–19 | CRITICAL |

*(Thresholds are configurable by an administrator via the Policy Center — not hardcoded.)*

---

## 7. Policy Decisions by Risk Band

| Risk | Action |
|---|---|
| 0–30 | ALLOW |
| 31–50 | ALLOW + MONITORING |
| 51–70 | STEP-UP MFA |
| 71–85 | LIMIT_RESOURCE_ACCESS (restrict sensitive resources) |
| 86–100 | SESSION_REVOCATION + SECURITY_ALERT |

---

## 8. Resource Sensitivity Tiers

| Tier | Example | Min. Trust Required |
|---|---|---|
| PUBLIC | Public docs | Any authenticated session |
| INTERNAL | Internal dashboard | NORMAL or above |
| CONFIDENTIAL | Customer database | CAUTION or above + known device |
| RESTRICTED | Financial reports | NORMAL or above + MFA-verified within session |

---

## 9. High-Level Data Flow

```
User → Login → Auth Service → Session Created (initial trust)
                                      ↓
                          Every request to a protected
                          resource is re-evaluated:
                                      ↓
                    Context (identity, device, IP, time,
                     resource sensitivity, recent events)
                                      ↓
                              Risk Engine
                                      ↓
                              Policy Engine
                                      ↓
                    ALLOW | STEP-UP MFA | RESTRICT | REVOKE
                                      ↓
                              Audit Log Entry
```

---

## 10. What This System Does NOT Do

- Does not claim to prevent all cyberattacks.
- Does not claim to detect every intrusion.
- Does not let the AI/ML model directly grant or revoke access.
- Does not attack or scan real external systems — all "attacks" are synthetic events or confined to an isolated lab network.
- Does not store plaintext passwords or plaintext MFA secrets.

---

## 11. Phase 0 Deliverable Checklist

- [x] Assets identified
- [x] Threat actors identified
- [x] Threat scenarios mapped to detection signals
- [x] Risk/Trust scoring model defined
- [x] Policy decision table defined
- [x] Resource sensitivity tiers defined
- [x] High-level data flow diagrammed

**Next: Phase 1 — Project Foundation (Git + FastAPI + React + PostgreSQL scaffold).**
