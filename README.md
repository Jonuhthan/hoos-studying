# Hoos Studying

A platform for UVA students to rate, pin, and map study spots around grounds. Users sign in with Google, review indoor rooms or outdoor spots, upload photos, and react to and comment on each other's reviews. This project was created for CS 4750 by Jonathan Lam and Andrey Moore.

## Repo Structure

- `frontend/` is the React app built with Vite, TailwindCSS for styling, and Leaflet for the map. All of its data comes from the backend.
- `backend/` is the FastAPI app. Its endpoints run parameterized SQL through SQLAlchemy, check Google sign-in tokens, and store review photos in a Google Cloud Storage bucket.
- `db/` holds the MySQL scripts for our database, which is hosted on Google Cloud SQL:
  - `schema.sql` creates the tables, constraints, triggers, and the `All_Spots` view
  - `security.sql` creates the roles (`developer`, `app`, `readonly`), the `hoos_app` user the backend connects as, and their privileges
  - `seed.sql` fills the tables with sample data
  - `milestone2.sql` is our milestone 2 submission, kept for reference only

## Running locally

1. **Database:** run `db/schema.sql`, then `db/security.sql`, then `db/seed.sql`. To use the Cloud SQL database from your computer, run the Cloud SQL Auth Proxy so it's reachable at `127.0.0.1:3306`.
2. **Backend:** in `backend/`, create a virtual environment, `pip install -r requirements.txt`, copy `.env.example` to `.env` and fill it in (`DATABASE_URL`, `FRONTEND_URL`, `GOOGLE_CLIENT_ID`, `PHOTO_BUCKET`), then run `uvicorn app.main:app --reload`. API docs are at http://localhost:8000/docs. Uploading photos locally needs Google Cloud credentials (`gcloud auth application-default login`).
3. **Frontend:** in `frontend/`, copy `.env.example` to `.env` and fill it in (`VITE_API_URL`, `VITE_GOOGLE_CLIENT_ID`, `VITE_PHOTO_BASE_URL`), run `npm install` then `npm run dev`, and open http://localhost:5173.

## Deployment

The frontend and backend each run as a Google Cloud Run service built from their `Dockerfile`. Cloud Build triggers redeploy them whenever `main` changes. The backend connects to Cloud SQL as `hoos_app`, and its environment variables are set on the Cloud Run service, not in the repo. The frontend's build-time settings are in `frontend/.env.production`.
