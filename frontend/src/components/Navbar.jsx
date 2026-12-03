// blue bar at the top of every page; the current page's link is orange
import { Link, NavLink } from "react-router-dom";
import { CURRENT_USER } from "../api.js";
import Avatar from "./Avatar.jsx";

const links = [
  { to: "/", label: "Map" },
  { to: "/list", label: "List View" },
  { to: "/my-reviews", label: "My Reviews" },
  { to: "/reviews/new", label: "Create a Review" },
];

export default function Navbar() {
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
      <Link to="/profile" className="ml-auto flex items-center gap-2 font-semibold">
        <Avatar username={CURRENT_USER} />
        {CURRENT_USER}
      </Link>
    </nav>
  );
}
