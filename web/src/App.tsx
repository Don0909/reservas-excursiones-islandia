import { Route, Routes } from "react-router";
import { Layout } from "./components/Layout";
import { ActivityDetailPage } from "./pages/ActivityDetailPage";
import { BookingsPage } from "./pages/BookingsPage";
import { HomePage } from "./pages/HomePage";
import { NotFoundPage } from "./pages/NotFoundPage";

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<HomePage />} />
        <Route path="activities/:slug" element={<ActivityDetailPage />} />
        <Route path="bookings" element={<BookingsPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
