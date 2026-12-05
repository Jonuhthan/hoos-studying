// every call to the fastapi backend goes through this file
import * as mock from "./mockData.js";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:8000";

// placeholder until google oauth: the backend also treats everyone as this user
export const CURRENT_USER = "ahoosman";

// sends a request and returns the json, or throws if the server says no
async function request(path, options = {}) {
  const res = await fetch(API_URL + path, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  if (!res.ok) throw new Error(`${res.status} ${await res.text()}`);
  return res.json();
}

// reads: try the backend, and if it's down (or has no db yet) use mock data instead
async function get(path, mockFallback) {
  try {
    return await request(path);
  } catch (err) {
    console.warn(`backend unavailable for ${path}, using mock data (${err.message})`);
    return mockFallback();
  }
}

// writes: these need the real backend, so errors are passed to the page
function send(method, path, body) {
  return request(path, { method, body: body && JSON.stringify(body) });
}

// ---- spots ----
export const getSpots = (filters = {}) =>
  get(`/spots?${new URLSearchParams(filters)}`, () => mock.getSpots(filters));
export const getSpot = (spotId) => get(`/spots/${spotId}`, () => mock.getSpot(spotId));
export const getBuildings = () => get("/buildings", mock.getBuildings);
export const getRooms = (buildingId) =>
  get(`/buildings/${buildingId}/rooms`, () => mock.getRooms(buildingId));

// ---- reviews ----
export const getLatestReviews = () => get("/reviews/latest", mock.getLatestReviews);
export const getReview = (reviewId) => get(`/reviews/${reviewId}`, () => mock.getReview(reviewId));
export const createReview = (review) => send("POST", "/reviews", review);
export const updateReview = (reviewId, review) => send("PUT", `/reviews/${reviewId}`, review);
export const deleteReview = (reviewId) => send("DELETE", `/reviews/${reviewId}`);
export const deletePhoto = (photoId) => send("DELETE", `/photos/${photoId}`);
export const setReaction = (reviewId, isPositive) =>
  send("PUT", `/reviews/${reviewId}/reaction`, { is_positive: isPositive });
export const removeReaction = (reviewId) => send("DELETE", `/reviews/${reviewId}/reaction`);
export const addComment = (reviewId, text) =>
  send("POST", `/reviews/${reviewId}/comments`, { text_body: text });

// ---- logged-in user ----
export const getProfile = () => get("/me", mock.getProfile);
export const updateProfile = (profile) => send("PUT", "/me", profile);
export const getMyReviews = () => get("/me/reviews", mock.getMyReviews);
