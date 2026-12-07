// list view: search by name, filter by minimum amenity scores, sort
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getSpots } from "../api.js";
import { showScore } from "../utils.js";
import ScoreLine from "../components/ScoreLine.jsx";
import PhotoTile from "../components/PhotoTile.jsx";

// filter dropdowns -> query param names the backend expects
const FILTERS = [
  ["Outlet availability", "min_outlets"],
  ["Wi-Fi quality", "min_wifi"],
  ["Comfort", "min_comfort"],
  ["Spaciousness", "min_space"],
  ["Quietness", "min_quiet"],
];

export default function ListPage() {
  const [spots, setSpots] = useState([]);
  const [searchText, setSearchText] = useState(""); // what's typed in the box
  const [search, setSearch] = useState("");         // what was last submitted
  const [mins, setMins] = useState({});             // e.g. { min_wifi: 3 }
  const [sort, setSort] = useState("rating");

  // re-fetch whenever the search, filters, or sort change
  useEffect(() => {
    getSpots({ search, sort, ...mins }).then(setSpots);
  }, [search, sort, mins]);

  return (
    <div>
      <h1 className="mb-4 text-3xl">Find your next study spot</h1>

      <form onSubmit={(e) => { e.preventDefault(); setSearch(searchText); }} className="mb-6 flex gap-4">
        <input value={searchText} onChange={(e) => setSearchText(e.target.value)}
          placeholder="Search by study spot or building name"
          className="flex-1 rounded-lg border border-gray-300 bg-white px-4 py-3" />
        <button className="rounded-lg bg-navy px-10 font-bold text-white">Search</button>
      </form>

      <div className="grid gap-6 md:grid-cols-[260px_1fr]">
        {/* filters */}
        <aside className="h-fit rounded-3xl border border-gray-300 bg-gray-50 p-6">
          <h2 className="text-xl font-bold text-navy">Filter by amenity</h2>
          <p className="mb-4 text-sm text-gray-500">Minimum rating · 1–5</p>
          {FILTERS.map(([label, key]) => (
            <label key={key} className="mb-3 flex items-center justify-between">
              {label}
              <select value={mins[key] ?? 0}
                onChange={(e) => setMins({ ...mins, [key]: Number(e.target.value) })}
                className="rounded-lg border border-gray-300 bg-white px-2 py-1 text-navy">
                <option value={0}>Any</option>
                {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n}+</option>)}
              </select>
            </label>
          ))}
          <p className="text-xs text-gray-500">5 = best / most available<br />Quietness: 1 loud → 5 quiet</p>
        </aside>

        {/* results */}
        <section>
          <div className="mb-3 flex items-center justify-between">
            <p className="text-lg font-bold">{spots.length} matching study spots</p>
            <select value={sort} onChange={(e) => setSort(e.target.value)}
              className="rounded-lg border border-gray-300 bg-white px-4 py-2 font-bold">
              <option value="rating">Sort: Top rated</option>
              <option value="reviews">Sort: Most reviewed</option>
              <option value="name">Sort: Name</option>
            </select>
          </div>
          <div className="space-y-4">
            {spots.map((spot) => (
              <div key={spot.spot_id} className="flex gap-6 rounded-3xl border border-gray-300 bg-white p-5">
                <PhotoTile filepath={spot.thumbnail} />
                <div className="flex-1">
                  <h3 className="text-2xl font-bold text-navy">{spot.name}</h3>
                  <p className="mb-2 text-gray-500">
                    {spot.spot_type === "Outdoor" ? "Outdoor" : `Floor ${spot.floor} · Room ${spot.room_number}`}
                  </p>
                  <ScoreLine outlets={spot.avg_outlets} wifi={spot.avg_wifi} comfort={spot.avg_comfort}
                    space={spot.avg_space} quiet={spot.avg_quiet} />
                </div>
                <div className="flex flex-col items-end justify-between">
                  <div className="text-right">
                    <p className="text-2xl font-bold text-orange">★ {showScore(spot.avg_rating)}</p>
                    <p className="text-sm text-gray-500">{spot.num_reviews} review{spot.num_reviews === 1 ? "" : "s"}</p>
                  </div>
                  <Link to={`/spots/${spot.spot_id}`}
                    className="rounded-lg bg-blue-50 px-8 py-2 font-bold text-navy">View spot</Link>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
