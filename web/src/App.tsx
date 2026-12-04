import { Route, Routes } from "react-router";
import { Layout } from "./components/Layout";
import { ActivityDetailPage } from "./pages/ActivityDetailPage";
import { BookingsPage } from "./pages/BookingsPage";
import { HomePage } from "./pages/HomePage";
import { NotFoundPage } from "./pages/NotFoundPage";
import { OperatorPage } from "./pages/OperatorPage";

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<HomePage />} />
        <Route path="activities/:slug" element={<ActivityDetailPage />} />
        <Route path="bookings" element={<BookingsPage />} />
        <Route path="operator" element={<OperatorPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
