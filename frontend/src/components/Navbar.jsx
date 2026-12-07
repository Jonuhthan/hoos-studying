// blue bar at the top of every page; the current page's link is orange
import { Link, NavLink } from "react-router-dom";
import { useAuth } from "../auth.jsx";
import Avatar from "./Avatar.jsx";
import GoogleSignInButton from "./SignIn.jsx";

const links = [
  { to: "/", label: "Map" },
  { to: "/list", label: "List View" },
  { to: "/my-reviews", label: "My Reviews" },
  { to: "/reviews/new", label: "Create a Review" },
];

export default function Navbar() {
  const { user, loading, signOut } = useAuth();

  return (
    <nav className="flex items-center gap-6 bg-navy px-6 py-3 text-white">
      <Link to="/" className="mr-6 text-2xl font-black tracking-tight">Hoos Studying</Link>
      {links.map((link) => (
        <NavLink
          key={link.to}
          to={link.to}
          end // "/" only matches exactly, not every page
          className={({ isActive }) =>
            `rounded-md px-4 py-2 font-bold ${isActive ? "bg-orange" : "hover:bg-white/10"}`
          }
        >
          {link.label}
        </NavLink>
      ))}
      <div className="ml-auto flex items-center gap-4">
        {user ? (
          <>
            <Link to="/profile" className="flex items-center gap-2 font-semibold">
              <Avatar username={user.username} />
              {user.username}
            </Link>
            <button onClick={signOut} className="text-sm hover:underline">Sign out</button>
          </>
        ) : (
          !loading && <GoogleSignInButton />
        )}
      </div>
    </nav>
  );
}
