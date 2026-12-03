// create a review (/reviews/new) or edit one (/reviews/:id/edit) with the same form
import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  createReview, deletePhoto, getBuildings, getReview, getRooms, updateReview,
} from "../api.js";
import StarInput from "../components/StarInput.jsx";

const SCORE_FIELDS = [
  ["wifi_score", "Wi-Fi Quality"],
  ["outlet_score", "Outlet Availability"],
  ["comfort_score", "Comfort"],
  ["quietness_score", "Quietness"],
  ["spaciousness_score", "Spaciousness"],
];

const EMPTY_SCORES = { wifi_score: 0, outlet_score: 0, comfort_score: 0, quietness_score: 0, spaciousness_score: 0 };

export default function ReviewFormPage() {
  const { reviewId } = useParams(); // only set when editing
  const isEditing = Boolean(reviewId);
  const navigate = useNavigate();

  const [scores, setScores] = useState(EMPTY_SCORES);
  const [text, setText] = useState("");
  // create only: where the spot is
  const [buildings, setBuildings] = useState([]);
  const [rooms, setRooms] = useState([]);
  const [buildingId, setBuildingId] = useState("");
  const [roomNumber, setRoomNumber] = useState("");
  const [spotName, setSpotName] = useState("");
  // edit only: the review's title and saved photos
  const [title, setTitle] = useState("");
  const [photos, setPhotos] = useState([]);
  // new files picked by the user (not uploaded anywhere yet)
  const [newFiles, setNewFiles] = useState([]);

  // editing: fill the form with the existing review. creating: load buildings
  useEffect(() => {
    if (isEditing) {
      getReview(reviewId).then((r) => {
        setTitle(`${r.spot_name} ${r.room_number ?? ""}`);
        setScores({
          wifi_score: r.wifi_score, outlet_score: r.outlet_score, comfort_score: r.comfort_score,
          quietness_score: r.quietness_score, spaciousness_score: r.spaciousness_score,
        });
        setText(r.text_body ?? "");
        setPhotos(r.photos);
      });
    } else {
      getBuildings().then(setBuildings);
    }
  }, [reviewId]);

  // when a building is picked, load its rooms
  useEffect(() => {
    if (buildingId) getRooms(buildingId).then(setRooms);
    setRoomNumber("");
  }, [buildingId]);

  const allRated = Object.values(scores).every((s) => s > 0);

  async function handleSubmit(e) {
    e.preventDefault();
    try {
      if (isEditing) {
        await updateReview(reviewId, { ...scores, text_body: text });
        navigate(`/reviews/${reviewId}`);
      } else {
        const { review_id } = await createReview({
          ...scores, text_body: text,
          building_id: Number(buildingId), room_number: roomNumber, spot_name: spotName,
        });
        // todo: upload newFiles to cloud storage, then save their paths in the photo table
        navigate(`/reviews/${review_id}`);
      }
    } catch (err) {
      alert("Couldn't save the review (is the backend running?)");
    }
  }

  async function handleDeletePhoto(photoId) {
    try {
      await deletePhoto(photoId);
      setPhotos(photos.filter((p) => p.photo_id !== photoId));
    } catch (err) {
      alert("Couldn't delete the photo (is the backend running?)");
    }
  }

  // files can come from the file picker or from drag and drop
  const addFiles = (fileList) => setNewFiles([...newFiles, ...Array.from(fileList)].slice(0, 10));

  const inputClass = "w-full border border-gray-500 bg-white px-3 py-2 text-lg";

  return (
    <form onSubmit={handleSubmit} className="grid gap-10 md:grid-cols-2">
      {/* left: location, scores, description */}
      <section className="space-y-4">
        {isEditing ? (
          <h1 className={inputClass}>{title}</h1>
        ) : (
          <>
            <input required value={spotName} onChange={(e) => setSpotName(e.target.value)}
              placeholder="Enter location title…" className={`${inputClass} italic`} />
            <div className="grid grid-cols-2 gap-3">
              <select required value={buildingId} onChange={(e) => setBuildingId(e.target.value)} className={inputClass}>
                <option value="">Building…</option>
                {buildings.map((b) => <option key={b.building_id} value={b.building_id}>{b.name}</option>)}
              </select>
              <select required value={roomNumber} onChange={(e) => setRoomNumber(e.target.value)} className={inputClass}>
                <option value="">Room…</option>
                {rooms.map((r) => (
                  <option key={r.room_number} value={r.room_number}>Floor {r.floor} · {r.room_number}</option>
                ))}
              </select>
            </div>
          </>
        )}

        {SCORE_FIELDS.map(([key, label]) => (
          <StarInput key={key} label={label} value={scores[key]}
            onChange={(n) => setScores({ ...scores, [key]: n })} />
        ))}

        <textarea value={text} onChange={(e) => setText(e.target.value)} maxLength={2000} rows={6}
          placeholder="Study spot description" className={`${inputClass} italic`} />
      </section>

      {/* right: photos */}
      <section className="space-y-4">
        <h2 className="text-center text-2xl">{isEditing ? "Photos" : "Study Spot Photos"}</h2>

        {/* saved photos (edit only), each with an x to delete it */}
        {photos.map((p) => (
          <div key={p.photo_id} className="flex items-center justify-between border border-gray-500 bg-white px-4 py-3">
            <span className="text-lg">{p.filepath.split("/").pop()}</span>
            <button type="button" onClick={() => handleDeletePhoto(p.photo_id)} className="text-2xl">✕</button>
          </div>
        ))}

        <label
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => { e.preventDefault(); addFiles(e.dataTransfer.files); }}
          className="flex h-56 cursor-pointer flex-col items-center justify-center border-2 border-dashed border-gray-500 text-center"
        >
          <span className="text-4xl">⬆</span>
          <span>Drag and drop files here, or click to select files</span>
          <span className="text-sm text-gray-500">(Up to 10 photos, 8 MB each)</span>
          <input type="file" accept="image/*" multiple hidden onChange={(e) => addFiles(e.target.files)} />
        </label>
        {newFiles.length > 0 && (
          <p className="text-sm text-gray-600">
            Selected: {newFiles.map((f) => f.name).join(", ")} (uploads aren't hooked up yet)
          </p>
        )}

        <button disabled={!allRated}
          className="w-full rounded-lg bg-orange py-3 text-lg font-bold text-white disabled:opacity-50">
          {isEditing ? "Save Changes" : "Create Review"}
        </button>
        {!allRated && <p className="text-center text-sm text-gray-500">Rate all five categories to submit.</p>}
      </section>
    </form>
  );
}
