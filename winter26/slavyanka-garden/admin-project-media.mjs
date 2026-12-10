export const projectFormats = 'image/jpeg,image/png,image/webp,video/mp4,video/webm';
const formats = new Set(projectFormats.split(','));
const contentKeys = new Map();

export function frameCaption(file, position) {
  const stem = file.name.replace(/\.[^.]+$/u, '').replace(/[_-]+/gu, ' ').replace(/\s+/gu, ' ').trim();
  if (!stem || /^(?:(?:img|dsc|pic|vid|mov|pxl)\s*)?\d[\d\s.()]*$/iu.test(stem)) {
    return (file.type.startsWith('video/') ? 'Видео ' : 'Фото ') + position;
  }
  return stem[0].toLocaleUpperCase('ru') + stem.slice(1);
}

// Keep retries idempotent inside the editing session without publishing file fingerprints.
async function fileKey(file) {
  if (!formats.has(file.type)) throw new Error('Поддерживаются JPG, PNG, WebP, MP4 и WebM.');
  const max = file.type.startsWith('video/') ? 64 : 12;
  if (!file.size || file.size > max * 1024 * 1024) throw new Error('Размер файла должен быть от 1 байта до ' + max + ' МиБ.');
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', await file.arrayBuffer()));
  return Array.from(hash, byte => byte.toString(16).padStart(2,'0')).join('');
}

export async function uploadProjectFrames(frames, files, {upload, progress, onAdded}) {
  const present = new Set(frames.map(frame => contentKeys.get(frame.src)).filter(Boolean));
  const result = {added:0, skipped:0, errors:[], interrupted:null};
  for (const [index,file] of files.entries()) {
    progress('Файл ' + (index + 1) + ' из ' + files.length + ' · ' + file.name);
    if (result.interrupted) {
      result.errors.push({name:file.name, message:'Войдите снова и повторите загрузку.'});
      continue;
    }
    try {
      const signature = await fileKey(file);
      if (present.has(signature)) { result.skipped++; continue; }
      if (frames.length >= 500) throw new Error('Проект уже содержит 500 кадров.');
      const src = await upload(file);
      const caption = frameCaption(file,frames.length + 1);
      frames.push({src, kind:file.type.startsWith('video/') ? 'video' : 'auto', caption, alt:''});
      contentKeys.set(src,signature);
      present.add(signature);
      result.added++;
      onAdded();
    } catch (error) {
      result.errors.push({name:file.name, message:error?.message || 'Загрузка не удалась.'});
      if (error?.status === 401) result.interrupted = error;
    }
  }
  return result;
}
