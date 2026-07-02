import React, { useContext, useState, useEffect, useMemo } from "react";
import { PersonInfoContext } from "../face cam/FaceRecognition";
import { motion } from "framer-motion";
import {
  FaUserGraduate,
  FaSignInAlt,
  FaSignOutAlt,
  FaCheck,
  FaTimes,
  FaUser,
} from "react-icons/fa";
import "./card.css";

const Card = () => {
  const {
    name,
    image,
    type = "student",
    useID,
    timeIn: rawTimeIn,
    timeOut: rawTimeOut,
    isAutoLogout = false,
    CLEAR_AFTER = 5000,
    gradeLevel = null,
    infoText = "N/A",
  } = useContext(PersonInfoContext) || {};

  const [showDefault, setShowDefault] = useState(false);

  const defaultImage =
    "https://www.seekpng.com/png/full/133-1334822_default-staff-image-person-icon.png";

  const formatTime = (iso) => {
    if (!iso) return "—";
    const date = new Date(iso);
    if (isNaN(date.getTime())) return "—";
    return date.toLocaleTimeString("en-PH", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: true,
    });
  };

  const timeInDisplay = useMemo(() => formatTime(rawTimeIn), [rawTimeIn]);
  const timeOutDisplay = useMemo(() => formatTime(rawTimeOut), [rawTimeOut]);

  useEffect(() => {
    if (rawTimeOut || isAutoLogout) {
      const timeout = setTimeout(() => setShowDefault(true), CLEAR_AFTER);
      return () => clearTimeout(timeout);
    } else {
      setShowDefault(false);
    }
  }, [rawTimeOut, isAutoLogout, CLEAR_AFTER]);

  if (!name || showDefault) {
    return (
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="id-card-wrap"
      >
        <div className="id-card-empty">
          <div className="id-card-empty-icon">
            <FaUser />
          </div>
          <h3 className="id-card-empty-title">No Active User</h3>
          <p className="id-card-empty-desc">
            Position your face within the guide to check in or out
          </p>
        </div>
      </motion.div>
    );
  }

  const hasTimedIn = !!rawTimeIn;
  const hasTimedOut = !!rawTimeOut;
  const isCurrentlyLoggedIn = hasTimedIn && !hasTimedOut;
  const isLogout = !isCurrentlyLoggedIn;

  const headerText = isLogout
    ? isAutoLogout
      ? "Auto Logout"
      : "Logged Out"
    : "Verified";

  const roleText =
    type === "staff" ? "Staff" : type === "student" ? "Student" : "Visitor";

  return (
    <motion.div
      key={useID}
      initial={{ scale: 0.95, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ type: "spring", stiffness: 300 }}
      className="id-card-wrap"
    >
      <div className={`id-card ${isLogout ? "id-card--logout animate__shakeX" : ""}`}>
        <div
          className={`id-card-header ${
            isLogout ? "id-card-header--logout" : "id-card-header--verified"
          }`}
        >
          {headerText}
          {isAutoLogout && (
            <span className="id-card-header-sub">Session restored</span>
          )}
        </div>

        <div className="id-card-body">
          <div className="id-card-photo-wrap">
            <img
              src={image || defaultImage}
              alt={name}
              className="id-card-photo"
              onError={(e) => (e.target.src = defaultImage)}
            />

            <span
              className={`id-card-role-badge id-card-role-badge--${type}`}
            >
              {roleText}
            </span>

            <span
              className={`id-card-status-dot ${
                isLogout ? "id-card-status-dot--out" : "id-card-status-dot--in"
              }`}
            >
              {isLogout ? <FaTimes /> : <FaCheck />}
            </span>
          </div>

          <h3 className="id-card-name">{name}</h3>
          {useID && (
            <p className="id-card-id">ID: {String(useID).padStart(4, "0")}</p>
          )}

          {type === "student" && gradeLevel && (
            <div className="id-card-grade">
              <FaUserGraduate />
              {gradeLevel}
            </div>
          )}

          <p className={`id-card-info id-card-info--${type}`}>{infoText}</p>

          <div className="id-card-times">
            <div className="id-card-time-block">
              <p className="id-card-time-label">
                <FaSignInAlt /> Time In
              </p>
              <p
                className={`id-card-time-value ${
                  hasTimedIn ? "id-card-time-value--in" : "id-card-time-value--pending"
                }`}
              >
                {hasTimedIn ? timeInDisplay : "—"}
              </p>
            </div>
            <div className="id-card-time-block">
              <p className="id-card-time-label">
                <FaSignOutAlt /> Time Out
              </p>
              <p
                className={`id-card-time-value ${
                  hasTimedOut
                    ? "id-card-time-value--out"
                    : "id-card-time-value--pending"
                }`}
              >
                {hasTimedOut ? timeOutDisplay : "—"}
              </p>
            </div>
          </div>
        </div>

        <div className="id-card-footer">
          <p className="id-card-footer-text">
            {isLogout
              ? `Logged out at ${timeOutDisplay}`
              : `Checked in at ${timeInDisplay}`}
          </p>
        </div>
      </div>
    </motion.div>
  );
};

export default Card;
