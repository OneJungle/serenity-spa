const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

type BookingRow = {
  id: string
  confirm_token: string
  staff_name: string
  date: string
  start_time: string
  duration: number
  name: string
  email: string
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, 'Content-Type': 'application/json' },
  })
}

function siteUrl() {
  return (Deno.env.get('SITE_URL') || 'http://localhost:5173').replace(/\/$/, '')
}

function escapeHtml(value: string) {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}

function clientIp(req: Request) {
  const forwarded = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim()
  return forwarded || req.headers.get('cf-connecting-ip') || req.headers.get('x-real-ip') || '127.0.0.1'
}

async function rpc(name: string, args: Record<string, unknown>) {
  const url = Deno.env.get('SUPABASE_URL')
  const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  if (!url || !key) throw new Error('email not configured')
  const response = await fetch(`${url.replace(/\/$/, '')}/rest/v1/rpc/${name}`, {
    method: 'POST',
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(args),
  })
  const text = await response.text()
  const payload = text ? JSON.parse(text) as { message?: string } | string | boolean | null : null
  if (!response.ok) {
    const message = payload && typeof payload === 'object' && 'message' in payload ? payload.message : ''
    throw new Error(message || 'invalid booking')
  }
  return payload
}

async function verifyTurnstile(token: string, ip: string) {
  const secret = Deno.env.get('TURNSTILE_SECRET_KEY')
  if (!secret) return false
  const body = new URLSearchParams({ secret, response: token })
  if (ip) body.set('remoteip', ip)
  const response = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
  })
  const result = await response.json() as { success?: boolean }
  return result.success === true
}

function emailHtml(booking: BookingRow, locale: string) {
  const zh = locale.toLowerCase().startsWith('zh')
  const confirm = `${siteUrl()}/booking/confirm/${booking.confirm_token}?lang=${encodeURIComponent(locale)}`
  const cancel = `${siteUrl()}/booking/cancel/${booking.confirm_token}?lang=${encodeURIComponent(locale)}`
  const name = escapeHtml(booking.name)
  const staff = escapeHtml(booking.staff_name)
  const title = zh ? '請確認你的預約' : 'Confirm your booking'
  const intro = zh
    ? `${name}，你的時段已暫時保留 24 小時。請按下面的按鈕確認，未確認會自動取消。`
    : `${name}, this time is held for 24 hours. Confirm below, or it will be cancelled automatically.`
  const confirmLabel = zh ? '確認預約' : 'Confirm booking'
  const cancelLabel = zh ? '取消這次預約' : 'Cancel this booking'
  const details = zh
    ? `${escapeHtml(booking.date)} ${escapeHtml(booking.start_time)} · ${staff} · ${booking.duration} 分鐘`
    : `${escapeHtml(booking.date)} ${escapeHtml(booking.start_time)} · ${staff} · ${booking.duration} min`
  return `<!doctype html>
<html><body style="margin:0;background:#FAF9F6;color:#2D2D2D;font-family:Georgia,serif;">
  <div style="max-width:520px;margin:0 auto;padding:40px 24px;">
    <p style="letter-spacing:.22em;text-transform:uppercase;font-size:12px;color:#7C9A82;">One J Spa</p>
    <h1 style="font-weight:500;font-size:32px;">${title}</h1>
    <p style="line-height:1.6;">${intro}</p>
    <p style="padding:16px 18px;background:#fff;border:1px solid #E7F0E9;">${details}</p>
    <p><a href="${confirm}" style="display:inline-block;background:#3E5C48;color:#fff;text-decoration:none;padding:12px 22px;border-radius:999px;">${confirmLabel}</a></p>
    <p style="margin-top:28px;font-size:14px;"><a href="${cancel}" style="color:#3E5C48;">${cancelLabel}</a></p>
  </div>
</body></html>`
}

async function sendEmail(booking: BookingRow, locale: string) {
  const apiKey = Deno.env.get('RESEND_API_KEY')
  const from = Deno.env.get('RESEND_FROM')
  if (!apiKey || !from) return false
  const zh = locale.toLowerCase().startsWith('zh')
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from,
      to: [booking.email],
      subject: zh ? 'One J Spa｜請確認你的預約' : 'One J Spa | Confirm your booking',
      html: emailHtml(booking, locale),
    }),
  })
  return response.ok
}

const GLYPHS: Record<string, string[]> = {
  '0': ['01110', '10001', '10011', '10101', '11001', '10001', '01110'],
  '1': ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
  '2': ['01110', '10001', '00001', '00010', '00100', '01000', '11111'],
  '3': ['11110', '00001', '00001', '01110', '00001', '00001', '11110'],
  '4': ['00010', '00110', '01010', '10010', '11111', '00010', '00010'],
  '5': ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
  '6': ['00110', '01000', '10000', '11110', '10001', '10001', '01110'],
  '7': ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
  '8': ['01110', '10001', '10001', '01110', '10001', '10001', '01110'],
  '9': ['01110', '10001', '10001', '01111', '00001', '00010', '01100'],
  '+': ['00000', '00100', '00100', '11111', '00100', '00100', '00000'],
  '=': ['00000', '00000', '11111', '00000', '11111', '00000', '00000'],
  '?': ['01110', '10001', '00001', '00010', '00100', '00000', '00100'],
}

function rand(max: number) {
  const buf = new Uint32Array(1)
  crypto.getRandomValues(buf)
  return buf[0] % max
}

function puzzleSvg(left: number, right: number) {
  const text = `${left} + ${right} = ?`
  const scale = 4
  const glyphW = 5 * scale
  const gap = 8
  let cursor = 18
  const glyphs = text.split('').filter((char) => char !== ' ').map((char) => {
    const x = cursor
    cursor += glyphW + gap
    return { char, x, rotate: rand(31) - 15, dy: rand(7) - 3 }
  })
  const width = cursor + 10
  const height = 78
  const dots = Array.from({ length: 36 }, () => {
    const x = rand(width)
    const y = rand(height)
    return `<circle cx="${x}" cy="${y}" r="${rand(2) + 0.4}" fill="#c4a574" opacity="0.35"/>`
  }).join('')
  const lines = Array.from({ length: 8 }, () => {
    const x1 = rand(width)
    const y1 = rand(height)
    const x2 = x1 + rand(30) - 10
    const y2 = y1 + rand(16) - 8
    return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#8d6b45" stroke-width="1" opacity="0.45"/>`
  }).join('')
  const shapes = glyphs.map(({ char, x, rotate, dy }) => {
    const rows = GLYPHS[char]
    if (!rows) return ''
    const rects = rows.flatMap((row, y) => row.split('').flatMap((bit, col) => (
      bit === '1' ? [`<rect x="${col * scale}" y="${y * scale}" width="${scale - 0.4}" height="${scale - 0.4}" fill="#f4efe6"/>`] : []
    ))).join('')
    return `<g transform="translate(${x} ${18 + dy}) rotate(${rotate} ${glyphW / 2} 14)">${rects}</g>`
  }).join('')
  const tilt = rand(9) - 4
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img">
  <rect width="100%" height="100%" fill="#24180f"/>
  <g transform="rotate(${tilt} ${width / 2} ${height / 2})">${dots}${lines}${shapes}</g>
</svg>`
}

async function issueChallenge(ip: string) {
  const left = rand(20) + 1
  const right = rand(20) + 1
  const id = await rpc('issue_booking_challenge', { p_answer: left + right, p_ip: ip })
  if (typeof id !== 'string') return json({ error: 'invalid booking' }, 500)
  const svg = puzzleSvg(left, right)
  return json({ id, image: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}` })
}

function challengeAnswer(value: unknown) {
  const text = String(value ?? '').trim()
  if (!/^\d{1,2}$/.test(text)) return -1
  return Number(text)
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (req.method !== 'POST') return json({ error: 'invalid booking' }, 405)

  const ip = clientIp(req)
  const input = await req.json().catch(() => null) as {
    purpose?: string
    name?: string
    phone?: string
    email?: string
    duration?: number
    staffId?: string
    date?: string
    startTime?: string
    notes?: string
    turnstileToken?: string
    locale?: string
    challengeId?: string
    answer?: string
  } | null

  if (input?.purpose === 'challenge') {
    try {
      return await issueChallenge(ip)
    } catch (error) {
      const message = error instanceof Error ? error.message : ''
      if (message.includes('rate limit')) return json({ error: 'rate limit' }, 429)
      return json({ error: 'invalid booking' }, 400)
    }
  }

  const accepted = await rpc('consume_booking_challenge', {
    p_id: input?.challengeId ?? null,
    p_answer: challengeAnswer(input?.answer),
  }).catch(() => false)
  if (!input || accepted !== true) return json({ error: 'wrong answer' }, 400)

  try {
    await rpc('note_booking_attempt', { p_ip: ip })
  } catch (error) {
    const message = error instanceof Error ? error.message : ''
    if (message.includes('rate limit')) return json({ error: 'rate limit' }, 429)
    return json({ error: 'invalid booking' }, 400)
  }

  const turnstileSecret = Deno.env.get('TURNSTILE_SECRET_KEY')
  if (turnstileSecret && (!input?.turnstileToken || !(await verifyTurnstile(input.turnstileToken, ip)))) {
    return json({ error: 'turnstile' }, 400)
  }

  let created: BookingRow
  try {
    created = await rpc('website_create_booking', {
      p_guest_name: input.name ?? '',
      p_guest_phone: input.phone ?? '',
      p_guest_email: input.email ?? '',
      p_duration: input.duration ?? 0,
      p_staff: input.staffId ?? null,
      p_day: input.date ?? null,
      p_start_time: input.startTime ?? '',
      p_notes: input.notes ?? '',
    }) as BookingRow
  } catch (error) {
    const message = error instanceof Error ? error.message : 'invalid booking'
    const known = ['email limit', 'slot taken', 'invalid booking', 'invalid email']
    const errorCode = known.find((item) => message.includes(item)) ?? 'invalid booking'
    const status = errorCode === 'email limit' ? 429 : errorCode === 'slot taken' ? 409 : 400
    return json({ error: errorCode }, status)
  }

  const locale = input.locale || 'zh-HK'
  const sent = await sendEmail(created, locale)
  const devLinks = Deno.env.get('BOOKING_DEV_LINKS') === 'true'
  if (!sent && !devLinks) {
    await rpc('website_discard_booking', { p_id: created.id }).catch(() => undefined)
    return json({ error: 'email not configured' }, 503)
  }

  return json({
    id: created.id,
    staff_name: created.staff_name,
    date: created.date,
    start_time: created.start_time,
    duration: created.duration,
    name: created.name,
    email: created.email,
    confirmUrl: devLinks ? `${siteUrl()}/booking/confirm/${created.confirm_token}?lang=${encodeURIComponent(locale)}` : undefined,
  })
})
