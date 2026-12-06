# figures out who is making the request from their google sign-in token
import os
import re
from typing import Optional

from dotenv import load_dotenv
from fastapi import Depends, Header, HTTPException
from google.auth.transport import requests as google_requests
from google.oauth2 import id_token
from sqlalchemy import text

from app.database import get_db, to_dict

load_dotenv()

GOOGLE_CLIENT_ID = os.environ["GOOGLE_CLIENT_ID"]
google_request = google_requests.Request()


def _verify_token(authorization):
    # returns google's info about the user, or none if no token was sent
    if not authorization or not authorization.startswith("Bearer "):
        return None
    try:
        info = id_token.verify_oauth2_token(authorization[7:], google_request, GOOGLE_CLIENT_ID)
    except ValueError:
        raise HTTPException(401, "invalid or expired sign-in")
    if not info.get("email_verified"):
        raise HTTPException(401, "google email not verified")
    return info


def _username_for(info, db):
    # finds the user with this email, or makes an account on their first sign-in
    row = to_dict(db.execute(text("SELECT username FROM User WHERE email = :email"),
                             {"email": info["email"]}))
    if row:
        return row["username"]

    # username comes from the email, with a number added if it's taken
    base = re.sub(r"[^a-z0-9_]", "", info["email"].split("@")[0].lower())[:25].ljust(3, "0")
    username, n = base, 1
    while to_dict(db.execute(text("SELECT username FROM User WHERE username = :u"), {"u": username})):
        n += 1
        username = f"{base}{n}"

    db.execute(text("""
        INSERT INTO User (username, first_name, last_name, email, password, student_status)
        VALUES (:username, :first_name, :last_name, :email, 'oauth-placeholder', 'Undergraduate')
    """), {"username": username, "email": info["email"],
           "first_name": (info.get("given_name") or "New")[:50],
           "last_name": (info.get("family_name") or "User")[:50]})
    return username


def get_optional_user(authorization: Optional[str] = Header(default=None), db=Depends(get_db)):
    # the signed-in username, or none for visitors who are just browsing
    info = _verify_token(authorization)
    return _username_for(info, db) if info else None


def get_current_user(user=Depends(get_optional_user)):
    # same as above but sign-in is required
    if user is None:
        raise HTTPException(401, "sign in required")
    return user
