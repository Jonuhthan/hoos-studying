// creating a review (/reviews/new) or editing one (/reviews/:id/edit) should use the same form
// the url determines which version of the form we are accessing:
//   /reviews/new?spot=ID          review a spot that already exists
//   /reviews/new?lat=..&lng=..    new outdoor spot from a pin dropped on the map
//   /reviews/new                  indoor spot: pick a building, then pick or type a room
import { useEffect, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import {
  createReview, deletePhoto, getBuildings, getReview, getRooms, getSpot, updateReview, uploadPhotos,
} from "../api.js";
import { useAuth } from "../auth.jsx";
import Combobox from "../components/Combobox.jsx";
import PhotoTile from "../components/PhotoTile.jsx";
import StarInput from "../components/StarInput.jsx";
import { SignInPrompt } from "../components/SignIn.jsx";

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
  const { user, loading } = useAuth();
  const [params] = useSearchParams();
  const existingSpotId = params.get("spot");
  const pinLat = params.get("lat");
  const pinLng = params.get("lng");
  const mode = isEditing ? "edit" : existingSpotId ? "existing" : pinLat && pinLng ? "outdoor" : "indoor";

  const [scores, setScores] = useState(EMPTY_SCORES);
  const [text, setText] = useState("");
  // create only: where the spot is
  const [buildings, setBuildings] = useState([]);
  const [rooms, setRooms] = useState([]);
  const [buildingText, setBuildingText] = useState("");
  const [buildingId, setBuildingId] = useState(""); // only set once a building is picked from the list
  const [roomNumber, setRoomNumber] = useState(""); // what is typed in the room box
  const [floor, setFloor] = useState(""); // only asked for when the room is new
  const [spotName, setSpotName] = useState("");
  // edit / existing spot: the title shown instead of the location inputs
  const [title, setTitle] = useState("");
  // edit only: the review's saved photos
  const [photos, setPhotos] = useState([]);
  // new files picked by the user (not uploaded anywhere yet)
  const [newFiles, setNewFiles] = useState([]);

  // editing: fill the form with the existing review. existing spot: show its name.
  // indoor: load buildings. outdoor needs nothing (the pin's coordinates are in the url)
  useEffect(() => {
    if (mode === "edit") {
      getReview(reviewId).then((r) => {
        setTitle(`${r.spot_name} ${r.room_number ?? ""}`);
        setScores({
          wifi_score: r.wifi_score, outlet_score: r.outlet_score, comfort_score: r.comfort_score,
          quietness_score: r.quietness_score, spaciousness_score: r.spaciousness_score,
        });
        setText(r.text_body ?? "");
        setPhotos(r.photos);
      });
    } else if (mode === "existing") {
      getSpot(existingSpotId).then((s) => setTitle(s.name));
    } else if (mode === "indoor") {
      getBuildings().then(setBuildings);
    }
  }, [mode, reviewId, existingSpotId]);

  // when a building is picked, load its rooms
  useEffect(() => {
    if (buildingId) getRooms(buildingId).then(setRooms);
    setRoomNumber("");
    setFloor("");
  }, [buildingId]);

  // a room is new when what was typed isn't one of the building's rooms
  const typedRoom = roomNumber.trim();
  const isNewRoom = Boolean(typedRoom) && !rooms.some((r) => r.room_number.toLowerCase() === typedRoom.toLowerCase());
  const locationReady = mode !== "indoor" || (buildingId !== "" && typedRoom !== "" && (!isNewRoom || floor.trim() !== ""));

  const allRated = Object.values(scores).every((s) => s > 0);

    async function handleSubmit(e) {
    e.preventDefault();
    let savedId;
    try {
      if (isEditing) {
        await updateReview(reviewId, { ...scores, text_body: text });
        savedId = reviewId;
      } else {
        // where the review is: exactly one of these, matching ReviewCreate on the backend
        const location = {
          existing: { spot_id: Number(existingSpotId) },
          outdoor: { spot_name: spotName, latitude: Number(pinLat), longitude: Number(pinLng) },
          indoor: {
            spot_name: spotName, building_id: Number(buildingId), room_number: typedRoom,
            ...(isNewRoom && { floor: floor.trim() }),
          },
        }[mode];
        ({ review_id: savedId } = await createReview({ ...scores, text_body: text, ...location }));
      }
    } catch (err) {
      alert("Couldn't save the review (is the backend running?)");
      return;
    }

    // the review is saved; now send any new photos to the bucket (the backend records them)
    if (newFiles.length > 0) {
      try {
        await uploadPhotos(savedId, newFiles);
      } catch (err) {
        alert(`The review was saved, but the photos couldn't be uploaded.\n${err.message}`);
      }
    }
    navigate(`/reviews/${savedId}`);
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

  if (!user) return loading ? <p>Loading...</p> : <SignInPrompt action="write a review" />;

  return (
    <form onSubmit={handleSubmit} className="grid gap-10 md:grid-cols-2">
      {/* left: location, scores, description */}
      <section className="space-y-4">
        {(mode === "edit" || mode === "existing") && <h1 className={inputClass}>{title}</h1>}

        {mode === "outdoor" && (
          <>
            <input required value={spotName} onChange={(e) => setSpotName(e.target.value)}
              placeholder="Enter location title…" className={`${inputClass} italic`} />
            <p className="text-gray-600">
              Outdoor spot · {Number(pinLat).toFixed(4)}, {Number(pinLng).toFixed(4)} ·{" "}
              <Link to="/" className="text-orange underline">Change location</Link>
            </p>
          </>
        )}

        {mode === "indoor" && (
          <>
            <input required value={spotName} onChange={(e) => setSpotName(e.target.value)}
              placeholder="Enter location title…" className={`${inputClass} italic`} />
            <div className="grid grid-cols-2 gap-3">
              <Combobox className={inputClass} placeholder="Building…" text={buildingText}
                items={buildings.map((b) => ({ key: b.building_id, label: b.name, search: b.name }))}
                onText={(t) => { setBuildingText(t); setBuildingId(""); }}
                onPick={(i) => { setBuildingText(i.label); setBuildingId(i.key); }} />
              <Combobox className={inputClass} placeholder="Room…" text={roomNumber} maxLength={10}
                disabled={buildingId === ""}
                items={rooms.map((r) => ({ key: r.room_number, label: `Floor ${r.floor} · ${r.room_number}`, search: r.room_number }))}
                onText={setRoomNumber}
                onPick={(i) => setRoomNumber(i.key)}
                newLabel={(t) => `Add new room "${t}"`} />
            </div>
            {isNewRoom && (
              <input required value={floor} onChange={(e) => setFloor(e.target.value)} maxLength={10}
                placeholder={`Which floor is room ${typedRoom} on?`} className={inputClass} />
            )}
            {buildingText && buildingId === "" && (
              <p className="text-sm text-gray-600">Pick a building from the list.</p>
            )}
            <p className="text-sm text-gray-600">
              Studying outside? <Link to="/" className="text-orange underline">Drop a pin on the map</Link> instead.
            </p>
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
            <PhotoTile filepath={p.filepath} className="h-16 w-24" />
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
          <input type="file" accept="image/jpeg,image/png,image/webp,image/gif" multiple hidden onChange={(e) => addFiles(e.target.files)} />
        </label>
        {newFiles.length > 0 && (
          <p className="text-sm text-gray-600">
            Selected: {newFiles.map((f) => f.name).join(", ")} (uploaded when you save)
          </p>
        )}

        <button disabled={!allRated || !locationReady}
          className="w-full rounded-lg bg-orange py-3 text-lg font-bold text-white disabled:opacity-50">
          {isEditing ? "Save Changes" : "Create Review"}
        </button>
        {!allRated && <p className="text-center text-sm text-gray-500">Rate all five categories to submit.</p>}
        {allRated && !locationReady && <p className="text-center text-sm text-gray-500">Pick a building and a room to submit.</p>}
      </section>
    </form>
  );
}
