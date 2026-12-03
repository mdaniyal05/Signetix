export function drawDownscaledFrame(
  video: HTMLVideoElement,
  canvas: HTMLCanvasElement,
  maxWidth: number,
): boolean {
  const { videoWidth, videoHeight } = video;
  if (video.readyState < 2 || videoWidth === 0 || videoHeight === 0) {
    return false;
  }

  const scale = Math.min(1, maxWidth / videoWidth);
  const width = Math.round(videoWidth * scale);
  const height = Math.round(videoHeight * scale);
  if (canvas.width !== width) canvas.width = width;
  if (canvas.height !== height) canvas.height = height;

  const context = canvas.getContext("2d");
  if (!context) return false;
  context.drawImage(video, 0, 0, width, height);
  return true;
}
