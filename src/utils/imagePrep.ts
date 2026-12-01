export interface PreparedImagePayload {
  mimeType: string;
  data: string; // raw base64 without data: prefix
  previewUrl: string; // data URL for UI thumbnail preview only (never persisted to storage)
  name: string;
  width: number;
  height: number;
}

const ACCEPTED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_DIMENSION = 1600;

export function isAcceptedImageFile(file: File): boolean {
  if (ACCEPTED_MIME_TYPES.has(file.type)) return true;
  const lower = file.name.toLowerCase();
  return lower.endsWith('.jpg') || lower.endsWith('.jpeg') || lower.endsWith('.png') || lower.endsWith('.webp');
}

export async function prepareImageForChat(file: File): Promise<PreparedImagePayload> {
  if (!isAcceptedImageFile(file)) {
    throw new Error('Please choose a JPEG, PNG, or WebP image.');
  }

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Could not read the selected image file.'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('The selected file does not appear to be a valid image.'));
    el.src = dataUrl;
  });

  let { naturalWidth: width, naturalHeight: height } = img;
  if (!width || !height) {
    throw new Error('Could not determine image dimensions.');
  }

  // Scale down proportionally if longest side exceeds 1600px
  const longest = Math.max(width, height);
  if (longest > MAX_DIMENSION) {
    const scale = MAX_DIMENSION / longest;
    width = Math.max(1, Math.round(width * scale));
    height = Math.max(1, Math.round(height * scale));
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not initialize image canvas.');
  }

  // White fill behind transparent PNG/WebP so handwritten ink stays high-contrast on JPEG
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(img, 0, 0, width, height);

  // Compress as JPEG (0.85 quality) for crisp handwriting/text and small payload size
  const outputMime = file.type === 'image/webp' ? 'image/webp' : 'image/jpeg';
  let compressedDataUrl = canvas.toDataURL(outputMime, 0.85);

  // Fallback to JPEG if browser does not support WebP canvas encoding
  if (!compressedDataUrl.startsWith(`data:${outputMime}`)) {
    compressedDataUrl = canvas.toDataURL('image/jpeg', 0.85);
  }

  // If still large (> 4MB base64), compress slightly harder
  if (compressedDataUrl.length > 4 * 1024 * 1024) {
    compressedDataUrl = canvas.toDataURL('image/jpeg', 0.72);
  }

  const mimeMatch = compressedDataUrl.match(/^data:([^;]+);base64,/);
  const finalMime = mimeMatch?.[1] || 'image/jpeg';
  const rawBase64 = compressedDataUrl.replace(/^data:[^;]+;base64,/, '');

  return {
    mimeType: finalMime,
    data: rawBase64,
    previewUrl: compressedDataUrl,
    name: file.name || 'photo.jpg',
    width,
    height,
  };
}
