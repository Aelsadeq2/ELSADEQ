import React from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { SessionProvider, useSession } from "./lib/session.jsx";
import Landing from "./pages/Landing.jsx";
import Login from "./pages/Login.jsx";
import Register from "./pages/Register.jsx";
import Booking from "./pages/Booking.jsx";
import Dashboard from "./pages/dashboard/Dashboard.jsx";
import InvoicePage from "./pages/InvoicePage.jsx";
import Admin from "./pages/Admin.jsx";

function RequireAuth({ roles, children }) {
  const { user, loading } = useSession();
  if (loading) {
    return (
      <div className="auth-page">
        <div style={{ color: "#5D6B64", fontWeight: 700 }}>…جارٍ التحميل</div>
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(user.role)) {
    return <Navigate to={user.role === "superadmin" ? "/admin" : "/dashboard"} replace />;
  }
  return children;
}

function HomeGate() {
  const { user, loading } = useSession();
  if (loading) return null;
  if (user && user.role === "superadmin") return <Navigate to="/admin" replace />;
  if (user && user.role !== "superadmin") return <Navigate to="/dashboard" replace />;
  return <Landing />;
}

export default function App() {
  return (
    <SessionProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<HomeGate />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/b/:slug" element={<Booking />} />
          <Route
            path="/dashboard"
            element={
              <RequireAuth roles={["salon_owner", "reception", "staff"]}>
                <Dashboard />
              </RequireAuth>
            }
          />
          <Route
            path="/dashboard/invoice/:id"
            element={
              <RequireAuth roles={["salon_owner", "reception"]}>
                <InvoicePage />
              </RequireAuth>
            }
          />
          <Route
            path="/admin"
            element={
              <RequireAuth roles={["superadmin"]}>
                <Admin />
              </RequireAuth>
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </SessionProvider>
  );
}
