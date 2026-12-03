// one line of amenity scores, like "outlets 4/5  wi-fi 5/5 ..."
import { showScore } from "../utils.js";

export default function ScoreLine({ outlets, wifi, comfort, space, quiet }) {
  const scores = [["Outlets", outlets], ["Wi-Fi", wifi], ["Comfort", comfort], ["Space", space], ["Quiet", quiet]];
  return (
    <div className="flex flex-wrap gap-x-4 text-sm text-gray-700">
      {scores.map(([label, value]) => (
        <span key={label}>{label} {showScore(value)}/5</span>
      ))}
    </div>
  );
}
