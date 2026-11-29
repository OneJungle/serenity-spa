Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('method not allowed', { status: 405 })

  const url = Deno.env.get('SUPABASE_URL')
  const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  const cronSecret = Deno.env.get('CRON_SECRET')
  const auth = req.headers.get('authorization') || ''
  const allowed = auth === `Bearer ${key}` || (cronSecret && auth === `Bearer ${cronSecret}`)
  if (!url || !key || !allowed) return new Response('unauthorized', { status: 401 })

  const response = await fetch(`${url.replace(/\/$/, '')}/rest/v1/rpc/expire_unconfirmed_bookings`, {
    method: 'POST',
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
    },
    body: '{}',
  })
  const text = await response.text()
  return new Response(text || '0', { status: response.status, headers: { 'Content-Type': 'application/json' } })
})