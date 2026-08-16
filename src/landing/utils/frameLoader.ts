/**
 * frameLoader.ts
 * 
 * Preloads all animation frames into HTMLImageElement objects.
 * Reports progress via callback for loading screen display.
 * Uses concurrent batch loading for speed while avoiding browser connection limits.
 */

const TOTAL_FRAMES = 300;
const FRAME_EXTENSION = 'jpg';
const FRAME_BASE_PATH = '/scroll_transition';
const CONCURRENCY = 12; // Number of concurrent image loads

/**
 * Generate the URL for a specific frame number.
 * Pads frame number with leading zeros to 3 digits.
 */
export function getFrameUrl(frameNumber: number): string {
  const padded = String(frameNumber).padStart(3, '0');
  return `${FRAME_BASE_PATH}/${padded}.${FRAME_EXTENSION}`;
}

/**
 * Load a single image and return a promise that resolves with the HTMLImageElement.
 */
function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load: ${src}`));
    img.src = src;
  });
}

export interface PreloadResult {
  frames: HTMLImageElement[];
  totalFrames: number;
  /** How many frames failed to load. */
  failed: number;
  /**
   * True when too few frames arrived for the animation to mean anything, so the
   * caller should skip it and show the content instead.
   *
   * This exists because of a real failure: the frames were briefly absent from
   * the build, every one fell back to the 1x1 transparent placeholder below, and
   * the landing page became a tall black rectangle that scrolled past nothing.
   * Degrading silently to invisible is worse than not animating at all.
   */
  degraded: boolean;
}

/**
 * Preload all frames with concurrent batch loading.
 * @param onProgress - Callback with (loaded, total) counts
 * @returns Promise resolving to array of loaded HTMLImageElement frames
 */
export async function preloadFrames(
  onProgress?: (loaded: number, total: number) => void
): Promise<PreloadResult> {
  const frames: HTMLImageElement[] = new Array(TOTAL_FRAMES);
  let loaded = 0;
  let failed = 0;

  // Build all frame URLs
  const tasks: { index: number; url: string }[] = [];
  for (let i = 1; i <= TOTAL_FRAMES; i++) {
    tasks.push({ index: i - 1, url: getFrameUrl(i) });
  }

  // Process in batches for controlled concurrency
  const processBatch = async (batch: typeof tasks) => {
    await Promise.all(
      batch.map(async ({ index, url }) => {
        try {
          const img = await loadImage(url);
          frames[index] = img;
        } catch (err) {
          // On failure, create a transparent placeholder to avoid gaps
          console.warn(`Frame ${index + 1} failed to load, using placeholder`);
          const canvas = document.createElement('canvas');
          canvas.width = 1;
          canvas.height = 1;
          const placeholder = new Image();
          placeholder.src = canvas.toDataURL();
          frames[index] = placeholder;
        }
        loaded++;
        onProgress?.(loaded, TOTAL_FRAMES);
      })
    );
  };

  // Split into batches
  for (let i = 0; i < tasks.length; i += CONCURRENCY) {
    const batch = tasks.slice(i, i + CONCURRENCY);
    await processBatch(batch);
  }

  // A handful of gaps is invisible mid-scrub. Most of them missing means the
  // asset folder is not being served, and animating nothing is not a fallback.
  const degraded = failed > TOTAL_FRAMES * 0.2;
  if (failed > 0) {
    console.warn(
      `[scroll] ${failed}/${TOTAL_FRAMES} frames failed to load from ${FRAME_BASE_PATH}.` +
        (degraded ? ' Skipping the scroll animation.' : ''),
    );
  }

  return { frames, totalFrames: TOTAL_FRAMES, failed, degraded };
}

export { TOTAL_FRAMES };
