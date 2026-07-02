import React from "react";
import {
  BrowserRouter as Router,
  Route,
  Routes,
  Navigate,
} from "react-router-dom";

import FaceRecognition from "./components/face cam/FaceRecognition";
import AdminDashboard from "./components/admin/AdminDashboard";
import NotFound from "./components/404/NotFound";
import AdminLogin from "./components/admin login/AdminLogin";
const App = () => {
  return (
    <Router>
      <Routes>
        <Route path="/" element={<Navigate to="/admin-login" replace />} />
        <Route path="/face-recognition" element={<FaceRecognition />} />
        <Route path="/admin-dashboard" element={<AdminDashboard />} />
        <Route path="/admin-login" element={<AdminLogin />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </Router>
  );
};

export default App;
