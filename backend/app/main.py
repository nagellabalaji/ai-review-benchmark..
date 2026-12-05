import os
from pathlib import Path
import asyncio
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from app.core.config import settings
from app.core.database import store
from app.api import (
    prs_router,
    reviewers_router,
    benchmarks_router,
    proofline_router,
    reports_router,
)
from app.models.schemas import RunBenchmarkRequest
from app.services.benchmark_service import BenchmarkService

app = FastAPI(
    title=settings.PROJECT_NAME,
    version=settings.VERSION,
    description=(
        "AI Review Benchmark - Production benchmarking platform evaluating multiple AI code reviewers "
        "on identical GitHub pull requests with independent AST Ground Truth verification."
    ),
    docs_url="/docs",
    redoc_url="/redoc",
)

# CORS Middleware for local and separately hosted React frontends (e.g. GitHub Pages)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Register routers under /api
app.include_router(prs_router, prefix=settings.API_PREFIX)
app.include_router(reviewers_router, prefix=settings.API_PREFIX)
app.include_router(benchmarks_router, prefix=settings.API_PREFIX)
app.include_router(proofline_router, prefix=settings.API_PREFIX)
app.include_router(reports_router, prefix=settings.API_PREFIX)


@app.get("/api/health")
def health_check():
    return {
        "status": "healthy",
        "service": settings.PROJECT_NAME,
        "version": settings.VERSION,
        "openai_configured": bool(settings.OPENAI_API_KEY),
        "github_configured": bool(settings.GITHUB_TOKEN),
    }


# Mount built frontend static files if available
frontend_dist = Path(__file__).resolve().parent.parent.parent / "frontend" / "dist"
if frontend_dist.exists() and (frontend_dist / "index.html").exists():
    app.mount("/assets", StaticFiles(directory=str(frontend_dist / "assets")), name="assets")

    @app.get("/{full_path:path}")
    async def serve_frontend(full_path: str):
        # Do not intercept api or docs routes
        if full_path.startswith("api") or full_path in ["docs", "redoc", "openapi.json"]:
            return None
        target = frontend_dist / full_path
        if target.exists() and target.is_file():
            return FileResponse(target)
        return FileResponse(frontend_dist / "index.html")


@app.on_event("startup")
async def startup_event():
    # If no benchmark runs exist in store, automatically run an initial baseline benchmark
    # on Curated PR 101 so the comparison dashboard is rich with verified data on first launch!
    existing_runs = store.get_all_benchmark_runs()
    if not existing_runs:
        print("[Startup] Seeding initial baseline benchmark on curated PR 101...")
        try:
            curated_prs = store.get_all_prs()
            if curated_prs:
                init_req = RunBenchmarkRequest(
                    pr_id=curated_prs[0].id,
                    reviewer_ids=["security", "bug-detection", "code-quality"],
                    force_simulation=True,
                )
                await BenchmarkService.run_benchmark(init_req)
                print("[Startup] Baseline benchmark seeded successfully!")
        except Exception as e:
            print(f"[Startup] Error seeding baseline benchmark: {e}")


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("app.main:app", host="0.0.0.0", port=8000, reload=True)

