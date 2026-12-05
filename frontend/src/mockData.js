// fake data matching db/seed.sql, used when the backend isn't running.
// each function returns the same shape as the matching backend endpoint

// this is temporary to test that the app is visually normal before connecting entire app together

const minutesAgo = (m) => new Date(Date.now() - m * 60000).toISOString();

const spots = [
  { spot_id: 1, name: "Clemons Library", spot_type: "Indoor", building_id: 1, building_name: "Clemons Library",
    room_number: "200", floor: "2", latitude: 38.0363, longitude: -78.5058, open_time: "07:00", close_time: "02:00" },
  { spot_id: 2, name: "Newcomb Dining Hall", spot_type: "Indoor", building_id: 2, building_name: "Newcomb Hall",
    room_number: "Dining", floor: "1", latitude: 38.0356, longitude: -78.5069, open_time: "07:00", close_time: "23:00" },
  { spot_id: 3, name: "Chemistry Building", spot_type: "Indoor", building_id: 3, building_name: "Chemistry Building",
    room_number: "305", floor: "3", latitude: 38.0337, longitude: -78.5112, open_time: "07:00", close_time: "21:00" },
  { spot_id: 4, name: "Gilmer Hall", spot_type: "Indoor", building_id: 4, building_name: "Gilmer Hall",
    room_number: "190", floor: "1", latitude: 38.0343, longitude: -78.5135, open_time: "07:00", close_time: "22:00" },
  { spot_id: 5, name: "Brown Library", spot_type: "Indoor", building_id: 5, building_name: "Brown Library",
    room_number: "100", floor: "1", latitude: 38.0331, longitude: -78.5076, open_time: "08:00", close_time: "00:00" },
  { spot_id: 6, name: "The Lawn", spot_type: "Outdoor", building_id: null, building_name: null,
    room_number: null, floor: null, latitude: 38.0355, longitude: -78.5034, open_time: null, close_time: null },
];

const reviews = [
  { review_id: 1, username: "ahoosman", spot_id: 3, wifi_score: 4, outlet_score: 3, comfort_score: 5,
    quietness_score: 3, spaciousness_score: 4, created_at: minutesAgo(3 * 24 * 60), num_up: 0, num_down: 2,
    text_body: "This is a classroom that is free for student use after 5 on the weekdays, and it requires key card access on the weekends and after 8 pm. There are a lot of tables, so you can work with big groups, but there aren't a lot of outlets :/",
    photos: [
      { photo_id: 1, filepath: "reviews/1/IMG_7847.png" },
      { photo_id: 2, filepath: "reviews/1/IMG_7848.png" },
      { photo_id: 3, filepath: "reviews/1/IMG_7849.png" },
    ],
    comments: [
      { comment_num: 1, username: "jonhaolam", created_at: minutesAgo(60), num_up: 1, num_down: 1,
        text_body: "I disagree with this review, the lighting in the room is so bad, it feels like I'm in a hospital. Also half the outlets don't even work." },
    ] },
  { review_id: 2, username: "ahoosman", spot_id: 1, wifi_score: 5, outlet_score: 4, comfort_score: 4,
    quietness_score: 5, spaciousness_score: 3, created_at: minutesAgo(5 * 24 * 60), num_up: 0, num_down: 0,
    text_body: "A quiet place to focus between classes. Reliable Wi-Fi and outlets near most desks." },
  { review_id: 3, username: "jonhaolam", spot_id: 4, wifi_score: 4, outlet_score: 5, comfort_score: 3,
    quietness_score: 3, spaciousness_score: 4, created_at: minutesAgo(2), num_up: 0, num_down: 0,
    text_body: "Lighting is a bit abrasive, but there are plenty of outlets!" },
  { review_id: 4, username: "cav_man", spot_id: 2, wifi_score: 3, outlet_score: 2, comfort_score: 2,
    quietness_score: 1, spaciousness_score: 2, created_at: minutesAgo(50), num_up: 1, num_down: 0,
    text_body: "Everyone is talking and eating food all the time, not a good place to focus." },
  { review_id: 5, username: "jonhaolam", spot_id: 5, wifi_score: 5, outlet_score: 5, comfort_score: 5,
    quietness_score: 5, spaciousness_score: 5, created_at: minutesAgo(120), num_up: 2, num_down: 0,
    text_body: "Quiet atmosphere, and you can get ice cream nearby!" },
  { review_id: 6, username: "cav_man", spot_id: 1, wifi_score: 5, outlet_score: 4, comfort_score: 5,
    quietness_score: 5, spaciousness_score: 4, created_at: minutesAgo(24 * 60), num_up: 1, num_down: 0,
    text_body: "Fourth floor is silent and has great views." },
  { review_id: 7, username: "jonhaolam", spot_id: 6, wifi_score: 1, outlet_score: 0, comfort_score: 3,
    quietness_score: 3, spaciousness_score: 5, created_at: minutesAgo(6 * 60), num_up: 0, num_down: 0,
    text_body: "Beautiful on a nice day, but no outlets and spotty wifi." },
];

// ---- helpers that mimic the sql averages ----

const average = (nums) => (nums.length ? nums.reduce((a, b) => a + b, 0) / nums.length : null);
const overall = (r) =>
  (r.wifi_score + r.outlet_score + r.comfort_score + r.quietness_score + r.spaciousness_score) / 5;

// same columns as the avg_* fields from the backend
function averagesFor(spotId) {
  const rs = reviews.filter((r) => r.spot_id === spotId);
  return {
    avg_rating: average(rs.map(overall)),
    avg_wifi: average(rs.map((r) => r.wifi_score)),
    avg_outlets: average(rs.map((r) => r.outlet_score)),
    avg_comfort: average(rs.map((r) => r.comfort_score)),
    avg_space: average(rs.map((r) => r.spaciousness_score)),
    avg_quiet: average(rs.map((r) => r.quietness_score)),
    num_reviews: rs.length,
  };
}

const spotName = (spotId) => spots.find((s) => s.spot_id === spotId).name;

// fake endpoints we call until we have real endpoints that query the db

export function getSpots({ search = "", sort = "rating", ...mins } = {}) {
  const q = search.toLowerCase();
  const result = spots
    .map((s) => ({ ...s, ...averagesFor(s.spot_id) }))
    .filter((s) => s.name.toLowerCase().includes(q) || (s.building_name || "").toLowerCase().includes(q))
    .filter((s) =>
      (s.avg_outlets ?? 0) >= (mins.min_outlets ?? 0) &&
      (s.avg_wifi ?? 0) >= (mins.min_wifi ?? 0) &&
      (s.avg_comfort ?? 0) >= (mins.min_comfort ?? 0) &&
      (s.avg_space ?? 0) >= (mins.min_space ?? 0) &&
      (s.avg_quiet ?? 0) >= (mins.min_quiet ?? 0)
    );
  if (sort === "name") return result.sort((a, b) => a.name.localeCompare(b.name));
  if (sort === "reviews") return result.sort((a, b) => b.num_reviews - a.num_reviews);
  return result.sort((a, b) => (b.avg_rating ?? -1) - (a.avg_rating ?? -1));
}

export function getSpot(spotId) {
  const id = Number(spotId);
  const spot = spots.find((s) => s.spot_id === id);
  const hours = spot.open_time
    ? [1, 2, 3, 4, 5, 6, 7].map((d) => ({ day_of_week: d, open_time: spot.open_time, close_time: spot.close_time }))
    : [];
  return {
    ...spot,
    averages: averagesFor(id),
    hours,
    reviews: reviews.filter((r) => r.spot_id === id).map((r) => ({ ...r, overall_rating: overall(r) })),
  };
}

export function getLatestReviews() {
  return [...reviews]
    .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
    .slice(0, 3)
    .map((r) => ({ ...r, spot_name: spotName(r.spot_id), overall_rating: overall(r) }));
}

export function getReview(reviewId) {
  const r = reviews.find((r) => r.review_id === Number(reviewId));
  const spot = spots.find((s) => s.spot_id === r.spot_id);
  return {
    ...r,
    spot_name: spot.name, building_name: spot.building_name, room_number: spot.room_number, floor: spot.floor,
    photos: r.photos || [], comments: r.comments || [], my_reaction: null,
  };
}

export function getMyReviews() {
  return reviews
    .filter((r) => r.username === "ahoosman")
    .map((r) => {
      const spot = spots.find((s) => s.spot_id === r.spot_id);
      return {
        ...r, spot_name: spot.name, room_number: spot.room_number, floor: spot.floor,
        overall_rating: overall(r), thumbnail: r.photos?.[0]?.filepath || null,
      };
    });
}

export function getProfile() {
  return {
    username: "ahoosman", first_name: "Andrey", last_name: "Moore",
    email: "ahoosman@virginia.edu", graduation_year: 2027, student_status: "Undergraduate",
  };
}

export function getBuildings() {
  return spots
    .filter((s) => s.building_id)
    .map((s) => ({ building_id: s.building_id, name: s.building_name }));
}

export function getRooms(buildingId) {
  return spots
    .filter((s) => s.building_id === Number(buildingId))
    .map((s) => ({ room_number: s.room_number, floor: s.floor }));
}
