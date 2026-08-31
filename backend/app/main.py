from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.api.auth import router as auth_router
from app.api.resources import router as resources_router
from app.api.sessions import router as sessions_router
from app.api.simulation import router as simulation_router
from app.api.risk import router as risk_router
from app.api.mfa import router as mfa_router
from app.api.admin import router as admin_router
from app.api.alerts import router as alerts_router

app = FastAPI(title="ZT-IDS API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router)
app.include_router(resources_router)
app.include_router(sessions_router)
app.include_router(simulation_router)
app.include_router(risk_router)
app.include_router(mfa_router)
app.include_router(admin_router)
app.include_router(alerts_router)


@app.get("/")
def root():
    return {"status": "ZT-IDS backend running"}
