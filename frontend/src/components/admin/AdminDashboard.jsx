import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import "../admin/admin.css";
import OverView from "./overview/OverView";
import LoginRecord from "./login record/LoginRecord";
import Student from "./overview/student section/Student";
import Staff from "./overview/staff section/Staff";
import Visitor from "./overview/visitor component/Visitor";
import {
  IoIosArrowDown,
  IoIosArrowUp,
  IoMdHome,
  IoMdLogIn,
  IoMdPeople,
  IoMdLogOut,
  IoMdMenu,
  IoMdSchool,
  IoMdBriefcase,
  IoMdMoon,
  IoMdSunny,
} from "react-icons/io";

const AdminDashboard = () => {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [userActive, setUserActive] = useState(false);
  const [activeComponent, setActiveComponent] = useState("overview");
  const [theme, setTheme] = useState("dark");
  const navigate = useNavigate();

  const toggleSidebar = () => setSidebarOpen(!sidebarOpen);
  const toggleTheme = () => setTheme((prev) => (prev === "dark" ? "light" : "dark"));

  const handleLogout = (e) => {
    e.preventDefault();
    localStorage.removeItem("adminToken");
    navigate("/admin-login", { replace: true });
  };

  const renderComponent = () => {
    switch (activeComponent) {
      case "overview":
        return (
          <>
            <OverView /> <LoginRecord />
          </>
        );
      case "loginRecord":
        return <LoginRecord />;
      case "students":
        return <Student />;
      case "staff":
        return <Staff />;
      case "visitor":
        return <Visitor />;
      default:
        return <OverView />;
    }
  };

  return (
    <div className={`admin-dashboard d-flex ${theme === "dark" ? "theme-dark" : "theme-light"}`}>
      <nav className={`sidebar ${sidebarOpen ? "open" : ""}`}>
        <div className="sidebar-header">
          <h3>Admin Dashboard</h3>
          <button className="btn btn-link d-md-none text-light" onClick={toggleSidebar}>
            <IoMdMenu size={24} />
          </button>
        </div>
        <ul className="nav flex-column">
          <li className="nav-item">
            <a className="nav-link" href="#" onClick={() => setActiveComponent("overview")}>
              <IoMdHome /> Overview
            </a>
          </li>
          <li className="nav-item">
            <a className="nav-link" href="#" onClick={() => setActiveComponent("loginRecord")}>
              <IoMdLogIn /> Login Record
            </a>
          </li>
          <li className="nav-item">
            <a className="nav-link d-flex align-items-center justify-content-between" onClick={() => setUserActive(!userActive)}>
              <span>
                <IoMdPeople /> Users
              </span>
              <span>{userActive ? <IoIosArrowUp /> : <IoIosArrowDown />}</span>
            </a>

            {!userActive && (
              <ul className={`nav flex-column sub-menu ${userActive ? "show" : ""}`}>
                {/* <li className="nav-item">
                  <a className="nav-link" href="#" onClick={() => setActiveComponent("visitor")}>
                    <IoMdBriefcase /> Visitor
                  </a>
                </li> */}
                <li className="nav-item">
                  <a className="nav-link" href="#" onClick={() => setActiveComponent("staff")}>
                    <IoMdBriefcase /> Staff
                  </a>
                </li>
                <li className="nav-item">
                  <a className="nav-link" href="#" onClick={() => setActiveComponent("students")}>
                    <IoMdSchool /> Student
                  </a>
                </li>
              </ul>
            )}
          </li>
          <li className="nav-item">
            <a className="nav-link" href="#" onClick={handleLogout}>
              <IoMdLogOut /> Logout
            </a>
          </li>
        </ul>
      </nav>
      <main className={`main-content ${sidebarOpen ? "sidebar-open" : ""}`}>
        <header className={`navbar ${theme === "dark" ? "navbar-dark" : "navbar-light"}`}>
          <button className="btn btn-link d-md-none" onClick={toggleSidebar}>
            <IoMdMenu size={24} />
          </button>
          <span className="navbar-brand mb-0 h1">Dashboard</span>
          <button className="theme-toggle" onClick={toggleTheme}>
            {theme === "dark" ? <IoMdSunny size={18} /> : <IoMdMoon size={18} />}
            <span>{theme === "dark" ? "Light" : "Dark"}</span>
          </button>
        </header>

        <div className="container-fluid mt-3 dashboard-content">{renderComponent()}</div>
      </main>
    </div>
  );
};

export default AdminDashboard;
