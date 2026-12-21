/* ==========================================================================
   lib/photo-resize.js: shrink a photo from the library before saving it
   --------------------------------------------------------------------------
   Phone photos are often 12–48 megapixels and several MB. The wall screen
   needs far less, so each photo is redrawn on a canvas:
     photo:     longest edge ≤ PHOTOS.maxEdge (1920px), JPEG at PHOTOS.quality
     thumbnail: longest edge ≤ THUMB_EDGE, JPEG, for the Photos grid
   Photos already smaller than that keep their size (they're never enlarged).

   The image is read through an <img>, which applies the camera's EXIF
   rotation, so sideways phone photos come out the right way up.

   One photo is decoded at a time, and every image, canvas and object URL
   is released before the next, so even a big batch doesn't pile up memory.

   Reads/writes: nothing.  Depends on: lib/settings.js (PHOTOS).
   ========================================================================== */

import { PHOTOS } from './settings.js';

const THUMB_EDGE = 480;
const THUMB_QUALITY = 0.8;

/** File → { blob, thumb, width, height }. Throws if the browser can't read it. */
export async function resizePhoto(file) {
  const url = URL.createObjectURL(file);
  const img = new Image();
  try {
    img.src = url;
    await img.decode();               // throws for files the browser can't read (e.g. some HEIC)
    const { naturalWidth: w, naturalHeight: h } = img;
    if (!w || !h) throw new Error('empty image');

    const photo = await drawScaled(img, w, h, PHOTOS.maxEdge, PHOTOS.quality);
    const thumb = await drawScaled(img, w, h, THUMB_EDGE, THUMB_QUALITY);
    return { blob: photo.blob, thumb: thumb.blob, width: photo.width, height: photo.height };
  } finally {
    img.removeAttribute('src');       // drop the full-size decoded image
    URL.revokeObjectURL(url);
  }
}

async function drawScaled(img, w, h, maxEdge, quality) {
  const scale = Math.min(1, maxEdge / Math.max(w, h));
  const width = Math.round(w * scale);
  const height = Math.round(h * scale);

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, width, height);

  try {
    const blob = await new Promise((resolve, reject) => {
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('could not encode'))), 'image/jpeg', quality);
    });
    return { blob, width, height };
  } finally {
    canvas.width = 0;                 // Safari keeps canvas memory until it's shrunk
    canvas.height = 0;
  }
}
