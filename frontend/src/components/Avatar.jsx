// orange circle with the first two letters of a username
import { initials } from "../utils.js";

export default function Avatar({ username, size = "h-10 w-10 text-base" }) {
  return (
    <span className={`flex shrink-0 items-center justify-center rounded-full bg-orange text-white ${size}`}>
      {initials(username)}
    </span>
  );
}
