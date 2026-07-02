// utils/loadModels.js
import * as faceapi from "face-api.js";

const loadModels = async ({
  setModelsLoaded,
  setFaceImages,
  faceMatcherRef,
  setHasTimedIn,
}) => {
  try {
    console.log("Starting model load...");

    // === LOAD MODELS ===
    await Promise.all([
      faceapi.nets.tinyFaceDetector.loadFromUri("/models"),
      faceapi.nets.faceLandmark68Net.loadFromUri("/models"),
      faceapi.nets.faceRecognitionNet.loadFromUri("/models"),
    ]);

    console.log("Models loaded.");

    // === FETCH USERS ===
    const res = await fetch("http://localhost:8081/api/users");
    if (!res.ok) throw new Error(`HTTP ${res.status} - ${res.statusText}`);

    const users = await res.json();
    console.log("Raw users from API:", users);

    const validUsers = users.filter((u) =>
      ["student", "staff"].includes(u.role)
    );

    if (validUsers.length === 0) {
      console.warn("No valid users.");
      setModelsLoaded(true);
      return;
    }

    const faceDescriptors = [];
    const faceDataMap = {};

    console.log(`Processing ${validUsers.length} users...`);

    for (const user of validUsers) {
      if (!user.photo_path) {
        console.warn(`No photo: ID ${user.id}`);
        continue;
      }

      const imgUrl = `http://localhost:8081${user.photo_path}`;
      let img;

      try {
        img = await faceapi.fetchImage(imgUrl);
      } catch (err) {
        console.warn(`Image failed: ${imgUrl}`, err);
        continue;
      }

      let detection;
      try {
        detection = await faceapi
          .detectSingleFace(img, new faceapi.TinyFaceDetectorOptions())
          .withFaceLandmarks()
          .withFaceDescriptor();
      } catch (err) {
        console.warn(`Detection failed: ${imgUrl}`, err);
        continue;
      }

      if (!detection) {
        console.warn(`No face: ${imgUrl}`);
        continue;
      }

      // === GET NAME FROM `name` FIELD (NOT first_name!) ===
      const rawName =
        user.name || user.email?.split("@")[0] || `User ${user.id}`;
      let fullName = String(rawName).trim();

      if (!fullName || fullName === "null" || fullName === "NULL") {
        console.warn(
          `Invalid name for ID ${user.id}: ${rawName} — using fallback`
        );
        fullName = `User ${user.id}`;
      }

      // === CLEAN OTHER FIELDS ===
      const clean = (val) => {
        if (
          val === null ||
          val === undefined ||
          val === "" ||
          String(val).trim() === "null" ||
          String(val).trim() === "NULL"
        ) {
          return null;
        }
        return String(val).trim();
      };

      const cleaned = {
        useID: user.id,
        fullName,
        name: fullName,
        image: imgUrl,
        type: user.role,
        section: clean(user.section),
        department: clean(user.department),
        contact: clean(user.contact_num) || user.email || "N/A",
        gradeLevel: clean(user.year_level),
      };

      faceDescriptors.push(
        new faceapi.LabeledFaceDescriptors(fullName, [detection.descriptor])
      );

      faceDataMap[fullName] = cleaned;

      console.log(`LOADED:`, {
        id: user.id,
        fullName,
        role: user.role,
        raw_name: user.name,
        department: cleaned.department,
      });
    }

    if (faceDescriptors.length === 0) {
      console.warn("No valid faces loaded.");
      setFaceImages({});
      setModelsLoaded(true);
      return;
    }

    faceMatcherRef.current = new faceapi.FaceMatcher(faceDescriptors, 0.6);
    setFaceImages(faceDataMap);
    setModelsLoaded(true);

    console.log(`${faceDescriptors.length} faces loaded into matcher.`);

    // === RESTORE SESSIONS ===
    const active = {};
    for (const user of validUsers) {
      try {
        const statusRes = await fetch(
          `http://localhost:8081/api/attendance/status/${user.id}`
        );
        if (!statusRes.ok) continue;
        const status = await statusRes.json();
        if (status.isTimedIn) active[user.id] = true;
      } catch (err) {
        console.error(`Status failed: ID ${user.id}`, err);
      }
    }

    if (Object.keys(active).length > 0) {
      setHasTimedIn(active);
      console.log("Restored active users:", Object.keys(active));
    }
  } catch (err) {
    console.error("CRITICAL LOAD FAILED:", err);
    setModelsLoaded(true);
  }
};

export default loadModels;
