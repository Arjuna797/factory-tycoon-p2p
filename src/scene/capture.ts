/** The scene registers a function that renders one frame and returns a small JPEG data URL for save thumbnails. */
let captureFn: (() => string | undefined) | null = null;
export const setCapture = (fn: typeof captureFn) => {
  captureFn = fn;
};
export const captureThumbnail = (): string | undefined => {
  try {
    return captureFn?.() ?? undefined;
  } catch {
    return undefined;
  }
};
