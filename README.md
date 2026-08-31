# ZT-IDS — Adaptive Zero-Trust Intrusion Defense System

**Tagline:** *Authenticate once. Trust continuously.*

A university cybersecurity project combining Intrusion Detection, Zero-Trust
access control, continuous risk-based trust evaluation, and adaptive
(step-up) authentication into a single closed-loop system.

Traditional authentication:

```
Login -> Authenticate -> Access -> Trusted (forever)
```

ZT-IDS:

```
Login -> Initial Trust -> Continuous Monitoring -> Risk Engine
      -> Policy Engine -> Allow / Step-Up MFA / Restrict / Revoke
```

---

## 1. Project Structure

```
ZT-IDS/
├── backend/            FastAPI application
│   ├── app/
│   │   ├── api/         REST endpoints (auth, resources, sessions, alerts, admin, ...)
│   │   ├── models/       SQLAlchemy models (User, Session, Device, SecurityEvent, Alert, ...)
│   │   ├── schemas/      Pydantic request/response schemas
│   │   ├── security/     Password hashing, JWT, MFA, session step-up store
│   │   ├── policy/       Risk Engine + Policy Engine + Alerting
│   │   ├── ids/          Deterministic detection rules (brute-force, new device, ...)
│   │   └── database/     DB engine/session setup
│   ├── alembic/          Database migrations
│   └── requirements.txt
├── frontend/            React + TypeScript + Tailwind dashboard
│   └── src/
│       ├── pages/        Login, Register, Dashboard, Sessions, Events, Users, Alerts
│       ├── components/   TrustRing, AttackSimulator, AlertsBadge, SecurityOverview, ...
│       └── api/          Axios client
└── docs/                Threat model / architecture documentation
```

---

## 2. Features Implemented

- **Authentication** — Argon2id password hashing, JWT sessions, registration/login
- **RBAC** — role-based access control, resource sensitivity tiers (public/internal/confidential/restricted)
- **Sessions & Devices** — real revocable session records, device fingerprinting, admin cross-user session management
- **Zero-Trust Policy Engine** — every protected request is re-evaluated, not just at login
- **Detection Engine** — real rule-based detection (brute-force, new device, unusual login time) + a synthetic event simulator for controlled testing (clearly labeled Real vs Synthetic in the UI)
- **Risk Engine** — weighted, time-windowed, fully explainable scoring
- **Adaptive Authentication** — TOTP-based step-up MFA with encrypted secrets and a temporary grace period
- **Alerts** — immediate per-event alerts + risk-escalation alerts, with an OPEN → INVESTIGATING → RESOLVED workflow
- **Admin Console** — live per-user risk, attack simulator, cross-user session revocation, risk-clearing that preserves the audit trail
- **Security Overview** — system-wide SOC-style summary (open alerts, at-risk users, recent events)

---

## 3. Prerequisites

Install these once on your machine:

| Tool | Purpose |
|---|---|
| [Docker Desktop](https://www.docker.com/products/docker-desktop/) | Runs PostgreSQL in a container |
| [Python 3.11+](https://www.python.org/downloads/) | Backend runtime |
| [Node.js 20 LTS](https://nodejs.org/) | Frontend runtime |
| [Git](https://git-scm.com/) | Version control |

---

## 4. Setup Instructions

### Step 1 — Clone the repository

```powershell
git clone <your-repo-url>
cd ZT-IDS
```

### Step 2 — Start PostgreSQL (Docker)

```powershell
docker run --name ztids-postgres -e POSTGRES_PASSWORD=devpassword -e POSTGRES_DB=ztids -p 5432:5432 -d postgres:16
```

Verify it's running:
```powershell
docker ps
```

### Step 3 — Backend setup

```powershell
cd backend
python -m venv venv
venv\Scripts\Activate.ps1
pip install -r requirements.txt
```

Create your local environment file from the template:
```powershell
Copy-Item .env.example .env
```
Open `.env` and set a real `SECRET_KEY` and `ENCRYPTION_KEY` (see comments inside the file for how to generate them). **Never commit `.env` — it's already excluded via `.gitignore`.**

Apply database migrations:
```powershell
alembic upgrade head
```

Start the backend:
```powershell
uvicorn app.main:app --reload
```
Backend is now running at **http://127.0.0.1:8000** (interactive API docs at `/docs`).

### Step 4 — Frontend setup

Open a **second terminal** (leave the backend running in the first):

```powershell
cd frontend
npm install
npm run dev
```
Frontend is now running at **http://localhost:5173**.

### Step 5 — Use the app

1. Go to `http://localhost:5173`
2. Register a new account at `/register`
3. To create an **admin** account for the full demo (Users/Events/Alerts pages), promote a user directly in the database:
   ```powershell
   docker exec -it ztids-postgres psql -U postgres -d ztids -c "UPDATE users SET role = 'ADMIN' WHERE username = 'your_username';"
   ```
   Log out and back in afterward — the role is embedded in the JWT at login time.

---

## 5. Every-Day Startup (after the first-time setup above)

Two terminals, every time you want to run the project:

**Terminal 1 — Backend**
```powershell
cd backend
venv\Scripts\Activate.ps1
docker start ztids-postgres
uvicorn app.main:app --reload
```

**Terminal 2 — Frontend**
```powershell
cd frontend
npm run dev
```

---

## 6. Real vs Synthetic Detection

The dashboard's Events page labels every event as either:

- **Real · Rule Engine** — genuinely reactive to real behavior: repeated failed logins (brute-force), a new browser/device fingerprint, or an unusual login hour.
- **Synthetic · Simulator** — admin-triggered via the Users page, for testing the Risk Engine and Policy Engine without needing a live network attack range (port scan, abnormal data transfer, unusual resource access).

This distinction is intentional and documented in `docs/PHASE0_THREAT_MODEL.md` — the AI/ML layer (if added) and the synthetic simulator are never presented as live network telemetry.

---

## 7. Tech Stack

**Backend:** Python 3, FastAPI, SQLAlchemy, Alembic, PostgreSQL, python-jose (JWT), passlib + argon2-cffi (Argon2id), pyotp (TOTP MFA), cryptography (Fernet encryption for MFA secrets)

**Frontend:** React, TypeScript, Vite, Tailwind CSS, React Router, Axios, lucide-react

**Infrastructure:** Docker (PostgreSQL), Alembic migrations, REST API, CORS-secured endpoints

---

## 8. Security Design Notes

- Passwords are hashed with **Argon2id** — never stored in plaintext.
- MFA secrets are **encrypted at rest** (Fernet) — never stored in plaintext.
- The **AI/ML layer never makes the final access decision** — the deterministic Policy Engine always does; risk scores are only ever one input.
- Clearing risk **resolves** events rather than deleting them, preserving the audit trail.
- All timestamps are stored in **UTC** on the backend; the frontend converts to the viewer's local time for display.

---

## 9. Documentation

See `docs/PHASE0_THREAT_MODEL.md` for the full threat model, asset inventory, risk/trust scoring methodology, and architecture rationale written before implementation began.
