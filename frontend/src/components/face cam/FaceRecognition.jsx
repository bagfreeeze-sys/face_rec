// src/components/face cam/FaceRecognition.js
import React, { useEffect, useRef, useState, createContext } from "react";
import Webcam from "react-webcam";
import * as faceapi from "face-api.js";
import loadModels from "../../utils/loadModels";
import Card from "../id verify card/Card";
import "../face cam/camera.css";
import { motion } from "framer-motion";
import {
  FaChevronLeft,
  FaChevronRight,
  FaUserCog,
  FaUserCheck,
  FaUserTimes,
  FaSearch,
  FaExclamationTriangle,
  FaClock,
  FaUsers,
  FaVideo,
} from "react-icons/fa";

export const PersonInfoContext = createContext();

const getStatusConfig = (status) => {
  const s = status.toLowerCase();
  if (s.includes("welcome")) {
    return { type: "success", icon: FaUserCheck, label: "Checked In" };
  }
  if (s.includes("goodbye")) {
    return { type: "info", icon: FaUserTimes, label: "Checked Out" };
  }
  if (s.includes("not recognized")) {
    return { type: "danger", icon: FaUserTimes, label: "Unknown Face" };
  }
  if (s.includes("wait") || s.includes("cooldown")) {
    return { type: "warning", icon: FaClock, label: "Cooldown" };
  }
  if (s.includes("multiple") || s.includes("too far") || s.includes("no face")) {
    return { type: "warning", icon: FaExclamationTriangle, label: "Adjust Position" };
  }
  if (s.includes("initializing") || s.includes("loading")) {
    return { type: "neutral", icon: FaSearch, label: "Starting Up" };
  }
  if (s.includes("error")) {
    return { type: "danger", icon: FaExclamationTriangle, label: "Error" };
  }
  return { type: "neutral", icon: FaSearch, label: "Scanning" };
};

const FaceRecognition = () => {
  const webcamRef = useRef(null);
  const canvasRef = useRef(null);

  const [modelsLoaded, setModelsLoaded] = useState(false);
  const [faceImages, setFaceImages] = useState({});
  const [verificationStatus, setVerificationStatus] =
    useState("Initializing...");
  const [hasTimedIn, setHasTimedIn] = useState({});
  const [cooldowns, setCooldowns] = useState({});
  const [currentIndex, setCurrentIndex] = useState(0);
  const [logoutQueue, setLogoutQueue] = useState([]);
  const [now, setNow] = useState(new Date());

  const faceMatcherRef = useRef(null);
  const lastMatchRef = useRef(null);
  const debounceRef = useRef(null);
  const actionGuardRef = useRef({ loggingIn: new Set(), loggingOut: new Set() });

  // CONFIG
  const CONFIDENCE_THRESHOLD = 0.45;
  const DEBOUNCE_DELAY = 300;
  const MIN_FACE_SIZE = 60;
  const CLEAR_AFTER = 5 * 1000;
  const LOGIN_TO_LOGOUT_COOLDOWN = 20 * 1000;
  const LOGOUT_TO_LOGIN_COOLDOWN = 1 * 1000;

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  // === LOAD MODELS ===
  useEffect(() => {
    loadModels({
      setModelsLoaded,
      setFaceImages,
      faceMatcherRef,
      setHasTimedIn,
    });
  }, []);

  // === AUTO-SCROLL TO LEFT (INDEX 0) ===
  useEffect(() => {
    if (
      logoutQueue.length > 0 ||
      Object.keys(hasTimedIn).filter((id) => hasTimedIn[id]).length > 0
    ) {
      setCurrentIndex(0);
    }
  }, [hasTimedIn, logoutQueue]);

  // === DEBOUNCE, LOG IN/OUT ===
  const createDebouncedAction = (useID, action) => {
    if (debounceRef.current?.useID === useID) {
      clearTimeout(debounceRef.current.timeout);
    }
    const timeout = setTimeout(() => {
      action();
      debounceRef.current = null;
    }, DEBOUNCE_DELAY);
    debounceRef.current = { useID, timeout };
  };

  const logTimeIn = async (useID, fullName) => {
    if (actionGuardRef.current.loggingIn.has(useID)) return;

    let alreadyLoggedIn = false;
    setFaceImages((prev) => {
      const person = prev[fullName];
      if (person?.timeIn && !person?.timeOut) {
        alreadyLoggedIn = true;
        return prev;
      }
      return prev;
    });
    if (alreadyLoggedIn) return;

    actionGuardRef.current.loggingIn.add(useID);
    try {
      const timestamp = new Date().toISOString();
      const res = await fetch("http://localhost:8081/api/attendance/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ useID, full_name: fullName, time_in: timestamp }),
      });
      await res.json();
      setFaceImages((prev) => ({
        ...prev,
        [fullName]: { ...prev[fullName], timeIn: timestamp, timeOut: null },
      }));
    } catch (err) {
      console.error("Time In failed:", err);
    } finally {
      actionGuardRef.current.loggingIn.delete(useID);
    }
  };

  const logTimeOut = async (useID, fullName) => {
    if (actionGuardRef.current.loggingOut.has(useID)) return;

    let alreadyLoggedOut = false;
    setFaceImages((prev) => {
      const person = prev[fullName];
      if (person?.timeOut) {
        alreadyLoggedOut = true;
        return prev;
      }
      return prev;
    });
    if (alreadyLoggedOut) return;

    actionGuardRef.current.loggingOut.add(useID);
    try {
      const timestamp = new Date().toISOString();
      const res = await fetch(
        `http://localhost:8081/api/attendance/logout/${useID}`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ time_out: timestamp }),
        }
      );
      if (!res.ok) throw new Error("Logout failed");

      setFaceImages((prev) => ({
        ...prev,
        [fullName]: { ...prev[fullName], timeOut: timestamp },
      }));

      setLogoutQueue((prev) => [useID, ...prev]);

      setTimeout(() => {
        setHasTimedIn((prev) => {
          const u = { ...prev };
          delete u[useID];
          return u;
        });
        setLogoutQueue((prev) => prev.filter((id) => id !== useID));
        actionGuardRef.current.loggingOut.delete(useID);
      }, CLEAR_AFTER);
    } catch (err) {
      console.error("Time Out failed:", err);
      actionGuardRef.current.loggingOut.delete(useID);
    }
  };

  const checkAttendanceStatus = async (useID) => {
    try {
      const res = await fetch(
        `http://localhost:8081/api/attendance/status/${useID}`
      );
      const data = await res.json();
      return data.isTimedIn;
    } catch (err) {
      console.error("Check status failed:", err);
      return false;
    }
  };

  // === DETECT & MATCH ===
  const detectAndMatch = async () => {
    if (!webcamRef.current?.video || !faceMatcherRef.current || !modelsLoaded)
      return;
    const video = webcamRef.current.video;
    if (video.readyState !== 4) return;

    const canvas = canvasRef.current;
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;

    try {
      let detections = await faceapi
        .detectAllFaces(
          video,
          new faceapi.TinyFaceDetectorOptions({
            inputSize: 320,
            scoreThreshold: 0.3,
          })
        )
        .withFaceLandmarks()
        .withFaceDescriptors();

      detections = faceapi.resizeResults(detections, {
        width: video.videoWidth,
        height: video.videoHeight,
      });

      const ctx = canvas.getContext("2d");
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      if (detections.length === 0) {
        if (!lastMatchRef.current) setVerificationStatus("No face detected");
        drawBoundingBoxes([]);
        return;
      }

      if (detections.length > 1) {
        setVerificationStatus("Multiple faces. Please show one.");
        drawBoundingBoxes(detections.map((d) => ({ ...d, verified: false })));
        return;
      }

      const detection = detections[0];
      const box = detection.detection.box;
      if (box.width < MIN_FACE_SIZE || box.height < MIN_FACE_SIZE) {
        setVerificationStatus("Face too far. Come closer.");
        drawBoundingBoxes([{ ...detection, verified: false }]);
        return;
      }

      const bestMatch = faceMatcherRef.current.findBestMatch(
        detection.descriptor
      );
      const isVerified = bestMatch.distance <= CONFIDENCE_THRESHOLD;

      drawBoundingBoxes([{ ...detection, verified: isVerified }]);

      if (isVerified) {
        const fullName = bestMatch.label;
        const personData = faceImages[fullName];
        if (!personData?.useID) return;
        const useID = personData.useID;

        if (!hasTimedIn[useID]) {
          if (personData.timeIn && !personData.timeOut) {
            setHasTimedIn((prev) => ({ ...prev, [useID]: true }));
            return;
          }

          const cd = cooldowns[useID] || {};
          if (cd.logoutExpiry && Date.now() < cd.logoutExpiry) {
            const remaining = Math.ceil((cd.logoutExpiry - Date.now()) / 1000);
            setVerificationStatus(`${fullName}, wait ${remaining}s to log in`);
            return;
          }

          const isStillLoggedIn = await checkAttendanceStatus(useID);
          if (isStillLoggedIn) {
            createDebouncedAction(useID, async () => {
              const now = new Date();
              setVerificationStatus(`Goodbye: ${fullName} (Auto-logout)`);
              await logTimeOut(useID, fullName);
              setCooldowns((prev) => ({
                ...prev,
                [useID]: {
                  logoutExpiry: now.getTime() + LOGOUT_TO_LOGIN_COOLDOWN,
                },
              }));
            });
            return;
          }

          createDebouncedAction(useID, () => {
            const now = new Date();
            setVerificationStatus(`Welcome: ${fullName}`);
            setHasTimedIn((prev) => ({ ...prev, [useID]: true }));
            lastMatchRef.current = { useID, name: fullName };
            setCooldowns((prev) => ({
              ...prev,
              [useID]: {
                loginExpiry: now.getTime() + LOGIN_TO_LOGOUT_COOLDOWN,
              },
            }));
            logTimeIn(useID, fullName);
          });
        } else {
          if (personData.timeOut) return;

          const cd = cooldowns[useID] || {};
          if (cd.loginExpiry && Date.now() < cd.loginExpiry) {
            const remaining = Math.ceil((cd.loginExpiry - Date.now()) / 1000);
            setVerificationStatus(`Wait ${remaining}s before logging out`);
            return;
          }

          createDebouncedAction(useID, () => {
            const now = new Date();
            setVerificationStatus(`Goodbye: ${fullName}`);
            logTimeOut(useID, fullName);
            setCooldowns((prev) => ({
              ...prev,
              [useID]: {
                logoutExpiry: now.getTime() + LOGOUT_TO_LOGIN_COOLDOWN,
              },
            }));
          });
        }
      } else {
        setVerificationStatus(
          `Not recognized (${bestMatch.distance.toFixed(2)})`
        );
      }
    } catch (err) {
      console.error("Detection error:", err);
      setVerificationStatus("Error");
    }
  };

  // === DRAW BOUNDING BOXES ===
  const drawBoundingBoxes = (detections) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    ctx.lineWidth = 6;
    ctx.lineJoin = "round";
    ctx.shadowBlur = 12;
    ctx.shadowColor = "rgba(0,0,0,0.6)";
    ctx.font = "20px 'Segoe UI', sans-serif";

    detections.forEach((det) => {
      const { x, y, width, height } = det.detection.box;
      const verified = det.verified;
      const r = 16;

      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.lineTo(x + width - r, y);
      ctx.quadraticCurveTo(x + width, y, x + width, y + r);
      ctx.lineTo(x + width, y + height - r);
      ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
      ctx.lineTo(x + r, y + height);
      ctx.quadraticCurveTo(x, y + height, x, y + height - r);
      ctx.lineTo(x, y + r);
      ctx.quadraticCurveTo(x, y, x + r, y);
      ctx.closePath();

      ctx.strokeStyle = verified ? "#10b981" : "#ef4444";
      ctx.stroke();

      const label = verified ? "VERIFIED" : "UNKNOWN";
      const textWidth = ctx.measureText(label).width;
      const bgWidth = textWidth + 32;
      const bgX = x + (width - bgWidth) / 2;
      const bgY = y - 48;

      ctx.fillStyle = verified
        ? "rgba(16, 185, 129, 0.25)"
        : "rgba(239, 68, 68, 0.25)";
      ctx.beginPath();
      ctx.roundRect(bgX, bgY, bgWidth, 36, 18);
      ctx.fill();

      ctx.fillStyle = verified ? "#10b981" : "#ef4444";
      ctx.shadowBlur = 0;
      ctx.fillText(label, bgX + 16, bgY + 26);
    });
    ctx.shadowBlur = 0;
  };

  // === DETECTION LOOP ===
  useEffect(() => {
    if (!modelsLoaded) return;
    const interval = setInterval(detectAndMatch, 200);
    return () => {
      clearInterval(interval);
      if (debounceRef.current?.timeout)
        clearTimeout(debounceRef.current.timeout);
    };
  }, [modelsLoaded, faceImages, hasTimedIn, cooldowns]);

  // === CAROUSEL: LOGOUT FIRST, THEN NEWEST ===
  const activeUsers = Object.keys(hasTimedIn)
    .filter((id) => hasTimedIn[id])
    .sort((a, b) => {
      const aID = parseInt(a);
      const bID = parseInt(b);
      const aInQueue = logoutQueue.includes(aID);
      const bInQueue = logoutQueue.includes(bID);

      if (aInQueue && !bInQueue) return -1;
      if (!aInQueue && bInQueue) return 1;
      if (aInQueue && bInQueue)
        return logoutQueue.indexOf(aID) - logoutQueue.indexOf(bID);
      return bID - aID;
    });

  const totalCards = activeUsers.length;

  const prevSlide = () => setCurrentIndex((prev) => Math.max(0, prev - 1));
  const nextSlide = () =>
    setCurrentIndex((prev) => Math.min(totalCards - 1, prev + 1));

  const statusConfig = getStatusConfig(verificationStatus);
  const StatusIcon = statusConfig.icon;
  const isCooldown =
    verificationStatus.toLowerCase().includes("wait") ||
    verificationStatus.toLowerCase().includes("cooldown");

  // === LOADING UI ===
  if (!modelsLoaded) {
    return (
      <div className="fr-loading">
        <motion.div
          animate={{ rotate: 360 }}
          transition={{ duration: 1.2, repeat: Infinity, ease: "linear" }}
        >
          <div className="fr-loading-ring" />
        </motion.div>
        <h2 className="fr-loading-title">Preparing Face Recognition</h2>
        <p className="fr-loading-sub">Loading AI models, please wait…</p>
      </div>
    );
  }

  return (
    <div className="fr-page">
      <motion.header
        initial={{ y: -30, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.6 }}
        className="fr-header"
      >
        <div className="fr-header-badge">
          <span className="fr-header-badge-dot" />
          Live Attendance
        </div>
        <h1 className="fr-title">Face Recognition System</h1>
        <p className="fr-subtitle">
          Secure check-in and check-out powered by real-time face detection
        </p>
        <div className="fr-datetime">
          <FaClock size={14} />
          {now.toLocaleDateString("en-PH", {
            weekday: "long",
            month: "long",
            day: "numeric",
            year: "numeric",
          })}
          {" · "}
          {now.toLocaleTimeString("en-PH", {
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit",
            hour12: true,
          })}
        </div>
      </motion.header>

      <main className="fr-main">
        <div className="fr-grid">
          {/* Camera */}
          <motion.section
            initial={{ x: -40, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            transition={{ duration: 0.5, delay: 0.15 }}
          >
            <div className="fr-camera-panel">
              <div className="fr-camera-viewport">
                <Webcam
                  ref={webcamRef}
                  audio={false}
                  videoConstraints={{
                    width: 1280,
                    height: 720,
                    facingMode: "user",
                  }}
                />
                <canvas ref={canvasRef} />
              </div>

              <div className="fr-status-bar">
                <div className="fr-status-left">
                  <div
                    className={`fr-status-icon fr-status-icon--${statusConfig.type}`}
                  >
                    <StatusIcon />
                  </div>
                  <div className="fr-status-text">
                    <span className="fr-status-label">{statusConfig.label}</span>
                    <p className="fr-status-message">{verificationStatus}</p>
                  </div>
                </div>
                {isCooldown ? (
                  <span className="fr-status-badge fr-status-badge--cooldown">
                    Cooldown
                  </span>
                ) : (
                  <span className="fr-status-badge fr-status-badge--live">
                    Live
                  </span>
                )}
              </div>

              <div className="fr-instructions">
                <div className="fr-instruction-step">
                  <div className="fr-step-num">1</div>
                  <p className="fr-step-text">Look at the camera</p>
                </div>
                <div className="fr-instruction-step">
                  <div className="fr-step-num">2</div>
                  <p className="fr-step-text">Keep one face in frame</p>
                </div>
                <div className="fr-instruction-step">
                  <div className="fr-step-num">3</div>
                  <p className="fr-step-text">Hold still to verify</p>
                </div>
              </div>
            </div>
          </motion.section>

          {/* User cards */}
          <motion.aside
            initial={{ x: 40, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            transition={{ duration: 0.5, delay: 0.25 }}
          >
            <div className="fr-sidebar-header">
              <h2 className="fr-sidebar-title">Active Users</h2>
              <span className="fr-active-count">
                <FaUsers size={12} />
                {totalCards} active
              </span>
            </div>

            <div className="fr-carousel-wrap">
              {totalCards > 0 ? (
                <>
                  {totalCards > 1 && (
                    <>
                      <button
                        onClick={prevSlide}
                        className="fr-carousel-nav fr-carousel-nav--prev"
                        aria-label="Previous user"
                      >
                        <FaChevronLeft />
                      </button>
                      <button
                        onClick={nextSlide}
                        className="fr-carousel-nav fr-carousel-nav--next"
                        aria-label="Next user"
                      >
                        <FaChevronRight />
                      </button>
                    </>
                  )}

                  <div className="fr-carousel-viewport">
                    <motion.div
                      className="fr-carousel-track"
                      animate={{
                        x: currentIndex === 0 ? 0 : `-${currentIndex * 376}px`,
                      }}
                      transition={{
                        type: "spring",
                        stiffness: 300,
                        damping: 30,
                      }}
                    >
                      {activeUsers.map((useID) => {
                        const person = Object.values(faceImages).find(
                          (p) => p.useID === parseInt(useID)
                        );
                        if (!person) return null;

                        let infoText = "N/A";

                        if (person.type === "student") {
                          const grade =
                            person.gradeLevel && person.gradeLevel !== "null"
                              ? person.gradeLevel.trim()
                              : "";
                          const sec =
                            person.section && person.section !== "null"
                              ? ` • ${person.section.trim()}`
                              : "";
                          infoText = grade + sec || "N/A";
                        } else if (person.type === "staff") {
                          const dept =
                            person.department && person.department !== "null"
                              ? person.department.trim()
                              : null;
                          infoText = dept ? `Staff • ${dept}` : "Staff • N/A";
                        } else {
                          infoText = "Visitor";
                        }

                        return (
                          <div key={useID} className="fr-carousel-slide">
                            <PersonInfoContext.Provider
                              value={{
                                name: person.fullName || person.name,
                                image: person.image,
                                type: person.type || "student",
                                section: person.section || null,
                                department: person.department || null,
                                contact: person.contact,
                                useID: parseInt(useID),
                                timeIn: person.timeIn || null,
                                timeOut: person.timeOut || null,
                                canTimeOut: !!person.timeIn && !person.timeOut,
                                isAutoLogout: false,
                                CLEAR_AFTER,
                                gradeLevel: person.gradeLevel || null,
                                infoText,
                              }}
                            >
                              <Card />
                            </PersonInfoContext.Provider>
                          </div>
                        );
                      })}
                    </motion.div>
                  </div>

                  {totalCards > 1 && (
                    <div className="fr-carousel-dots">
                      {activeUsers.map((_, idx) => (
                        <button
                          key={idx}
                          onClick={() => setCurrentIndex(idx)}
                          className={`fr-carousel-dot ${
                            currentIndex === idx ? "fr-carousel-dot--active" : ""
                          }`}
                          aria-label={`Go to user ${idx + 1}`}
                        />
                      ))}
                    </div>
                  )}
                </>
              ) : (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="fr-empty-state"
                >
                  <div className="fr-empty-card">
                    <div className="fr-empty-icon-wrap">
                      <FaUserCheck />
                    </div>
                    <h3 className="fr-empty-title">Waiting for Scan</h3>
                    <p className="fr-empty-desc">
                      No one is checked in yet. Step up to the camera and your
                      profile will appear here automatically.
                    </p>
                  </div>
                </motion.div>
              )}
            </div>
          </motion.aside>
        </div>
      </main>

      <footer className="fr-footer">
        <button
          onClick={() =>
            window.open("/admin-login", "_blank", "noopener,noreferrer")
          }
          className="fr-admin-btn"
        >
          <FaUserCog size={18} />
          Admin Login
        </button>
        <p className="fr-copyright">
          © {now.getFullYear()} Face Recognition System. All rights reserved.
        </p>
      </footer>
    </div>
  );
};

export default FaceRecognition;
