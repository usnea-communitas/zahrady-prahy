/** A picture of the model as it stands on the stage, made in the browser. */
import type { Sky } from './ModelStage';

type Words = { title: string; place: string; note: string; credit: string };

/** Draws sky, model and caption on one card and gives it as a JPEG. */
export async function postcard(
  model: HTMLCanvasElement,
  sky: Sky,
  words: Words,
): Promise<Blob | null> {
  const scale = Math.min(2, Math.max(1, 1600 / model.width));
  const width = Math.round(model.width * scale);
  const height = Math.round(model.height * scale);
  const margin = Math.round(Math.min(width, height) * 0.035);
  const band = Math.round(Math.min(width, height) * 0.15);
  const card = document.createElement('canvas');
  card.width = width + margin * 2;
  card.height = height + margin + band;
  const pen = card.getContext('2d');
  if (!pen) return null;
  pen.fillStyle = '#faf8f3';
  pen.fillRect(0, 0, card.width, card.height);
  const air = pen.createLinearGradient(0, margin, 0, margin + height);
  air.addColorStop(0, sky.top);
  air.addColorStop(0.34, sky.horizon);
  air.addColorStop(0.78, sky.table);
  pen.fillStyle = air;
  pen.fillRect(margin, margin, width, height);
  // taken at once: the scene clears its canvas after the frame
  pen.imageSmoothingQuality = 'high';
  pen.drawImage(model, margin, margin, width, height);

  const font = (name: string) =>
    getComputedStyle(document.documentElement).getPropertyValue(name).trim() ||
    'serif';
  const room = card.width - margin * 2;
  const write = (
    text: string,
    size: number,
    family: string,
    y: number,
    color: string,
  ) => {
    pen.fillStyle = color;
    pen.font = `400 ${size}px ${family}`;
    const wide = pen.measureText(text).width;
    if (wide > room) pen.font = `400 ${(size * room) / wide}px ${family}`;
    pen.fillText(text, margin, y);
  };
  const top = margin + height;
  await document.fonts.ready;
  write(
    words.place || words.title,
    band * 0.36,
    font('--font-pplxserif'),
    top + band * 0.46,
    '#271a00',
  );
  write(
    [words.place && words.title, words.note, words.credit]
      .filter(Boolean)
      .join(' · '),
    band * 0.145,
    font('--font-pplxsans'),
    top + band * 0.75,
    '#595855',
  );
  return new Promise((resolve) => {
    card.toBlob(resolve, 'image/jpeg', 0.9);
  });
}

/** Hands the picture to the visitor: the share sheet of a phone, or a file. */
export async function handOver(blob: Blob, name: string) {
  const file = new File([blob], name, { type: blob.type });
  if (
    window.matchMedia('(pointer: coarse)').matches &&
    navigator.canShare?.({ files: [file] })
  ) {
    try {
      await navigator.share({ files: [file] });
      return;
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return;
    }
  }
  const address = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = address;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(address), 10_000);
}
