// every call to the fastapi backend goes through this file
const API_URL = import.meta.env.VITE_API_URL || "http://localhost:8000";

// google sign-in token, kept in localStorage so a refresh doesn't sign you out
let token = localStorage.getItem("token");
let onSignedOut = () => {};

export function setToken(newToken) {
  token = newToken;
  if (newToken) localStorage.setItem("token", newToken);
  else localStorage.removeItem("token");
}

// lets the auth context know when the backend rejects an expired token
export const handleSignedOut = (callback) => { onSignedOut = callback; };
export const isSignedIn = () => Boolean(token);

// public address of the photo bucket, filepath appended
const PHOTO_BASE_URL = import.meta.env.VITE_PHOTO_BASE_URL || "";

// sends a request and returns the json, or throws if the server says no
async function request(path, options = {}) {
  // file uploads (FormData) must not get a json content type: the browser
  // sets the multipart one itself, including the boundary between files
  const isUpload = options.body instanceof FormData;
  const headers = {
    ...(!isUpload && { "Content-Type": "application/json" }),
    ...(token && { Authorization: `Bearer ${token}` }),
  };
  const res = await fetch(API_URL + path, { headers, ...options });
  if (res.status === 401 && token) {
    setToken(null);
    onSignedOut();
  }
  if (!res.ok) throw new Error(`${res.status} ${await res.text()}`);
  return res.json();
}

// reads
const get = (path) => request(path);

// writes
function send(method, path, body) {
  return request(path, { method, body: body && JSON.stringify(body) });
}

// ---- spots ----
export const getSpots = (filters = {}) => get(`/spots?${new URLSearchParams(filters)}`);
export const getSpot = (spotId) => get(`/spots/${spotId}`);
export const getBuildings = () => get("/buildings");
export const getRooms = (buildingId) => get(`/buildings/${buildingId}/rooms`);

// ---- reviews ----
export const getLatestReviews = () => get("/reviews/latest");
export const getReview = (reviewId) => get(`/reviews/${reviewId}`);
export const createReview = (review) => send("POST", "/reviews", review);
export const updateReview = (reviewId, review) => send("PUT", `/reviews/${reviewId}`, review);
export const deleteReview = (reviewId) => send("DELETE", `/reviews/${reviewId}`);
export const deletePhoto = (photoId) => send("DELETE", `/photos/${photoId}`);

export function uploadPhotos(reviewId, files) {
  const form = new FormData();
  files.forEach((file) => form.append("files", file));
  return request(`/reviews/${reviewId}/photos`, { method: "POST", body: form });
}
// full image url for a Photo.filepath, or null if there's no photo
export const photoUrl = (filepath) => (filepath && PHOTO_BASE_URL ? `${PHOTO_BASE_URL}/${filepath}` : null);

export const setReaction = (reviewId, isPositive) =>
  send("PUT", `/reviews/${reviewId}/reaction`, { is_positive: isPositive });
export const removeReaction = (reviewId) => send("DELETE", `/reviews/${reviewId}/reaction`);
export const addComment = (reviewId, text) =>
  send("POST", `/reviews/${reviewId}/comments`, { text_body: text });
export const setCommentReaction = (reviewId, commentNum, isPositive) =>
  send("PUT", `/reviews/${reviewId}/comments/${commentNum}/reaction`, { is_positive: isPositive });
export const removeCommentReaction = (reviewId, commentNum) =>
  send("DELETE", `/reviews/${reviewId}/comments/${commentNum}/reaction`);

// ---- logged-in user ----
export const getProfile = () => get("/me");
export const updateProfile = (profile) => send("PUT", "/me", profile);
export const deleteAccount = () => send("DELETE", "/me");
export const getMyReviews = () => get("/me/reviews");
