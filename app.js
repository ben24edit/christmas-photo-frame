const poster = new Image();
poster.src = "poster.png";

const canvas = document.querySelector("#photo-frame");
const context = canvas.getContext("2d");
const statusText = document.querySelector("#status");
const cameraButton = document.querySelector("#open-camera");
const switchCameraButton = document.querySelector("#switch-camera");
const captureButton = document.querySelector("#capture-photo");
const galleryButton = document.querySelector("#choose-gallery");
const galleryInput = document.querySelector("#gallery-input");
const saveButton = document.querySelector("#save-photo");
const shareButton = document.querySelector("#share-link");
const video = document.querySelector("#camera");

let photo = null;
let cameraStream = null;
let animationFrame = 0;
let posterPixels = null;
let cameraFacingMode = "user";

function setStatus(message) {
  statusText.textContent = message;
}

function initializeFrame() {
  posterPixels = poster;
  canvas.width = poster.naturalWidth;
  canvas.height = poster.naturalHeight;
  render();
}

function drawCover(source, width, height) {
  const scale = Math.max(canvas.width / width, canvas.height / height);
  const drawWidth = width * scale;
  const drawHeight = height * scale;
  context.drawImage(
    source,
    (canvas.width - drawWidth) / 2,
    (canvas.height - drawHeight) / 2,
    drawWidth,
    drawHeight,
  );
}

function render() {
  if (!posterPixels) return;
  context.clearRect(0, 0, canvas.width, canvas.height);

  const source = cameraStream ? video : photo;
  if (source) {
    const width = source.videoWidth || source.naturalWidth;
    const height = source.videoHeight || source.naturalHeight;
    if (width && height) drawCover(source, width, height);
  }
  context.drawImage(posterPixels, 0, 0);
}

function stopCamera() {
  if (animationFrame) cancelAnimationFrame(animationFrame);
  animationFrame = 0;
  cameraStream?.getTracks().forEach((track) => track.stop());
  cameraStream = null;
  video.srcObject = null;
  captureButton.hidden = true;
  switchCameraButton.hidden = true;
  cameraButton.textContent = "Open Camera";
  render();
}

function animateCamera() {
  render();
  animationFrame = requestAnimationFrame(animateCamera);
}

async function startCamera() {
  if (!navigator.mediaDevices?.getUserMedia) {
    setStatus("Camera access is not available here. Choose a photo from your gallery instead.");
    return false;
  }

  try {
    cameraStream = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: { facingMode: { exact: cameraFacingMode } },
    });
    video.srcObject = cameraStream;
    await video.play();
    captureButton.hidden = false;
    switchCameraButton.hidden = false;
    switchCameraButton.textContent = cameraFacingMode === "user"
      ? "Switch to Back Camera"
      : "Switch to Front Camera";
    cameraButton.textContent = "Close Camera";
    saveButton.disabled = false;
    setStatus(`${cameraFacingMode === "user" ? "Front" : "Back"} camera is on. Capture your photo when ready.`);
    animateCamera();
    return true;
  } catch (error) {
    stopCamera();
    if (error.name === "NotAllowedError" || error.name === "PermissionDeniedError") {
      setStatus("Camera permission was denied. Allow camera access or choose a photo from your gallery.");
    } else if (error.name === "OverconstrainedError" || error.name === "NotFoundError") {
      setStatus(`The ${cameraFacingMode === "user" ? "front" : "back"} camera is not available. Try switching cameras or choose a photo from your gallery.`);
    } else {
      setStatus("Could not open the camera. Choose a photo from your gallery instead.");
    }
    return false;
  }
}

async function openCamera() {
  if (cameraStream) {
    stopCamera();
    setStatus("Camera closed.");
    return;
  }
  await startCamera();
}

async function switchCamera() {
  if (!cameraStream) return;
  const nextFacingMode = cameraFacingMode === "user" ? "environment" : "user";
  stopCamera();
  cameraFacingMode = nextFacingMode;
  await startCamera();
}

async function choosePhoto(file) {
  if (!file) return;
  if (!file.type.startsWith("image/")) {
    setStatus("Please choose an image file.");
    return;
  }
  if (file.size > 15 * 1024 * 1024) {
    setStatus("Please choose an image smaller than 15 MB.");
    return;
  }

  try {
    const nextPhoto = await createImageBitmap(file);
    stopCamera();
    photo = nextPhoto;
    saveButton.disabled = false;
    render();
    setStatus("");
  } catch {
    setStatus("This image could not be opened. Please choose another one.");
  }
}

cameraButton.addEventListener("click", openCamera);
switchCameraButton.addEventListener("click", switchCamera);
captureButton.addEventListener("click", () => {
  if (!cameraStream) return;
  const captured = document.createElement("canvas");
  captured.width = video.videoWidth;
  captured.height = video.videoHeight;
  captured.getContext("2d").drawImage(video, 0, 0);
  stopCamera();
  photo = captured;
  saveButton.disabled = false;
  render();
  setStatus("Photo captured. You can save it or choose another photo.");
});

galleryButton.addEventListener("click", () => galleryInput.click());
galleryInput.addEventListener("change", (event) => {
  choosePhoto(event.target.files?.[0]);
  event.target.value = "";
});

saveButton.addEventListener("click", () => {
  if (!photo && !cameraStream) return;
  canvas.toBlob((blob) => {
    if (!blob) {
      setStatus("Could not save this photo. Please try again.");
      return;
    }
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "christmas-photo.png";
    link.click();
    URL.revokeObjectURL(url);
    setStatus("Photo saved to your device.");
  }, "image/png");
});

shareButton.addEventListener("click", async () => {
  const url = window.location.href;
  const shareData = {
    title: "Merry Christmas | புனித அன்னாள் ஆலயம், பத்தியாவரம்",
    text: "Add your photo to this Christmas frame and share it with friends!",
    url,
  };

  try {
    if (navigator.share) {
      await navigator.share(shareData);
    } else {
      window.open(`https://wa.me/?text=${encodeURIComponent(`${shareData.text} ${url}`)}`, "_blank", "noopener,noreferrer");
    }
  } catch (error) {
    if (error.name !== "AbortError") {
      setStatus("Could not open sharing. Copy the website link from your browser to share it.");
    }
  }
});

poster.addEventListener("load", () => {
  initializeFrame();
});

poster.addEventListener("error", () => {
  setStatus("The Christmas frame could not be loaded. Please reload this page.");
});

document.addEventListener("visibilitychange", () => {
  if (document.hidden && cameraStream) {
    stopCamera();
    setStatus("Camera closed while the page is in the background.");
  }
});

window.addEventListener("pagehide", stopCamera);
