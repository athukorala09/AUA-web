export const IMAGE_TYPES = [
  "image/png",
  "image/jpeg",
  "image/gif",
  "image/webp",
  "image/avif",
];

export const MAX_IMAGE_SIZE = 5 * 1024 * 1024;
export const MAX_IMAGE_DIMENSION = 1200;
export const IMAGE_QUALITY = 0.78;

export const readImageAsDataUrl = (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("Unable to read image."));
    reader.readAsDataURL(file);
  });

const loadImage = (dataUrl) =>
  new Promise((resolve, reject) => {
    const image = new Image();

    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("Unable to read image."));
    image.src = dataUrl;
  });

export const compressImageFile = async (
  file,
  { maxDimension = MAX_IMAGE_DIMENSION, quality = IMAGE_QUALITY } = {}
) => {
  const dataUrl = await readImageAsDataUrl(file);

  // Canvas cannot resize an animated GIF without destroying the animation.
  if (file.type === "image/gif") return dataUrl;

  const image = await loadImage(dataUrl);
  const largestSide = Math.max(image.width, image.height);
  const scale = Math.min(1, maxDimension / largestSide);
  const canvas = document.createElement("canvas");

  canvas.width = Math.max(1, Math.round(image.width * scale));
  canvas.height = Math.max(1, Math.round(image.height * scale));

  const context = canvas.getContext("2d");

  if (!context) return dataUrl;

  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(image, 0, 0, canvas.width, canvas.height);

  return canvas.toDataURL("image/jpeg", quality);
};
