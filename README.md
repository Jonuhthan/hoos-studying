# Hoos Studying

A platform for UVA students to rank, pin, and map study spots around grounds. This project was created for CS 4750 by Jonathan Lam and Andrey Moore.

## Repo Structure

- `frontend/` is the React app that was made with Vite, TailwindCSS for styling, and Leaflet for the map. Because our db has not yet been connected, some data is currently mocked.
- `backend/` is the FastAPI app with API endpoints that run plain SQL queries through SQLAlchemy to match the queries we specified in milestone 2.
- `db/` holds the MySQL scripts to create, populate, and interact with our db that we plan to host on Google GCP.

## Running locally

1. **Database:** run `db/schema.sql` then `db/seed.sql` on a MySQL instance. 
2. **Backend:** in `backend/`, create a virtual environment, `pip install -r requirements.txt`, copy `.env.example` to `.env` and fill it in, then `uvicorn app.main:app --reload`. API docs are at http://localhost:8000/docs.
3. **Frontend:** in `frontend/`, run `npm install` then `npm run dev` and open http://localhost:5173.
