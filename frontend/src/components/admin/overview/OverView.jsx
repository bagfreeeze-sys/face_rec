// src/components/overview/OverView.jsx
import React, { useState, useEffect } from "react";
import { FaUserGraduate, FaUserTie, FaUserFriends } from "react-icons/fa";
import axios from "axios";
import "../overview/overview.css";

const OverView = () => {
  const [counts, setCounts] = useState({
    students: 0,
    staff: 0,
    visitors: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchCounts = async () => {
    try {
      const token = localStorage.getItem("adminToken");
      const headers = token ? { Authorization: `Bearer ${token}` } : {};

      const [usersRes, visitorsRes] = await Promise.all([
        axios.get("http://localhost:8081/api/users", { headers }),
        axios.get("http://localhost:8081/api/visitors", { headers }),
      ]);

      const students = usersRes.data.filter((u) => u.role === "student").length;
      const staff = usersRes.data.filter((u) => u.role === "staff").length;
      const visitors = visitorsRes.data.length;

      setCounts({ students, staff, visitors });
      setError("");
    } catch (err) {
      setError("Failed to load data");
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCounts();
    const interval = setInterval(fetchCounts, 10000); // Refresh every 10s
    return () => clearInterval(interval);
  }, []);

  const cards = [
    {
      title: "Students",
      count: counts.students,
      icon: FaUserGraduate,
      color: "primary",
    },
    { title: "Staff", count: counts.staff, icon: FaUserTie, color: "success" },
    // {
    //   title: "Visitors",
    //   count: counts.visitors,
    //   icon: FaUserFriends,
    //   color: "info",
    // },
  ];

  if (loading) {
    return (
      <div className="overview-container">
        <h2 className="mb-4">Overview</h2>
        <div className="text-center">
          <div className="spinner-border text-primary" role="status">
            <span className="visually-hidden">Loading...</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="overview-container">
      <h2 className="mb-4">Overview</h2>

      {error && <div className="alert alert-danger small mb-3">{error}</div>}

      <div className="row">
        {cards.map((card, index) => (
          <div key={index} className="col-md-4 mb-4">
            <div
              className={`c1 card bg-${card.color} text-white h-100 shadow-lg border-0`}
            >
              <div className="c2 card-body d-flex flex-column align-items-center justify-content-center p-4">
                <card.icon size={56} className="mb-3 opacity-90" />
                <h1 className="c3 display-4 fw-bold mb-0">{card.count}</h1>
                <p className="c4 h5 fw-medium mb-0 mt-2">{card.title}</p>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default OverView;
