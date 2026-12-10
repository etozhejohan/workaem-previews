const reservedPaths = new Set([
  'addlist', 'addstickers', 'addtheme', 'bg', 'boost', 'confirmphone', 'contact', 'giftcode',
  'invoice', 'iv', 'joinchat', 'login', 'm', 'nft', 'proxy', 'resolve', 's', 'setlanguage',
  'share', 'socks', 'web', 'addemoji',
]);

export function telegramProfile(value) {
  if (typeof value !== 'string' || !value.trim()) return '';
  try {
    const url = new URL(value.trim());
    if (url.protocol !== 'https:' || !['t.me', 'telegram.me'].includes(url.hostname)
        || url.port || url.username || url.password) return '';
    const handle = url.pathname.match(/^\/([a-z][a-z0-9_]{0,31})\/?$/i)?.[1];
    if (!handle || reservedPaths.has(handle.toLowerCase())) return '';
    return 'https://t.me/' + handle;
  } catch {
    return '';
  }
}
