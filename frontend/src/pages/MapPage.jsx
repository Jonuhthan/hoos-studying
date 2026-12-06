// home page: top rated spots | campus map with pins | latest reviews
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { MapContainer, TileLayer, CircleMarker, Popup, useMapEvents } from "react-leaflet";
import { getSpots, getLatestReviews } from "../api.js";
import { openStatus, showScore, timeAgo } from "../utils.js";
import Stars from "../components/Stars.jsx";
import Avatar from "../components/Avatar.jsx";

const UVA_CENTER = [38.0345, -78.508];

// clicking an empty part of the map drops a pin there to start a new outdoor spot
function PinDropper() {
  const [pin, setPin] = useState(null);
  useMapEvents({ click: (e) => setPin(e.latlng) });
  if (!pin) return null;

  // 6 decimals matches the DECIMAL(9,6) columns
  const lat = pin.lat.toFixed(6);
  const lng = pin.lng.toFixed(6);
  return (
    <CircleMarker key={`${lat},${lng}`} center={pin} radius={10} bubblingMouseEvents={false}
      pathOptions={{ color: "#e8923a", fillColor: "#0f5296", fillOpacity: 0.9 }}
      eventHandlers={{ add: (e) => e.target.openPopup() }}>
      <Popup>
        <Link to={`/reviews/new?lat=${lat}&lng=${lng}`}>Add an outdoor study spot here</Link>
      </Popup>
    </CircleMarker>
  );
}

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
      <section>
        <p className="mb-2 text-sm text-gray-600">Click the map to add an outdoor spot.</p>
        <div className="h-[600px] overflow-hidden rounded-xl">
          <MapContainer center={UVA_CENTER} zoom={16} className="h-full w-full">
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />
            {/* bubblingMouseEvents off so clicking a pin doesn't also drop a new one */}
            {spots.map((spot) => (
              <CircleMarker key={spot.spot_id} center={[spot.latitude, spot.longitude]} radius={10}
                bubblingMouseEvents={false}
                pathOptions={{ color: "#0f5296", fillColor: "#e8923a", fillOpacity: 0.9 }}>
                <Popup>
                  <p className="font-bold">{spot.name}</p>
                  <p>★ {showScore(spot.avg_rating)} · {spot.num_reviews} review{spot.num_reviews === 1 ? "" : "s"}</p>
                  <Link to={`/spots/${spot.spot_id}`}>View spot</Link>
                  {" · "}
                  <Link to={`/reviews/new?spot=${spot.spot_id}`}>Write a review</Link>
                </Popup>
              </CircleMarker>
            ))}
            <PinDropper />
          </MapContainer>
        </div>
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
