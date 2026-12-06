// the logged-in user's reviews, with edit and delete buttons
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { deleteReview, getMyReviews } from "../api.js";
import { useAuth } from "../auth.jsx";
import ScoreLine from "../components/ScoreLine.jsx";
import PhotoTile from "../components/PhotoTile.jsx";
import { SignInPrompt } from "../components/SignIn.jsx";

export default function MyReviewsPage() {
  const { user, loading } = useAuth();
  const [reviews, setReviews] = useState([]);
  const [sort, setSort] = useState("recent");

  const load = () => getMyReviews().then(setReviews);
  useEffect(() => { if (user) load(); }, [user]);

  async function handleDelete(reviewId) {
    if (!confirm("Delete this review? Its photos, comments, and reactions go too.")) return;
    try {
      await deleteReview(reviewId);
      load();
    } catch (err) {
      alert("Couldn't delete (is the backend running?)");
    }
  }

  // sorting is done here since it's only the user's own handful of reviews
  const sorted = [...reviews].sort((a, b) =>
    sort === "rating"
      ? b.overall_rating - a.overall_rating
      : new Date(b.created_at) - new Date(a.created_at)
  );

  if (!user) return loading ? <p>Loading...</p> : <SignInPrompt action="see your reviews" />;

  return (
    <div>
      <div className="mb-4 flex items-end justify-between">
        <div>
          <h1 className="text-3xl">My Reviews</h1>
          <p className="text-gray-500">{reviews.length} reviews by @{user.username}</p>
        </div>
        <select value={sort} onChange={(e) => setSort(e.target.value)}
          className="rounded-lg border border-gray-300 bg-white px-4 py-2 font-bold">
          <option value="recent">Sort: Most recent</option>
          <option value="rating">Sort: Highest rated</option>
        </select>
      </div>

      <div className="space-y-4">
        {sorted.map((r) => (
          <div key={r.review_id} className="flex gap-6 rounded-3xl border border-gray-300 bg-white p-5">
            <PhotoTile filepath={r.thumbnail} />
            <div className="flex-1">
              <Link to={`/reviews/${r.review_id}`} className="text-2xl font-bold text-navy hover:underline">
                {r.spot_name}{r.room_number && ` · Room ${r.room_number}`}
              </Link>
              <p className="text-sm text-gray-500">
                Your review · {new Date(r.created_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
              </p>
              <p className="my-2">{r.text_body}</p>
              <ScoreLine outlets={r.outlet_score} wifi={r.wifi_score} comfort={r.comfort_score}
                space={r.spaciousness_score} quiet={r.quietness_score} />
            </div>
            <div className="flex flex-col items-end gap-3">
              <p className="text-2xl font-bold text-orange">★ {Math.round(r.overall_rating)}/5</p>
              <div className="flex gap-2">
                <Link to={`/reviews/${r.review_id}/edit`}
                  className="rounded-lg bg-blue-50 px-4 py-2 font-bold text-navy">Edit</Link>
                <button onClick={() => handleDelete(r.review_id)}
                  className="rounded-lg border border-gray-300 px-4 py-2 font-bold text-red-700">Delete</button>
              </div>
            </div>
          </div>
        ))}
      </div>
      <p className="mt-3 text-sm text-gray-500">
        Amenity ratings: 1–5. Higher = better / more available; quietness: 1 loud → 5 quiet.
      </p>
    </div>
  );
}
