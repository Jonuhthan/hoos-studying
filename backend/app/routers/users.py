# endpoints for the logged-in user: profile and my reviews
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import text

from app.auth import get_current_user
from app.database import get_db, to_dict, to_dicts
from app.photos import delete_photo_files
from app.schemas import ProfileUpdate

router = APIRouter(prefix="/me", tags=["me"])


@router.get("")
def get_profile(user=Depends(get_current_user), db=Depends(get_db)):
    # profile page: everything except the password
    profile = to_dict(db.execute(text("""
        SELECT username, first_name, last_name, email, graduation_year, student_status
        FROM User
        WHERE username = :user
    """), {"user": user}))
    if profile is None:
        raise HTTPException(404, "user not found")
    return profile


@router.put("")
def update_profile(body: ProfileUpdate, user=Depends(get_current_user), db=Depends(get_db)):
    # profile page: save changes. the status check constraint guards bad values
    db.execute(text("""
        UPDATE User
        SET first_name = :first_name, last_name = :last_name,
            graduation_year = :graduation_year, student_status = :student_status
        WHERE username = :user
    """), {"user": user, **body.model_dump()})
    return {"ok": True}


@router.delete("")
def delete_account(user=Depends(get_current_user), db=Depends(get_db)):
    # grab their photo paths first so the files can be removed from the bucket too
    paths = [p["filepath"] for p in to_dicts(db.execute(text("""
        SELECT p.filepath FROM Photo p
        JOIN Review r ON p.review_id = r.review_id
        WHERE r.username = :user
    """), {"user": user}))]
    # the foreign keys cascade, so their reviews, comments, and reactions go too
    db.execute(text("DELETE FROM User WHERE username = :user"), {"user": user})
    delete_photo_files(paths)
    return {"ok": True}


@router.get("/reviews")
def my_reviews(user=Depends(get_current_user), db=Depends(get_db)):
    # my reviews page: newest first, with the first photo as a thumbnail
    return to_dicts(db.execute(text("""
        SELECT r.review_id, r.spot_id, s.name AS spot_name, s.room_number, s.floor,
               r.wifi_score, r.outlet_score, r.comfort_score, r.quietness_score, r.spaciousness_score,
               ROUND((r.wifi_score + r.outlet_score + r.comfort_score
                      + r.quietness_score + r.spaciousness_score) / 5, 1) AS overall_rating,
               r.text_body, r.created_at,
               (SELECT MIN(p.filepath) FROM Photo p WHERE p.review_id = r.review_id) AS thumbnail
        FROM Review r
        JOIN All_Spots s ON r.spot_id = s.spot_id
        WHERE r.username = :user
        ORDER BY r.created_at DESC
    """), {"user": user}))
