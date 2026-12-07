// one study spot: average scores, hours, and every review of it
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { getSpot } from "../api.js";
import { formatTime, showScore, timeAgo } from "../utils.js";
import Stars from "../components/Stars.jsx";
import ScoreLine from "../components/ScoreLine.jsx";
import Avatar from "../components/Avatar.jsx";
import PhotoTile from "../components/PhotoTile.jsx";

const DAYS = ["", "Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]; // day_of_week 1 = sunday

export default function SpotPage() {
  const { spotId } = useParams(); // from the url /spots/:spotId
  const [spot, setSpot] = useState(null);

  useEffect(() => {
    getSpot(spotId).then(setSpot);
  }, [spotId]);

  if (!spot) return <p>Loading...</p>;
  const avg = spot.averages;

  return (
    <div className="grid gap-6 md:grid-cols-[1fr_280px]">
      <section>
        <h1 className="text-3xl">{spot.name}</h1>
        <p className="mb-2 text-gray-500">
          {spot.spot_type === "Outdoor" ? "Outdoor spot" : `${spot.building_name} · Floor ${spot.floor} · Room ${spot.room_number}`}
        </p>
        <div className="mb-2 flex items-center gap-2">
          <Stars value={avg.avg_rating} />
          <span className="text-lg font-bold">{showScore(avg.avg_rating)}</span>
          <span className="text-gray-500">({avg.num_reviews} review{avg.num_reviews === 1 ? "" : "s"})</span>
        </div>
                <ScoreLine outlets={avg.avg_outlets} wifi={avg.avg_wifi} comfort={avg.avg_comfort}
          space={avg.avg_space} quiet={avg.avg_quiet} />
        {spot.photos.length > 0 && (
          <div className="mt-6 flex gap-3 overflow-x-auto pb-2">
            {spot.photos.map((p) => (
              <Link key={p.photo_id} to={`/reviews/${p.review_id}`}>
                <PhotoTile filepath={p.filepath} />
              </Link>
            ))}
          </div>
        )}
          

        <div className="mb-3 mt-8 flex items-center justify-between">
          <h2 className="text-2xl">Reviews</h2>
          <Link to={`/reviews/new?spot=${spot.spot_id}`}
            className="rounded-lg bg-orange px-4 py-2 font-bold text-white">
            Write a review
          </Link>
        </div>
        <div className="space-y-4">
          {spot.reviews.map((r) => (
            <Link key={r.review_id} to={`/reviews/${r.review_id}`}
              className="block rounded-2xl border border-gray-300 bg-white p-4 hover:shadow">
              <div className="flex items-center gap-3">
                <Avatar username={r.username} />
                <span className="font-semibold">@{r.username}</span>
                <span className="ml-auto text-sm text-gray-500">{timeAgo(r.created_at)}</span>
              </div>
              <p className="my-2">{r.text_body}</p>
              <div className="flex items-center gap-4">
                <Stars value={r.overall_rating} size="text-base" />
                <span className="text-sm text-gray-500">👍 {r.num_up} · 👎 {r.num_down}</span>
              </div>
            </Link>
          ))}
          {spot.reviews.length === 0 && <p className="text-gray-500">No reviews yet.</p>}
        </div>
      </section>

      {/* hours only exist for indoor spots */}
      <aside className="h-fit rounded-2xl border border-gray-300 bg-white p-4">
        <h2 className="mb-2 text-xl">Hours</h2>
        {spot.hours.length === 0 && <p className="text-gray-500">No hours listed.</p>}
        {spot.hours.map((h) => (
          <p key={h.day_of_week} className="flex justify-between">
            <span>{DAYS[h.day_of_week]}</span>
            <span>{formatTime(h.open_time)} – {formatTime(h.close_time)}</span>
          </p>
        ))}
      </aside>
    </div>
  );
}
