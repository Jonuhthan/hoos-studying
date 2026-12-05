# entry point: run with `uvicorn app.main:app --reload` from the backend folder
import os

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.routers import reviews, spots, users

app = FastAPI(title="Hoos Studying API")

# lets the react app (a different port) call this api from the browser
app.add_middleware(
    CORSMiddleware,
    allow_origins=[os.getenv("FRONTEND_URL", "http://localhost:5173")],
    allow_methods=["*"],
    allow_headers=["*"],
)

# each router holds the endpoints for one feature
app.include_router(spots.router)
app.include_router(reviews.router)
app.include_router(users.router)


@app.get("/health")
def health():
    # quick check that the server is up
    return {"status": "ok"}
