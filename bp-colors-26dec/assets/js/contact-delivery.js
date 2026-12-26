// One sender per form retains the delivery ID if the visitor retries after a lost response.
(function () {
  'use strict';
  function createSender(){return async()=>false} function isReady(){return Promise.resolve(false)}
function readConsent(form) {
    var checkbox = form.querySelector('input[type="checkbox"][data-consent-version]');
    var label = form.querySelector('[data-consent-label]');
    if (!checkbox || !checkbox.checked || !checkbox.dataset.consentVersion || !label || !label.textContent.trim()) return null;
    return {
      version: checkbox.dataset.consentVersion,
      statement: label.textContent.trim() + ' Редакция ' + checkbox.dataset.consentVersion + '.'
    };
  }

  function openTelegramDraft(profileUrl, text) {
    // Open only a named recipient's chat. Never use Telegram's generic "share" chooser.
    if (!/^https:\/\/t\.me\/[a-z][a-z0-9_]{3,31}\/?$/i.test(profileUrl) ||
        /\/(?:share|proxy|login|socks)\/?$/i.test(profileUrl) || !text) return false;
    // With noopener a null return value is normal. Report only the request, never delivery.
    try {
      window.open(profileUrl.replace(/\/$/, '') + '?text=' + encodeURIComponent(text), '_blank', 'noopener,noreferrer');
      return true;
    } catch {
      return false;
    }
  }

  window.BPContact = { createSender: createSender, isReady: isReady, readConsent: readConsent, openTelegramDraft: openTelegramDraft };
})();
