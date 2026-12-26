// Makes a photo smaller on the phone before it's sent (Phase 1.71, D20): a phone's 4 MB picture takes long on a slow
// line. A JPEG or PNG becomes a JPEG of good quality, at most 2,000 px on its long side, the right way up.
// Area: family

export const LONG_SIDE = 2000; // px: an A4 sheet at about 170 dots to the inch, so thin pencil stays easy to read
export const QUALITY = 0.85;

/** The size to draw at: the same shape, with its long side at most `long`. */
export function fitted(width, height, long = LONG_SIDE) {
  const scale = Math.min(1, long / Math.max(width, height));
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

const isPicture = (file) => /^image\/(jpeg|png)$/.test(file.type) || (!file.type && /\.(jpe?g|png)$/i.test(file.name));

// The picture on a white sheet. An <img> turns it as the camera says (EXIF) before it's drawn.
async function redraw(file) {
  const url = URL.createObjectURL(file);
  try {
    const picture = new Image();
    picture.src = url;
    await picture.decode();
    const canvas = document.createElement('canvas');
    Object.assign(canvas, fitted(picture.naturalWidth, picture.naturalHeight));
    const pen = canvas.getContext('2d');
    pen.fillStyle = 'white'; // a JPEG has no see-through parts
    pen.fillRect(0, 0, canvas.width, canvas.height);
    pen.imageSmoothingQuality = 'high';
    pen.drawImage(picture, 0, 0, canvas.width, canvas.height);
    return await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', QUALITY));
  } finally {
    URL.revokeObjectURL(url);
  }
}

const jpegName = (name) => `${(name || 'photo').replace(/\.[^.]*$/, '')}.jpg`;

/** The file to send: a smaller JPEG of a photo; the original when that isn't smaller, fails, or it's a PDF. */
export async function smaller(file, draw = redraw) {
  if (!isPicture(file)) return file;
  try {
    const drawn = await draw(file);
    if (!drawn || drawn.size >= file.size) return file;
    return new File([drawn], jpegName(file.name), { type: 'image/jpeg', lastModified: file.lastModified });
  } catch {
    return file;
  }
}
