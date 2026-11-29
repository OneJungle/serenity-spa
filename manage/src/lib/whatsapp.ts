import { formatHktTime, formatWhen, hkd } from './time'
import { normalizePhone } from './phone'

export type Notice = {
  shop: 'sent' | 'skipped' | 'failed'
  guest: 'sent' | 'skipped' | 'failed'
}

type Payload = {
  guestName: string
  guestPhone: string
  staffName: string
  serviceName: string
  price: number
  duration: number
  startsAt: string
  endsAt: string
  autoAssigned: boolean
}

function shopText(booking: Payload): string {
  return [
    '【One J Spa 預約已確認】',
    `客人：${booking.guestName}`,
    `電話：${booking.guestPhone}`,
    `師傅：${booking.staffName}${booking.autoAssigned ? '（系統分配）' : ''}`,
    `療程：${booking.serviceName}（${booking.duration}分鐘 · ${hkd(booking.price)}）`,
    `時間：${formatWhen(booking.startsAt)} – ${formatHktTime(booking.endsAt)}`,
  ].join('\n')
}

function guestText(booking: Payload): string {
  return [
    'One J Spa 已確認你的預約。',
    `師傅：${booking.staffName}`,
    `療程：${booking.serviceName}`,
    `時間：${formatWhen(booking.startsAt)}`,
    '地址：銅鑼灣軒尼詩道 金鵝商業中心8樓全層',
    '如需更改，請 WhatsApp 9350 2200。',
  ].join('\n')
}

async function postCloud(to: string, body: string): Promise<boolean> {
  const token = process.env.WHATSAPP_CLOUD_TOKEN?.trim()
  const phoneId = process.env.WHATSAPP_CLOUD_PHONE_NUMBER_ID?.trim()
  if (!token || !phoneId) return false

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
      text: { body },
    }),
    signal: AbortSignal.timeout(15000),
  })

  if (!res.ok) {
    console.error('[whatsapp] Cloud API failed', res.status, await res.text().catch(() => ''))
    return false
  }
  return true
}

async function postCallMeBot(body: string): Promise<boolean> {
  const apikey = process.env.CALLMEBOT_APIKEY?.trim()
  const phone = (process.env.WHATSAPP_NOTIFY_PHONE || '85293502200').replace(/\D/g, '')
  if (!apikey) return false

  const url = new URL('https://api.callmebot.com/whatsapp.php')
  url.searchParams.set('phone', phone)
  url.searchParams.set('text', body)
  url.searchParams.set('apikey', apikey)

  const res = await fetch(url, { signal: AbortSignal.timeout(15000) })
  if (!res.ok) {
    console.error('[whatsapp] CallMeBot failed', res.status, await res.text().catch(() => ''))
    return false
  }
  return true
}

async function sendTo(to: string, body: string, allowCallMeBot: boolean): Promise<'sent' | 'skipped' | 'failed'> {
  const hasCloud = Boolean(process.env.WHATSAPP_CLOUD_TOKEN?.trim() && process.env.WHATSAPP_CLOUD_PHONE_NUMBER_ID?.trim())
  const hasBot = Boolean(process.env.CALLMEBOT_APIKEY?.trim())
  if (!hasCloud && !(allowCallMeBot && hasBot)) return 'skipped'

  try {
    if (await postCloud(to, body)) return 'sent'
    if (allowCallMeBot && (await postCallMeBot(body))) return 'sent'
    if (!hasCloud && !(allowCallMeBot && hasBot)) return 'skipped'
    return 'failed'
  } catch (error) {
    console.error('[whatsapp] notify error', error)
    return 'failed'
  }
}

export async function notifyConfirmed(booking: Payload): Promise<Notice> {
  const shopTo = (process.env.WHATSAPP_NOTIFY_PHONE || '85293502200').replace(/\D/g, '')
  const shop = await sendTo(shopTo, shopText(booking), true)

  const guestTo = normalizePhone(booking.guestPhone)
  if (!guestTo || guestTo === shopTo) return { shop, guest: 'skipped' }
  if (!process.env.WHATSAPP_CLOUD_TOKEN?.trim()) return { shop, guest: 'skipped' }

  const guest = await sendTo(guestTo, guestText(booking), false)
  return { shop, guest }
}

export function noticeLabel(notice: Notice): string {
  if (notice.shop === 'skipped') return '尚未設定 WhatsApp，所以沒有送出通知。'
  if (notice.shop === 'failed') return 'WhatsApp 發送失敗。'
  if (notice.guest === 'sent') return '已發送 WhatsApp 給店舖和客人。'
  return '已發送 WhatsApp 給店舖。'
}
