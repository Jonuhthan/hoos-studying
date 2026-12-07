// one review: scores, text, photos, thumbs up/down, and comments
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  addComment, getReview, removeCommentReaction, removeReaction, setCommentReaction, setReaction,
} from "../api.js";
import { useAuth } from "../auth.jsx";
import { timeAgo } from "../utils.js";
import Stars from "../components/Stars.jsx";
import Avatar from "../components/Avatar.jsx";
import PhotoTile from "../components/PhotoTile.jsx";

export default function ReviewPage() {
  const { reviewId } = useParams();
  const { user } = useAuth();
  const [review, setReview] = useState(null);
  const [photoIndex, setPhotoIndex] = useState(0);
  const [newComment, setNewComment] = useState("");

  // reloads on sign in or out so my_reaction matches whoever is signed in
  const load = () => getReview(reviewId).then(setReview);
  useEffect(() => { load(); }, [reviewId, user]);

  // clicking the thumb you already picked removes it; otherwise sets/flips it
  async function react(isPositive) {
    try {
      if (review.my_reaction === isPositive) await removeReaction(reviewId);
      else await setReaction(reviewId, isPositive);
      load();
    } catch (err) {
      alert("Couldn't save your reaction (is the backend running?)");
    }
  }

  // same toggle as above, but for one comment
  async function reactToComment(comment, isPositive) {
    try {
      if (comment.my_reaction === isPositive) await removeCommentReaction(reviewId, comment.comment_num);
      else await setCommentReaction(reviewId, comment.comment_num, isPositive);
      load();
    } catch (err) {
      alert("Couldn't save your reaction (is the backend running?)");
    }
  }

  async function submitComment(e) {
    e.preventDefault();
    try {
      await addComment(reviewId, newComment);
      setNewComment("");
      load();
    } catch (err) {
      alert("Couldn't post your comment (is the backend running?)");
    }
  }

  if (!review) return <p>Loading...</p>;

  const scores = [
    ["Wi-Fi Quality", review.wifi_score],
    ["Outlet Availability", review.outlet_score],
    ["Comfort", review.comfort_score],
    ["Quietness", review.quietness_score],
    ["Spaciousness", review.spaciousness_score],
  ];
  const photos = review.photos;

  return (
    <div className="grid gap-8 md:grid-cols-2">
      {/* left: who, scores, text */}
      <section>
        <div className="flex items-center gap-3">
          <Link to={`/spots/${review.spot_id}`} className="text-3xl hover:underline">
            {review.spot_name} {review.room_number}
          </Link>
          {review.username === user?.username && (
            <Link to={`/reviews/${review.review_id}/edit`} title="Edit review" className="text-2xl">✏️</Link>
          )}
        </div>
        <div className="my-3 flex items-center gap-2">
          <Avatar username={review.username} />
          <span className="font-bold">{review.username}</span>
          <span className="text-sm text-gray-500">· {timeAgo(review.created_at)}</span>
        </div>
        {scores.map(([label, value]) => (
          <div key={label} className="flex items-center gap-4">
            <Stars value={value} size="text-3xl" />
            <span className="text-lg">{label}</span>
          </div>
        ))}
        <p className="mt-6 text-lg">{review.text_body}</p>
      </section>

      {/* right: reactions, photos, comments */}
      <section>
        <div className="flex justify-end gap-4 text-xl">
          <button disabled={!user} title={user ? "" : "Sign in to react"} onClick={() => react(true)}
            className={review.my_reaction === true ? "font-bold text-navy" : ""}>
            👍 {review.num_up}
          </button>
          <button disabled={!user} title={user ? "" : "Sign in to react"} onClick={() => react(false)}
            className={review.my_reaction === false ? "font-bold text-navy" : ""}>
            👎 {review.num_down}
          </button>
        </div>

        <h2 className="mb-2 text-xl">Reviewer Uploaded Images</h2>
        {photos.length === 0 ? (
          <PhotoTile className="h-56 w-full" />
        ) : (
          <>
            <PhotoTile filepath={photos[photoIndex].filepath} className="h-56 w-full" />
            <p className="mt-1 text-center">
              <button disabled={photoIndex === 0} onClick={() => setPhotoIndex(photoIndex - 1)}>&lt;</button>
              {" "}{photoIndex + 1} of {photos.length}{" "}
              <button disabled={photoIndex === photos.length - 1} onClick={() => setPhotoIndex(photoIndex + 1)}>&gt;</button>
            </p>
          </>
        )}

        <h2 className="mb-2 mt-6 text-2xl">Comments</h2>
        <div className="space-y-3">
          {review.comments.map((c) => (
            <div key={c.comment_num} className="rounded-2xl border border-gray-400 bg-gray-50 p-4">
              <div className="flex items-center gap-2">
                <Avatar username={c.username} size="h-8 w-8 text-sm" />
                <span className="text-sm font-bold">{c.username}</span>
              </div>
              <p className="mt-1">{c.text_body}</p>
              <div className="flex justify-end gap-3 text-sm text-gray-500">
                <button disabled={!user} title={user ? "" : "Sign in to react"} onClick={() => reactToComment(c, true)}
                  className={c.my_reaction === true ? "font-bold text-navy" : ""}>
                  👍 {c.num_up}
                </button>
                <button disabled={!user} title={user ? "" : "Sign in to react"} onClick={() => reactToComment(c, false)}
                  className={c.my_reaction === false ? "font-bold text-navy" : ""}>
                  👎 {c.num_down}
                </button>
              </div>
            </div>
          ))}
        </div>
        {user ? (
          <form onSubmit={submitComment} className="mt-3 flex gap-2">
            <input value={newComment} onChange={(e) => setNewComment(e.target.value)} required
              placeholder="Add a comment..." className="flex-1 rounded-lg border border-gray-300 bg-white px-3 py-2" />
            <button className="rounded-lg bg-navy px-4 font-bold text-white">Post</button>
          </form>
        ) : (
          <p className="mt-3 text-gray-500">Sign in to comment.</p>
        )}
      </section>
    </div>
  );
}
