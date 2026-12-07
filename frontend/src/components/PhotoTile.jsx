// image slot: shows the photo from the cloud storage bucket, or a gray
// placeholder when there's no photo (or the image fails to load)
import { useState } from "react";
import { photoUrl } from "../api.js";

export default function PhotoTile({ filepath, className = "h-28 w-40" }) {
  const url = photoUrl(filepath);
  // remembers which url failed, so the next photo in a carousel still gets a try
  const [failedUrl, setFailedUrl] = useState(null);

  if (url && url !== failedUrl) {
    return (
      <img src={url} alt="Study spot photo" loading="lazy" onError={() => setFailedUrl(url)}
        className={`shrink-0 rounded-xl bg-gray-200 object-cover ${className}`} />
    );
  }
  return (
    <div className={`flex shrink-0 items-center justify-center rounded-xl bg-gray-200 p-2 text-center text-sm text-gray-500 ${className}`}>
      {filepath ? "Photo unavailable" : "No photo"}
    </div>
  );
}