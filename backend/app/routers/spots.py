# endpoints for study spots: map pins, list view, search/filter, spot page
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import text

from app.database import get_db, to_dict, to_dicts

router = APIRouter(tags=["spots"])

# allowed sort options -> order by clause (a whitelist, so users can't inject sql)
SORTS = {
    "rating": "avg_rating DESC",
    "reviews": "num_reviews DESC",
    "name": "s.name ASC",
}


@router.get("/spots")
def list_spots(
    search: str = "",
    min_outlets: float = 0,
    min_wifi: float = 0,
    min_comfort: float = 0,
    min_space: float = 0,
    min_quiet: float = 0,
    sort: str = "rating",
    db=Depends(get_db),
):
    # every spot with its average scores.
    # left join keeps spots with no reviews; coalesce treats them as 0 for filters.
    # today's hours come along so the ui can show "open - closes 2 am".
    # note: dayofweek/curdate use the db server's time zone (cloud sql defaults to utc)
    order_by = SORTS.get(sort, SORTS["rating"])
    sql = text(f"""
        SELECT s.spot_id, s.name, s.spot_type, s.building_name, s.room_number, s.floor,
               s.latitude, s.longitude,
               TIME_FORMAT(h.open_time, '%H:%i')  AS open_time,
               TIME_FORMAT(h.close_time, '%H:%i') AS close_time,
               ROUND(AVG((r.wifi_score + r.outlet_score + r.comfort_score
                          + r.quietness_score + r.spaciousness_score) / 5), 1) AS avg_rating,
               ROUND(AVG(r.wifi_score), 1)         AS avg_wifi,
               ROUND(AVG(r.outlet_score), 1)       AS avg_outlets,
               ROUND(AVG(r.comfort_score), 1)      AS avg_comfort,
               ROUND(AVG(r.spaciousness_score), 1) AS avg_space,
               ROUND(AVG(r.quietness_score), 1)    AS avg_quiet,
               COUNT(r.review_id) AS num_reviews, 
               (SELECT p.filepath FROM photo p
                JOIN review pr ON p.review_id = pr.review_id
                WHERE pr.spot_id = s.spot_id
                ORDER BY p.photo_id DESC LIMIT 1) AS thumbnail
        FROM All_Spots s
        LEFT JOIN Review r ON s.spot_id = r.spot_id
        LEFT JOIN Building_Hours h
               ON h.building_id = s.building_id AND h.day_of_week = DAYOFWEEK(CURDATE())
        WHERE :search = '' OR s.name LIKE :pattern OR s.building_name LIKE :pattern
        GROUP BY s.spot_id, s.name, s.spot_type, s.building_name, s.room_number, s.floor,
                 s.latitude, s.longitude, h.open_time, h.close_time
        HAVING COALESCE(AVG(r.outlet_score), 0)       >= :min_outlets
           AND COALESCE(AVG(r.wifi_score), 0)         >= :min_wifi
           AND COALESCE(AVG(r.comfort_score), 0)      >= :min_comfort
           AND COALESCE(AVG(r.spaciousness_score), 0) >= :min_space
           AND COALESCE(AVG(r.quietness_score), 0)    >= :min_quiet
        ORDER BY {order_by}
    """)
    return to_dicts(db.execute(sql, {
        "search": search,
        "pattern": f"%{search}%",
        "min_outlets": min_outlets,
        "min_wifi": min_wifi,
        "min_comfort": min_comfort,
        "min_space": min_space,
        "min_quiet": min_quiet,
    }))


@router.get("/spots/{spot_id}")
def get_spot(spot_id: int, db=Depends(get_db)):
    # spot page: details, average scores, weekly hours, and its reviews
    spot = to_dict(db.execute(text("SELECT * FROM All_Spots WHERE spot_id = :id"), {"id": spot_id}))
    if spot is None:
        raise HTTPException(404, "spot not found")

    spot["averages"] = to_dict(db.execute(text("""
        SELECT ROUND(AVG(wifi_score), 1)         AS avg_wifi,
               ROUND(AVG(outlet_score), 1)       AS avg_outlets,
               ROUND(AVG(comfort_score), 1)      AS avg_comfort,
               ROUND(AVG(quietness_score), 1)    AS avg_quiet,
               ROUND(AVG(spaciousness_score), 1) AS avg_space,
               ROUND(AVG((wifi_score + outlet_score + comfort_score
                          + quietness_score + spaciousness_score) / 5), 1) AS avg_rating,
               COUNT(*) AS num_reviews
        FROM Review
        WHERE spot_id = :id
    """), {"id": spot_id}))

    spot["hours"] = to_dicts(db.execute(text("""
        SELECT h.day_of_week,
               TIME_FORMAT(h.open_time, '%H:%i')  AS open_time,
               TIME_FORMAT(h.close_time, '%H:%i') AS close_time
        FROM Building_Hours h
        JOIN Indoor_Spot i ON h.building_id = i.building_id
        WHERE i.spot_id = :id
        ORDER BY h.day_of_week
    """), {"id": spot_id}))

    spot["reviews"] = to_dicts(db.execute(text("""
        SELECT r.review_id, r.username,
               r.wifi_score, r.outlet_score, r.comfort_score, r.quietness_score, r.spaciousness_score,
               ROUND((r.wifi_score + r.outlet_score + r.comfort_score
                      + r.quietness_score + r.spaciousness_score) / 5, 1) AS overall_rating,
               r.text_body, r.created_at,
               SUM(CASE WHEN e.is_positive = TRUE  THEN 1 ELSE 0 END) AS num_up,
               SUM(CASE WHEN e.is_positive = FALSE THEN 1 ELSE 0 END) AS num_down
        FROM Review r
        LEFT JOIN Review_Endorsement e ON r.review_id = e.review_id
        WHERE r.spot_id = :id
        GROUP BY r.review_id
        ORDER BY r.created_at DESC
    """), {"id": spot_id}))

    spot["photos"] = to_dicts(db.execute(text("""
        SELECT p.photo_id, p.filepath, p.review_id
        FROM Photo p
        JOIN Review r ON p.review_id = r.review_id
        WHERE r.spot_id = :id
        ORDER BY p.photo_id DESC
    """), {"id": spot_id}))

    return spot


@router.get("/buildings")
def list_buildings(db=Depends(get_db)):
    # create review form: building dropdown
    return to_dicts(db.execute(text("SELECT building_id, name FROM Building ORDER BY name")))


@router.get("/buildings/{building_id}/rooms")
def list_rooms(building_id: int, db=Depends(get_db)):
    # create review form: rooms in the chosen building
    return to_dicts(db.execute(text("""
        SELECT room_number, floor
        FROM Room
        WHERE building_id = :id
        ORDER BY floor, room_number
    """), {"id": building_id}))
