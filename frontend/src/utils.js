// small formatting helpers shared across pages

// "2026-12-03T12:00:00" -> "2 min ago"
export function timeAgo(dateString) {
  const minutes = Math.floor((Date.now() - new Date(dateString)) / 60000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} hr ago`;
  return new Date(dateString).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

// "ahoosman" -> "AH"
export function initials(username) {
  return username.slice(0, 2).toUpperCase();
}

// "14:00" -> "2 pm", "07:30" -> "7:30 am"
export function formatTime(hhmm) {
  const [h, m] = hhmm.split(":").map(Number);
  const suffix = h < 12 ? "am" : "pm";
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return m === 0 ? `${hour12} ${suffix}` : `${hour12}:${String(m).padStart(2, "0")} ${suffix}`;
}

// today's hours -> { isOpen, text } like "open - closes 2 am". null if no hours today
export function openStatus(openTime, closeTime) {
  if (!openTime || !closeTime) return null;
  const now = new Date().toTimeString().slice(0, 5); // "HH:MM"
  // close before open means the building closes after midnight
  const isOpen = openTime < closeTime
    ? now >= openTime && now < closeTime
    : now >= openTime || now < closeTime;
  return isOpen
    ? { isOpen, text: `Open - closes ${formatTime(closeTime)}` }
    : { isOpen, text: `Closed - opens ${formatTime(openTime)}` };
}

// shows a number like 4.7, or a dash when there are no reviews yet
export function showScore(value) {
  return value === null || value === undefined ? "–" : Number(value).toFixed(1);
}
