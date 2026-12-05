// navbar on every page, then whichever page matches the url
import { Routes, Route } from "react-router-dom";
import Navbar from "./components/Navbar.jsx";
import MapPage from "./pages/MapPage.jsx";
import ListPage from "./pages/ListPage.jsx";
import SpotPage from "./pages/SpotPage.jsx";
import ReviewPage from "./pages/ReviewPage.jsx";
import MyReviewsPage from "./pages/MyReviewsPage.jsx";
import ReviewFormPage from "./pages/ReviewFormPage.jsx";
import ProfilePage from "./pages/ProfilePage.jsx";

export default function App() {
  return (
    <div className="min-h-screen">
      <Navbar />
      <main className="mx-auto max-w-7xl p-6">
        <Routes>
          <Route path="/" element={<MapPage />} />
          <Route path="/list" element={<ListPage />} />
          <Route path="/spots/:spotId" element={<SpotPage />} />
          <Route path="/reviews/new" element={<ReviewFormPage />} />
          <Route path="/reviews/:reviewId" element={<ReviewPage />} />
          <Route path="/reviews/:reviewId/edit" element={<ReviewFormPage />} />
          <Route path="/my-reviews" element={<MyReviewsPage />} />
          <Route path="/profile" element={<ProfilePage />} />
        </Routes>
      </main>
    </div>
  );
}
