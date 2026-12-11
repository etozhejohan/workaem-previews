const site = new URL(import.meta.url);
export const STUDIO_ORIGIN = ['vasetskaya.ru', 'www.vasetskaya.ru'].includes(site.hostname) ? site.origin : '';
export const API_ORIGIN = STUDIO_ORIGIN || 'https://marina-vasetskaya-studio.jeff932389.chatgpt.site';
