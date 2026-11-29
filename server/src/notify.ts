import type { Booking } from './db.js';

function buildMessage(booking: Booking): string {
  const master =
    booking.master_name_zh || booking.master_name_en || `#${booking.master_id ?? '—'}`;
  return [
    '【One J Spa 新預約】',
    `編號：${booking.ref}`,
    `師傅：${master}`,
    `日期：${booking.date}`,
    `時間：${booking.start_time}`,
    `時長：${booking.duration} 分鐘`,
    `客人：${booking.name}`,
    `電話：${booking.phone}`,
    booking.notes ? `備註：${booking.notes}` : null,
  ]
    .filter(Boolean)
    .join('\n');
}

/** CallMeBot — free WhatsApp notify (activate once: https://www.callmebot.com/blog/free-api-whatsapp-messages/) */
async function sendViaCallMeBot(text: string): Promise<boolean> {
  const phone = (process.env.WHATSAPP_NOTIFY_PHONE || '85293502200').replace(/\D/g, '');
  const apikey = process.env.CALLMEBOT_APIKEY?.trim();
  if (!apikey) return false;

  const url = new URL('https://api.callmebot.com/whatsapp.php');
  url.searchParams.set('phone', phone);
  url.searchParams.set('text', text);
  url.searchParams.set('apikey', apikey);

  const res = await fetch(url.toString());
  if (!res.ok) {
    console.error('[whatsapp] CallMeBot failed:', res.status, await res.text().catch(() => ''));
    return false;
  }
  return true;
}

/** Official WhatsApp Cloud API (Meta Business) */
async function sendViaCloudApi(text: string): Promise<boolean> {
  const token = process.env.WHATSAPP_CLOUD_TOKEN?.trim();
  const phoneId = process.env.WHATSAPP_CLOUD_PHONE_NUMBER_ID?.trim();
  const to = (process.env.WHATSAPP_NOTIFY_PHONE || '85293502200').replace(/\D/g, '');
  if (!token || !phoneId) return false;

  const res = await fetch(`https://graph.facebook.com/v21.0/${phoneId}/messages`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      messaging_product: 'whatsapp',
      to,
      type: 'text',
      text: { body: text },
    }),
  });

  if (!res.ok) {
    console.error('[whatsapp] Cloud API failed:', res.status, await res.text().catch(() => ''));
    return false;
  }
  return true;
}

/**
 * Fire-and-forget WhatsApp alert to the shop when a booking is created.
 * Configure either CALLMEBOT_APIKEY or WHATSAPP_CLOUD_TOKEN + WHATSAPP_CLOUD_PHONE_NUMBER_ID.
 */
export function notifyBookingWhatsApp(booking: Booking): void {
  const text = buildMessage(booking);
  void (async () => {
    try {
      const cloud = await sendViaCloudApi(text);
      if (cloud) {
        console.log('[whatsapp] notified via Cloud API');
        return;
      }
      const bot = await sendViaCallMeBot(text);
      if (bot) {
        console.log('[whatsapp] notified via CallMeBot');
        return;
      }
      console.warn(
        '[whatsapp] skipped — set CALLMEBOT_APIKEY or WHATSAPP_CLOUD_TOKEN in server/.env',
      );
    } catch (err) {
      console.error('[whatsapp] notify error', err);
    }
  })();
}
