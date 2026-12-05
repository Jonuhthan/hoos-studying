// home page: top rated spots | campus map with pins | latest reviews
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { MapContainer, TileLayer, CircleMarker, Popup } from "react-leaflet";
import { getSpots, getLatestReviews } from "../api.js";
import { openStatus, showScore, timeAgo } from "../utils.js";
import Stars from "../components/Stars.jsx";
import Avatar from "../components/Avatar.jsx";

const UVA_CENTER = [38.0345, -78.508];

export default function MapPage() {
  const [spots, setSpots] = useState([]);
  const [latest, setLatest] = useState([]);

  // load once when the page opens
  useEffect(() => {
    getSpots({ sort: "rating" }).then(setSpots);
    getLatestReviews().then(setLatest);
  }, []);

  // spots come back sorted by rating, so the first 3 reviewed ones are the top rated
  const topSpots = spots.filter((s) => s.num_reviews > 0).slice(0, 3);

  return (
    <div className="grid gap-6 lg:grid-cols-[280px_1fr_300px]">
      {/* left: top rated */}
      <section>
        <h2 className="mb-3 text-2xl">Top Rated Spots</h2>
        <div className="space-y-4">
          {topSpots.map((spot, i) => {
            const status = openStatus(spot.open_time, spot.close_time);
            return (
              <Link key={spot.spot_id} to={`/spots/${spot.spot_id}`}
                className="block rounded-2xl border border-gray-400 bg-white p-4 hover:shadow">
                <div className="flex items-center gap-3 text-lg">
                  <span className="bg-navy px-2 text-orange">{i + 1}</span>
                  {spot.name}
                </div>
                {status && (
                  <p className={`mt-1 text-sm font-semibold ${status.isOpen ? "text-green-600" : "text-red-600"}`}>
                    {status.text}
                  </p>
                )}
                <div className="flex items-center gap-2">
                  <Stars value={spot.avg_rating} />
                  <span className="font-bold">{showScore(spot.avg_rating)}</span>
                </div>
                <p className="text-sm text-gray-600">{spot.num_reviews} review{spot.num_reviews === 1 ? "" : "s"}</p>
              </Link>
            );
          })}
        </div>
      </section>

      {/* middle: map. circle markers avoid leaflet's default icon images breaking in vite */}
      <section className="h-[600px] overflow-hidden rounded-xl">
        <MapContainer center={UVA_CENTER} zoom={16} className="h-full w-full">
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          {spots.map((spot) => (
            <CircleMarker key={spot.spot_id} center={[spot.latitude, spot.longitude]} radius={10}
              pathOptions={{ color: "#0f5296", fillColor: "#e8923a", fillOpacity: 0.9 }}>
              <Popup>
                <p className="font-bold">{spot.name}</p>
                <p>★ {showScore(spot.avg_rating)} · {spot.num_reviews} review{spot.num_reviews === 1 ? "" : "s"}</p>
                <Link to={`/spots/${spot.spot_id}`}>View spot</Link>
              </Popup>
            </CircleMarker>
          ))}
        </MapContainer>
      </section>

      {/* right: latest reviews */}
      <section>
        <h2 className="mb-3 text-2xl">Latest Reviews</h2>
        <div className="space-y-4">
          {latest.map((r) => (
            <Link key={r.review_id} to={`/reviews/${r.review_id}`}
              className="block rounded-2xl border border-gray-400 bg-white p-4 hover:shadow">
              <div className="flex items-center gap-3">
                <Avatar username={r.username} />
                <div>
                  <p>@{r.username}</p>
                  <p className="text-sm text-orange underline">{r.spot_name}</p>
                </div>
              </div>
              <p className="mt-2 line-clamp-2 text-sm">{r.text_body}</p>
              <div className="mt-1 flex items-center justify-between">
                <Stars value={r.overall_rating} size="text-base" />
                <span className="text-sm text-gray-600">{timeAgo(r.created_at)}</span>
              </div>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
