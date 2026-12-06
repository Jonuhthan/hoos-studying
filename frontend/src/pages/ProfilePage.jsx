// view and edit the logged-in user's account info
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { deleteAccount, updateProfile } from "../api.js";
import { useAuth } from "../auth.jsx";
import { SignInPrompt } from "../components/SignIn.jsx";

// must match the chk_student_status constraint on the user table
const STATUSES = ["Undergraduate", "Graduate", "Alumni", "Faculty"];

export default function ProfilePage() {
  const { user, loading, reloadUser, signOut } = useAuth();
  const navigate = useNavigate();
  const [profile, setProfile] = useState(null);
  const [message, setMessage] = useState("");

  // the signed-in user is already loaded from /me, so start the form from it
  useEffect(() => { setProfile(user); }, [user]);

  // updates one field of the profile object
  const set = (field) => (e) => setProfile({ ...profile, [field]: e.target.value });

  async function handleSave(e) {
    e.preventDefault();
    try {
      await updateProfile({
        first_name: profile.first_name,
        last_name: profile.last_name,
        student_status: profile.student_status,
        graduation_year: profile.graduation_year ? Number(profile.graduation_year) : null,
      });
      setMessage("Saved!");
      reloadUser();
    } catch (err) {
      setMessage("Couldn't save (is the backend running?)");
    }
  }

  async function handleDelete() {
    if (!confirm("Delete your account? Your reviews, comments, and reactions will be deleted too.")) return;
    try {
      await deleteAccount();
      // sign out right away so the still-valid google token can't recreate the account
      signOut();
      navigate("/");
    } catch (err) {
      setMessage("Couldn't delete your account (is the backend running?)");
    }
  }

  if (!user) return loading ? <p>Loading...</p> : <SignInPrompt action="see your profile" />;
  if (!profile) return <p>Loading...</p>;

  const inputClass = "w-full border border-gray-600 bg-gray-50 px-3 py-2";

  return (
    <form onSubmit={handleSave}>
      <h1 className="mb-8 text-3xl">My Profile</h1>
      <h2 className="mb-4 text-xl">Basic Information</h2>
      <div className="grid gap-6 md:grid-cols-4">
        <label className="text-sm text-gray-600">First Name
          <input required value={profile.first_name} onChange={set("first_name")} className={inputClass} />
        </label>
        <label className="text-sm text-gray-600">Last Name
          <input required value={profile.last_name} onChange={set("last_name")} className={inputClass} />
        </label>
        <label className="text-sm text-gray-600">Status
          <select value={profile.student_status} onChange={set("student_status")} className={inputClass}>
            {STATUSES.map((s) => <option key={s}>{s}</option>)}
          </select>
        </label>
        <label className="text-sm text-gray-600">Graduation Year
          <input type="number" min={1950} max={2035} value={profile.graduation_year ?? ""}
            onChange={set("graduation_year")} className={inputClass} />
        </label>
        {/* username is the primary key other tables point to, so it's read-only for now */}
        <label className="text-sm text-gray-600">Display Username
          <input disabled value={profile.username} className={`${inputClass} text-gray-500`} />
        </label>
        <label className="text-sm text-gray-600">Email
          <input disabled value={profile.email} className={`${inputClass} text-gray-500`} />
        </label>
      </div>
      <div className="mt-16 flex items-center justify-end gap-4">
        <button type="button" onClick={handleDelete}
          className="mr-auto rounded border border-red-700 bg-red-700 px-12 py-1 text-lg text-white">
          Delete account
        </button>
        <span className="text-gray-600">{message}</span>
        <button className="rounded border border-gray-600 bg-gray-100 px-12 py-1 text-lg">Save</button>
      </div>
    </form>
  );
}
