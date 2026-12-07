# endpoints for reviews, plus their photos, reactions, and comments
from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from sqlalchemy import text

from app.auth import get_current_user, get_optional_user
from app.database import get_db, to_dict, to_dicts
from app.schemas import CommentCreate, Reaction, ReviewCreate, ReviewScores
from app.photos import ALLOWED_TYPES, MAX_BYTES, MAX_PER_REVIEW, delete_photo_files, save_photo

router = APIRouter(tags=["reviews"])


@router.get("/reviews/latest")
def latest_reviews(limit: int = 3, db=Depends(get_db)):
    # home page sidebar: newest reviews first
    return to_dicts(db.execute(text("""
        SELECT r.review_id, r.username, r.spot_id, s.name AS spot_name, r.text_body, r.created_at,
               ROUND((r.wifi_score + r.outlet_score + r.comfort_score
                      + r.quietness_score + r.spaciousness_score) / 5, 1) AS overall_rating
        FROM Review r
        JOIN All_Spots s ON r.spot_id = s.spot_id
        ORDER BY r.created_at DESC
        LIMIT :limit
    """), {"limit": limit}))


@router.get("/reviews/{review_id}")
def get_review(review_id: int, user=Depends(get_optional_user), db=Depends(get_db)):
    # review page: scores, text, thumbs counts, photos, and comments
    review = to_dict(db.execute(text("""
        SELECT r.review_id, r.username, r.spot_id, s.name AS spot_name,
               s.building_name, s.room_number, s.floor,
               r.wifi_score, r.outlet_score, r.comfort_score, r.quietness_score, r.spaciousness_score,
               r.text_body, r.created_at,
               SUM(CASE WHEN e.is_positive = TRUE  THEN 1 ELSE 0 END) AS num_up,
               SUM(CASE WHEN e.is_positive = FALSE THEN 1 ELSE 0 END) AS num_down
        FROM Review r
        JOIN All_Spots s ON r.spot_id = s.spot_id
        LEFT JOIN Review_Endorsement e ON r.review_id = e.review_id
        WHERE r.review_id = :id
        GROUP BY r.review_id, s.name, s.building_name, s.room_number, s.floor
    """), {"id": review_id}))
    if review is None:
        raise HTTPException(404, "review not found")

    # the logged-in user's own reaction, if any (visitors have none)
    mine = user and to_dict(db.execute(text("""
        SELECT is_positive FROM Review_Endorsement
        WHERE username = :user AND review_id = :id
    """), {"user": user, "id": review_id}))
    review["my_reaction"] = None if mine is None else bool(mine["is_positive"])

    # photos and comments with their thumbs counts
    review["photos"] = to_dicts(db.execute(text(
        "SELECT photo_id, filepath FROM Photo WHERE review_id = :id"
    ), {"id": review_id}))
    review["comments"] = to_dicts(db.execute(text("""
        SELECT c.comment_num, c.username, c.text_body, c.created_at,
               SUM(CASE WHEN e.is_positive = TRUE  THEN 1 ELSE 0 END) AS num_up,
               SUM(CASE WHEN e.is_positive = FALSE THEN 1 ELSE 0 END) AS num_down,
               MAX(CASE WHEN e.username = :user THEN e.is_positive END) AS my_reaction
        FROM Comment c
        LEFT JOIN Comment_Endorsement e
               ON c.review_id = e.review_id AND c.comment_num = e.comment_num
        WHERE c.review_id = :id
        GROUP BY c.review_id, c.comment_num
        ORDER BY c.comment_num
    """), {"id": review_id, "user": user}))
    for c in review["comments"]:
        c["my_reaction"] = None if c["my_reaction"] is None else bool(c["my_reaction"])
    return review


def _next_spot_id(db):
    # both spot tables share one id range, so take the next id across both
    return db.execute(text("SELECT COALESCE(MAX(spot_id), 0) + 1 FROM All_Spots")).scalar()


@router.post("/reviews", status_code=201)
def create_review(body: ReviewCreate, user=Depends(get_current_user), db=Depends(get_db)):
    if body.spot_id is not None:
        # reviewing a spot that already exists (indoor or outdoor)
        spot = to_dict(db.execute(text("SELECT spot_id FROM All_Spots WHERE spot_id = :id"),
                                  {"id": body.spot_id}))
        if spot is None:
            raise HTTPException(404, "spot not found")
        spot_id = body.spot_id

    elif body.building_id is not None:
        # indoor: the room has to exist, then find its spot or make one
        room = to_dict(db.execute(text("""
            SELECT room_number FROM Room
            WHERE building_id = :building_id AND room_number = :room_number
        """), {"building_id": body.building_id, "room_number": body.room_number}))
        if room is None:
            if body.floor is None:
                raise HTTPException(404, "room not found")
            building = to_dict(db.execute(text("SELECT building_id FROM Building WHERE building_id = :id"),
                                          {"id": body.building_id}))
            if building is None:
                raise HTTPException(404, "building not found")
            # if someone adds the same room at the same moment, keep theirs
            db.execute(text("""
                INSERT IGNORE INTO Room (building_id, room_number, floor)
                VALUES (:building_id, :room_number, :floor)
            """), {"building_id": body.building_id, "room_number": body.room_number, "floor": body.floor})
            room = {"room_number": body.room_number}

        # use the room number as stored
        room_number = room["room_number"]
        spot = to_dict(db.execute(text("""
            SELECT spot_id FROM Indoor_Spot
            WHERE building_id = :building_id AND room_number = :room_number
        """), {"building_id": body.building_id, "room_number": room_number}))
        if spot is None:
            spot_id = _next_spot_id(db)
            db.execute(text("""
                INSERT INTO Indoor_Spot (spot_id, name, building_id, room_number)
                VALUES (:spot_id, :name, :building_id, :room_number)
            """), {"spot_id": spot_id, "name": body.spot_name,
                   "building_id": body.building_id, "room_number": room_number})
        else:
            spot_id = spot["spot_id"]

    else:
        # outdoor: a new spot where the user dropped a pin on the map
        spot_id = _next_spot_id(db)
        db.execute(text("""
            INSERT INTO Outdoor_Spot (spot_id, name, latitude, longitude)
            VALUES (:spot_id, :name, :latitude, :longitude)
        """), {"spot_id": spot_id, "name": body.spot_name,
               "latitude": round(body.latitude, 6), "longitude": round(body.longitude, 6)})

    # add the review itself; review_id and created_at are automatic
    result = db.execute(text("""
        INSERT INTO Review (username, spot_id, wifi_score, outlet_score, comfort_score,
                            quietness_score, spaciousness_score, text_body)
        VALUES (:user, :spot_id, :wifi_score, :outlet_score, :comfort_score,
                :quietness_score, :spaciousness_score, :text_body)
    """), {"user": user, "spot_id": spot_id, **body.model_dump(include=set(ReviewScores.model_fields))})
    return {"review_id": result.lastrowid, "spot_id": spot_id}


@router.put("/reviews/{review_id}")
def update_review(review_id: int, body: ReviewScores, user=Depends(get_current_user), db=Depends(get_db)):
    # edit page: change scores and text. username check = only your own review
    result = db.execute(text("""
        UPDATE Review
        SET wifi_score = :wifi_score, outlet_score = :outlet_score, comfort_score = :comfort_score,
            quietness_score = :quietness_score, spaciousness_score = :spaciousness_score,
            text_body = :text_body
        WHERE review_id = :id AND username = :user
    """), {"id": review_id, "user": user, **body.model_dump()})
    if result.rowcount == 0:
        raise HTTPException(404, "review not found or not yours")
    return {"ok": True}


@router.delete("/reviews/{review_id}")
def delete_review(review_id: int, user=Depends(get_current_user), db=Depends(get_db)):
    # my reviews page: delete. cascades to photos, comments, and reactions
    # grab photo paths first so their files can be removed form the bucket too
    paths = [p["filepath"] for p in to_dicts(db.execute(text(
        "SELECT filepath FROM Photo WHERE review_id = :id"
    ), {"id": review_id}))]
    result = db.execute(text(
        "DELETE FROM Review WHERE review_id = :id AND username = :user"
    ), {"id": review_id, "user": user})
    if result.rowcount == 0:
        raise HTTPException(404, "review not found or not yours")
    delete_photo_files(paths)
    return {"ok": True}

@router.post("/reviews/{review_id}/photos", status_code=201)
def add_photos(review_id: int, files: list[UploadFile] = File(...), 
               user=Depends(get_current_user), db=Depends(get_db)):
    # review form: upload photo(s) to the bucket, then save paths in the photo table
    review = to_dict(db.execute(text("SELECT username FROM "
    "Review WHERE review_id = :id"), {"id": review_id}))
    if review is None or review["username"] != user:
        raise HTTPException(404, "review not found or not yours")

    existing = db.execute(text("SELECT COUNT(*) FROM Photo Where review_id = :id"), 
                          {"id": review_id}).scalar()
    if existing  + len(files) > MAX_PER_REVIEW:
        raise HTTPException(400, f"max {MAX_PER_REVIEW} photos per review")

    # check files before uploading, one bad file -> whole batch rejected
    checked = []
    for f in files:
        if f.content_type not in ALLOWED_TYPES:
            raise HTTPException(400, f"file {f.filename} has unsupported type {f.content_type}")
        data = f.file.read(MAX_BYTES + 1)
        if not data:
            raise HTTPException(400, f"file {f.filename} is empty")
        if len(data) > MAX_BYTES:
            raise HTTPException(400, f"file {f.filename} exceeds {MAX_BYTES} bytes")
        checked.append((f.filename, data, f.content_type))

    uploaded, photos = [], []
    try: 
        for _, data, content_type in checked:
            filepath = save_photo(review_id, data, content_type)
            uploaded.append(filepath)
            result = db.execute(text("INSERT INTO Photo (review_id, filepath) VALUES (:id, :filepath)"),
                                {"id": review_id, "filepath": filepath})
            photos.append({"photo_id": result.lastrowid, "filepath": filepath})
    except Exception:
        delete_photo_files(uploaded)
        raise HTTPException(500, "failed to save photo(s)")
    return photos

@router.delete("/photos/{photo_id}")
def delete_photo(photo_id: int, user=Depends(get_current_user), db=Depends(get_db)):
    # edit page: remove one photo. the join makes sure the review is yours.
    photo = to_dict(db.execute(text("""SELECT p.filepath FROM Photo p
        JOIN Review r ON p.review_id = r.review_id
        WHERE p.photo_id = :id AND r.username = :user"""), {"id": photo_id, "user": user}))
    if photo is None:
        raise HTTPException(404, "photo not found or not yours")
    db.execute(text("DELETE FROM Photo WHERE photo_id = :id"), {"id": photo_id})
    delete_photo_files([photo["filepath"]])
    return {"ok": True}


@router.put("/reviews/{review_id}/reaction")
def set_reaction(review_id: int, body: Reaction, user=Depends(get_current_user), db=Depends(get_db)):
    # thumbs up/down: insert, or flip it if one already exists
    db.execute(text("""
        INSERT INTO Review_Endorsement (username, review_id, is_positive)
        VALUES (:user, :id, :is_positive)
        ON DUPLICATE KEY UPDATE is_positive = :is_positive
    """), {"user": user, "id": review_id, "is_positive": body.is_positive})
    return {"ok": True}


@router.delete("/reviews/{review_id}/reaction")
def remove_reaction(review_id: int, user=Depends(get_current_user), db=Depends(get_db)):
    # take back your thumbs up/down
    db.execute(text("""
        DELETE FROM Review_Endorsement WHERE username = :user AND review_id = :id
    """), {"user": user, "id": review_id})
    return {"ok": True}


@router.post("/reviews/{review_id}/comments", status_code=201)
def add_comment(review_id: int, body: CommentCreate, user=Depends(get_current_user), db=Depends(get_db)):
    # comment_num is filled in by the trg_comment_number trigger
    db.execute(text("""
        INSERT INTO Comment (review_id, username, text_body)
        VALUES (:id, :user, :text_body)
    """), {"id": review_id, "user": user, "text_body": body.text_body})
    return {"ok": True}


@router.put("/reviews/{review_id}/comments/{comment_num}/reaction")
def set_comment_reaction(review_id: int, comment_num: int, body: Reaction,
                         user=Depends(get_current_user), db=Depends(get_db)):
    # thumbs up/down on a comment: insert, or flip it if one already exists
    db.execute(text("""
        INSERT INTO Comment_Endorsement (username, review_id, comment_num, is_positive)
        VALUES (:user, :id, :num, :is_positive)
        ON DUPLICATE KEY UPDATE is_positive = :is_positive
    """), {"user": user, "id": review_id, "num": comment_num, "is_positive": body.is_positive})
    return {"ok": True}


@router.delete("/reviews/{review_id}/comments/{comment_num}/reaction")
def remove_comment_reaction(review_id: int, comment_num: int,
                            user=Depends(get_current_user), db=Depends(get_db)):
    # take back your thumbs up/down on a comment
    db.execute(text("""
        DELETE FROM Comment_Endorsement
        WHERE username = :user AND review_id = :id AND comment_num = :num
    """), {"user": user, "id": review_id, "num": comment_num})
    return {"ok": True}
