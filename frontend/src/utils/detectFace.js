import * as faceapi from "face-api.js";
import { createLogger } from "vite";
const detectFace = async (
  webcamRef,
  setLastVerifiedPerson,
  setBoundingBoxes,
  setIsVerified,
  setVerificationStatus,
  faceMatcherRef,
  modelsLoaded,
  personId,
  setVerifiedFace,
  faceImages,
  setLastVerifiedFace,
  confidenceThreshold,
  updateDelay,
  hideVerifiedTimer,
  lastVerifiedFace,
  setIsThisVerified,
  isverified,
  setTimeIn,
  setTimeOut,
  timeIn,
  canTimeOut,
  timeOut
) => {
  if (webcamRef.current && faceMatcherRef.current && modelsLoaded) {
    const video = webcamRef.current.video;
    if (video && video.readyState === 4) {
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext("2d", { willReadFrequently: true });
      context.drawImage(video, 0, 0, width, height);

      try {
        // Detect all faces (keep as is, but we'll filter strictly)
        const detections = await faceapi
          .detectAllFaces(canvas) // Optional: Use .detectAllFaces(canvas, new faceapi.TinyFaceDetectorOptions()) for better accuracy
          .withFaceLandmarks()
          .withFaceDescriptors();

        if (detections.length === 1) {
          // NEW: Only proceed if exactly ONE face is detected (prevents multi-face confusion)

          // NEW: Add a check for minimum distance to reject very poor matches
          const detection = detections[0];

          const bestMatch = faceMatcherRef.current.findBestMatch(
            detection.descriptor
          );
          const isVerifieds =
            personId.includes(bestMatch.label) &&
            bestMatch.distance < confidenceThreshold &&
            bestMatch.distance < 0.6; // Extra safeguard
          SetIsThisVerified(isverified);

          if (isVerifieds) {
            const verifiedPerson = bestMatch.label;
            const verifiedImage = faceImages[verifiedPerson];

            // Clear any existing hide timer
            if (hideVerifiedTimer.current) {
              clearTimeout(hideVerifiedTimer.current);
            }

            // NEW: Only update if this is a new or significantly better match (reduces flickering)
            if (
              !lastVerifiedFace ||
              lastVerifiedFace.label !== verifiedPerson ||
              Math.abs(lastVerifiedFace.distance - bestMatch.distance) > 0.1 // Only update if distance improves by 0.1+
            ) {
              debounce(() => {
                setLastVerifiedPerson(verifiedPerson);
                setVerificationStatus(
                  `Verified: ${verifiedPerson} (Confidence: ${(
                    1 - bestMatch.distance
                  ).toFixed(2)})`
                ); // More informative status
                SetVerifiedFace(verifiedImage);
                SetIsVerified("green");
                setLastVerifiedFace({
                  label: verifiedPerson,
                  distance: bestMatch.distance,
                });

                const currentTime = new Date();
                if (!timeIn) {
                  setTimeIn(currentTime);
                  setTimeout(() => setCanTimeOut(true), 60000);
                } else if (canTimeOut && !timeOut) {
                  setTimeOut(currentTime);
                }
              }, updateDelay)();
            }

            // Set bounding box for the single face
            setBoundingBoxes([
              {
                xCenter: detection.detection.box.x / width,
                yCenter: detection.detection.box.y / height,
                width: detection.detection.box.width / width,
                height: detection.detection.box.height / height,
                isVerified: true,
              },
            ]);
          } else {
            // No verified face
            setVerificationStatus(`Face detected, but not verified `);
            SetIsVerified("red");
            setBoundingBoxes([
              {
                xCenter: detection.detection.box.x / width,
                yCenter: detection.detection.box.y / height,
                width: detection.detection.box.width / width,
                height: detection.detection.box.height / height,
                isVerified: false,
              },
            ]);
            setLastVerifiedFace(null);
          }
        } else if (detections.length > 1) {
          // NEW: Handle multiple faces explicitly
          setVerificationStatus(
            "Multiple faces detected. Please ensure only one face is in view."
          );
          SetIsVerified("red");
          setBoundingBoxes(
            detections.map((det) => ({
              xCenter: det.detection.box.x / width,
              yCenter: det.detection.box.y / height,
              width: det.detection.box.width / width,
              height: det.detection.box.height / height,
              isVerified: false,
            }))
          );
          setLastVerifiedFace(null);
        } else {
          // No faces
          setVerificationStatus("No face detected");
          SetIsVerified("red");
          setBoundingBoxes([]);
          setLastVerifiedFace(null);
        }

        // NEW: Start the hide timer only if no verification happened
        if (!isThisVerified && !lastVerifiedFace) {
          if (hideVerifiedTimer.current) {
            clearTimeout(hideVerifiedTimer.current);
          }
          hideVerifiedTimer.current = setTimeout(() => {
            SetVerifiedFace(null);
            setVerificationStatus("No verified face for 30 seconds");
            SetIsVerified("red");
          }, 30000);
        }
      } catch (error) {
        console.error("Error detecting face:", error);
        setVerificationStatus("Error detecting face");
        setBoundingBoxes([]);
        setLastVerifiedFace(null);
      }
    }
  }
};

export default detectFace;
