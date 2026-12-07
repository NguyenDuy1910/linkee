/** Draws `file` into a canvas at most `edge` px on its longest side (white under transparency). Browser only. */
async function draw(file: File, edge: number): Promise<HTMLCanvasElement> {
  const bitmap = await createImageBitmap(file);
  const k = Math.min(1, edge / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * k));
  canvas.height = Math.max(1, Math.round(bitmap.height * k));
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("No canvas");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas;
}

async function toJpeg(canvas: HTMLCanvasElement): Promise<Blob> {
  const { promise, resolve } = Promise.withResolvers<Blob | null>();
  canvas.toBlob(resolve, "image/jpeg", 0.85);
  const blob = await promise;
  if (!blob) throw new Error("Couldn't encode the photo");
  return blob;
}

/** Image file → ≤400px (longest side) JPEG blob, for the profile photo and offer images (then uploaded with `uploadMedia`). Browser only. */
export async function resizeImage(file: File): Promise<Blob> {
  return toJpeg(await draw(file, 400));
}

/**
 * Image file → ≤1600px JPEG blob for Background › Image, plus the photo's dominant color (#rrggbb):
 * the average of the photo shrunk to 8×8, which the page uses as its base color.
 */
export async function prepareBackgroundImage(file: File): Promise<{ blob: Blob; color: string }> {
  const canvas = await draw(file, 1600);
  const small = document.createElement("canvas");
  small.width = small.height = 8;
  const ctx = small.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("No canvas");
  ctx.drawImage(canvas, 0, 0, 8, 8);
  const { data } = ctx.getImageData(0, 0, 8, 8);
  const sum = [0, 0, 0];
  for (let i = 0; i < data.length; i += 4) for (let c = 0; c < 3; c++) sum[c] += data[i + c];
  const color = `#${sum.map((s) => Math.round(s / 64).toString(16).padStart(2, "0")).join("")}`;
  return { blob: await toJpeg(canvas), color };
}
