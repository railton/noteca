import { allowedImage } from "./markdown";
import { clipboardImage } from "../../repositories/local";
import { getMessages } from "../../i18n";
import { useWorkspace } from "../../stores/workspace";

const ALLOWED_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/jpg",
  "image/webp",
  "image/gif",
]);
export const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
const MAX_DATA_URL_LENGTH = Math.ceil(MAX_IMAGE_BYTES / 3) * 4 + 32;
const MAX_EDGE_PX = 1920;

const msg = () => getMessages(useWorkspace.getState().prefs.language);

export function clipboardImages(data: DataTransfer | null | undefined): File[] {
  if (!data) return [];
  const fromItems: File[] = [];
  if (data.items) {
    for (const item of Array.from(data.items)) {
      if (item.kind === "file" && item.type.startsWith("image/")) {
        const file = item.getAsFile();
        if (file) fromItems.push(file);
      }
    }
  }
  if (fromItems.length) return fromItems;
  if (data.files) {
    return Array.from(data.files).filter((file) =>
      file.type.startsWith("image/"),
    );
  }
  return [];
}

export function imageAlt(file: Pick<File, "name">): string {
  const stem = (file.name ?? "")
    .replace(/\.[^.]+$/, "")
    .replace(/[\r\n[\]]+/g, " ")
    .trim();
  if (!stem || /^image$/i.test(stem)) return msg().pastedImageAlt;
  return stem.slice(0, 80);
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") resolve(reader.result);
      else reject(new Error(msg().imageReadError));
    };
    reader.onerror = () => reject(new Error(msg().imageReadError));
    reader.readAsDataURL(blob);
  });
}

function optimizeDataUrl(rawUrl: string, mime: string): Promise<string> {
  if (
    mime === "image/gif" ||
    typeof document === "undefined" ||
    typeof Image === "undefined" ||
    (typeof navigator !== "undefined" && /jsdom/i.test(navigator.userAgent))
  ) {
    return Promise.resolve(rawUrl);
  }
  return new Promise((resolve) => {
    let settled = false;
    const finish = (url: string) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(url);
    };
    const timer = setTimeout(() => finish(rawUrl), 1500);
    const img = new Image();
    img.onload = () => {
      try {
        const w = img.naturalWidth;
        const h = img.naturalHeight;
        if (!w || !h) {
          finish(rawUrl);
          return;
        }
        const scale = Math.min(1, MAX_EDGE_PX / Math.max(w, h));
        const targetW = Math.max(1, Math.round(w * scale));
        const targetH = Math.max(1, Math.round(h * scale));
        const canvas = document.createElement("canvas");
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          finish(rawUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, targetW, targetH);
        const webp = canvas.toDataURL("image/webp", 0.9);
        const png = canvas.toDataURL("image/png");
        const candidates = [webp, png].filter(allowedImage);
        if (scale < 1 && candidates.length) {
          candidates.sort((a, b) => a.length - b.length);
          finish(candidates[0]);
          return;
        }
        const smaller = candidates
          .filter((url) => url.length < rawUrl.length)
          .sort((a, b) => a.length - b.length)[0];
        finish(smaller ?? rawUrl);
      } catch {
        finish(rawUrl);
      }
    };
    img.onerror = () => finish(rawUrl);
    img.src = rawUrl;
  });
}

export async function readImageDataUrl(file: Blob): Promise<string> {
  const t = msg();
  const mime = file.type.toLowerCase();
  if (!ALLOWED_TYPES.has(mime)) {
    throw new Error(t.imageUnsupportedFormat);
  }
  if (file.size === 0) {
    throw new Error(t.imageEmpty);
  }
  if (file.size > MAX_IMAGE_BYTES) {
    throw new Error(t.imageTooLargeRaw);
  }
  const rawUrl = await blobToDataUrl(file);
  if (!allowedImage(rawUrl)) {
    throw new Error(t.imageInvalidFormat);
  }
  const finalUrl = await optimizeDataUrl(rawUrl, mime);
  if (!allowedImage(finalUrl)) {
    throw new Error(t.imageInvalidFormat);
  }
  if (finalUrl.length > MAX_DATA_URL_LENGTH) {
    throw new Error(t.imageTooLargeRaw);
  }
  return finalUrl;
}

export async function readNativeClipboardImage(): Promise<string | null> {
  const rawUrl = await clipboardImage();
  if (!rawUrl) return null;
  return optimizeNativeImage(rawUrl);
}
export async function optimizeNativeImage(rawUrl: string) {
  const t = msg();
  if (!allowedImage(rawUrl)) {
    throw new Error(t.imageUnsupportedFormat);
  }
  const mime = rawUrl.slice(5, rawUrl.indexOf(";")).toLowerCase();
  const finalUrl = await optimizeDataUrl(rawUrl, mime);
  if (!allowedImage(finalUrl)) {
    throw new Error(t.imageInvalidFormat);
  }
  if (finalUrl.length > MAX_DATA_URL_LENGTH) {
    throw new Error(t.imageTooLargeRaw);
  }
  return finalUrl;
}
