import { useFaceDetection } from "react-use-face-detection/build/index.js";
import FaceDetection from "@mediapipe/face_detection";

import { Camera } from "@mediapipe/camera_utils";
const faceDetection = useFaceDetection({
  faceDetectionOptions: {
    model: "short",
    maxResults: 2,
    minConfidence: 0.5,
    numThreads: 4,
    enableWebcamMirroring: true,
    minFaceSize: 100,
    detectionInterval: 100,
    maxFaces: 2,
  },
  faceDetection: new FaceDetection.FaceDetection({
    locateFile: (file) =>
      `https://cdn.jsdelivr.net/npm/@mediapipe/face_detection/${file}`,
  }),
  camera: ({ mediaSrc, onFrame }) =>
    new Camera(mediaSrc, {
      onFrame,
      width,
      height,
    }),
});
export default faceDetection;
