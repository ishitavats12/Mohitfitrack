'use strict';
// WhatsApp notification helper.
// If WA_TOKEN + WA_PHONE_ID are set, sends via WhatsApp Cloud API (real automatic delivery).
// Otherwise, returns a wa.me link the trainer must tap manually — never claims automatic delivery.

async function sendWhatsApp(toMobileE164, text) {
  const token = process.env.WA_TOKEN;
  const phoneId = process.env.WA_PHONE_ID;
  if (token && phoneId) {
    try {
      const resp = await fetch(`https://graph.facebook.com/v20.0/${phoneId}/messages`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          to: toMobileE164,
          type: 'text',
          text: { body: text }
        })
      });
      if (resp.ok) return { delivered: true, method: 'api' };
      return { delivered: false, method: 'api_failed', status: resp.status };
    } catch (e) {
      return { delivered: false, method: 'api_error', error: String(e) };
    }
  }
  return { delivered: false, method: 'not_configured' };
}

function waLink(mobileDigitsOnly, text) {
  return `https://wa.me/${mobileDigitsOnly}?text=${encodeURIComponent(text)}`;
}

module.exports = { sendWhatsApp, waLink };
