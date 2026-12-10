export function isVideoFrame(frame) {
  if (frame?.kind === 'video') return true;
  if (typeof Blob !== 'undefined' && frame?.src instanceof Blob && frame.src.type.startsWith('video/')) return true;
  const src = typeof frame?.src === 'string' ? frame.src.trim() : '';
  return /^data:video\//i.test(src) || /\.(?:mp4|webm)$/i.test(src.split(/[?#]/, 1)[0]);
}

export function projectHasVideo(project) {
  return Array.isArray(project?.frames) && project.frames.some(frame => frame?.src && isVideoFrame(frame));
}

export function projectImages(project) {
  const frames = Array.isArray(project?.frames) ? project.frames : [];
  const clips = new Set(frames.filter(isVideoFrame).map(frame => typeof frame.src === 'string' ? frame.src.trim() : frame.src));
  const seen = new Set();
  const images = [];
  const cover = { src: project?.cover, alt: project?.coverAlt };
  for (const frame of [cover, ...frames]) {
    const src = typeof frame?.src === 'string' ? frame.src.trim() : '';
    if (!src || seen.has(src) || clips.has(src) || isVideoFrame(frame)) continue;
    seen.add(src);
    images.push({ src, alt: frame.alt || frame.caption || '' });
  }
  return images;
}
