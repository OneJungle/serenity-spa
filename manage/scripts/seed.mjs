import { existsSync, readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createClient } from '@supabase/supabase-js'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')

function loadEnv(file) {
  if (!existsSync(file)) return
  for (const line of readFileSync(file, 'utf8').split(/\r?\n/)) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#')) continue
    const eq = trimmed.indexOf('=')
    if (eq < 0) continue
    const key = trimmed.slice(0, eq).trim()
    let value = trimmed.slice(eq + 1).trim()
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1)
    }
    if (!process.env[key]) process.env[key] = value
  }
}

loadEnv(resolve(root, '.env.local'))
loadEnv(resolve(root, '.env'))

const url = process.env.NEXT_PUBLIC_SUPABASE_URL
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
if (!url || !serviceKey) {
  console.error('Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in manage/.env.local')
  process.exit(1)
}

const supabase = createClient(url, serviceKey, {
  auth: { autoRefreshToken: false, persistSession: false },
})

// Demo accounts get ONE password that you provide at run time. Nothing is hard-coded here: this
// repository is public, so any password committed to it must be treated as leaked.
const SEED_PASSWORD = process.env.SEED_PASSWORD ?? ''
if (SEED_PASSWORD.length < 12) {
  console.error('Set SEED_PASSWORD (at least 12 characters) in the environment. There is no default password.')
  process.exit(1)
}
// This script CREATES demo accounts and RESETS the password of any that already exist, so make
// the operator name the project it is about to change.
const targetHost = new URL(url).host
if (process.env.SEED_CONFIRM_HOST !== targetHost) {
  console.error(`This script creates demo accounts and resets their passwords on ${targetHost}.`)
  console.error(`If that is the project you mean to seed, run again with SEED_CONFIRM_HOST=${targetHost}`)
  process.exit(1)
}
const USERS = [
  { email: 'admin@one-j.example', password: SEED_PASSWORD, role: 'admin', display: '管理員', staffId: null },
  { email: 'reception@one-j.example', password: SEED_PASSWORD, role: 'receptionist', display: '接待', staffId: null },
  { email: 'kai@one-j.example', password: SEED_PASSWORD, role: 'therapist', display: 'Kai 師傅', staffId: 'a0000000-0000-4000-8000-000000000001' },
  { email: 'leo@one-j.example', password: SEED_PASSWORD, role: 'therapist', display: 'Leo 師傅', staffId: 'a0000000-0000-4000-8000-000000000002' },
  { email: 'ren@one-j.example', password: SEED_PASSWORD, role: 'therapist', display: 'Ren 師傅', staffId: 'a0000000-0000-4000-8000-000000000003' },
  { email: 'marcus@one-j.example', password: SEED_PASSWORD, role: 'therapist', display: 'Marcus 師傅', staffId: 'a0000000-0000-4000-8000-000000000004' },
  { email: 'ethan@one-j.example', password: SEED_PASSWORD, role: 'therapist', display: 'Ethan 師傅', staffId: 'a0000000-0000-4000-8000-000000000005' },
  { email: 'noah@one-j.example', password: SEED_PASSWORD, role: 'therapist', display: 'Noah 師傅', staffId: 'a0000000-0000-4000-8000-000000000006' },
  { email: 'adrian@one-j.example', password: SEED_PASSWORD, role: 'therapist', display: 'Adrian 師傅', staffId: 'a0000000-0000-4000-8000-000000000007' },
  { email: 'owen@one-j.example', password: SEED_PASSWORD, role: 'therapist', display: 'Owen 師傅', staffId: 'a0000000-0000-4000-8000-000000000008' },
  { email: 'felix@one-j.example', password: SEED_PASSWORD, role: 'therapist', display: 'Felix 師傅', staffId: 'a0000000-0000-4000-8000-000000000009' },
]

function hktParts(date) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Hong_Kong',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    weekday: 'short',
  }).formatToParts(date)
  const get = (type) => parts.find((part) => part.type === type)?.value
  const weekday = { Sun: 'sun', Mon: 'mon', Tue: 'tue', Wed: 'wed', Thu: 'thu', Fri: 'fri', Sat: 'sat' }[get('weekday')]
  return { date: `${get('year')}-${get('month')}-${get('day')}`, weekday }
}

function covers(schedule, start, end) {
  const startParts = hktParts(start)
  const endParts = hktParts(end)
  if (startParts.date !== endParts.date) return false
  const shift = schedule?.[startParts.weekday]
  if (!shift?.start || !shift?.end) return false
  const minutes = (value) => {
    const clock = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Hong_Kong',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    }).format(value)
    const [h, m] = clock.split(':').map(Number)
    return h * 60 + m
  }
  const [sh, sm] = shift.start.split(':').map(Number)
  const [eh, em] = shift.end.split(':').map(Number)
  return minutes(start) >= sh * 60 + sm && minutes(end) <= eh * 60 + em
}

async function listUsers() {
  const users = []
  let page = 1
  for (;;) {
    const { data, error } = await supabase.auth.admin.listUsers({ page, perPage: 200 })
    if (error) throw error
    users.push(...data.users)
    if (data.users.length < 200) break
    page += 1
  }
  return users
}

async function ensureUser(existing, account) {
  const found = existing.find((user) => user.email === account.email)
  if (!found) {
    const { data, error } = await supabase.auth.admin.createUser({
      email: account.email,
      password: account.password,
      email_confirm: true,
    })
    if (error) throw error
    return data.user
  }
  const { data, error } = await supabase.auth.admin.updateUserById(found.id, {
    password: account.password,
    email_confirm: true,
  })
  if (error) throw error
  return data.user
}

async function sampleBookings(adminId) {
  const { count, error: countError } = await supabase.from('bookings').select('id', { count: 'exact', head: true })
  if (countError) throw countError
  if ((count ?? 0) > 0) return

  const { data: staff, error } = await supabase.from('staff').select('id, name, weekly_schedule')
  if (error) throw error
  const { data: links, error: linkError } = await supabase.from('staff_services').select('staff_id, service_id')
  if (linkError) throw linkError
  const { data: services, error: serviceError } = await supabase.from('services').select('id, duration_minutes')
  if (serviceError) throw serviceError

  const today = hktParts(new Date()).date
  const plans = [
    ['陳先生', '91230001', '14:00', 60, 'confirmed'],
    ['林先生', '91230002', '16:30', 90, 'pending'],
  ]
  const taken = []

  for (const [guest, phone, time, duration, status] of plans) {
    const service = services.find((item) => item.duration_minutes === duration)
    if (!service) continue
    const start = new Date(`${today}T${time}:00+08:00`)
    const end = new Date(start.getTime() + duration * 60 * 1000)
    const member = staff.find((person) => {
      const can = links.some((link) => link.staff_id === person.id && link.service_id === service.id)
      if (!can || !covers(person.weekly_schedule, start, end)) return false
      return !taken.some((item) => item.staffId === person.id && start < item.end && item.start < end)
    })
    if (!member) continue
    const { error: insertError } = await supabase.from('bookings').insert({
      guest_name: guest,
      guest_phone: phone,
      service_id: service.id,
      staff_id: member.id,
      starts_at: start.toISOString(),
      ends_at: end.toISOString(),
      status,
      auto_assigned: false,
      created_by: adminId,
    })
    if (insertError) {
      console.warn('sample booking skipped:', insertError.message)
      continue
    }
    taken.push({ staffId: member.id, start, end })
  }
}

const { count, error: staffCountError } = await supabase.from('staff').select('id', { count: 'exact', head: true })
if (staffCountError) {
  console.error(staffCountError.message)
  process.exit(1)
}
if (!count) {
  console.error('No staff rows. Run manage/supabase/seed.sql in the Supabase SQL editor first.')
  process.exit(1)
}

const existing = await listUsers()
let adminId = null
for (const account of USERS) {
  const user = await ensureUser(existing, account)
  if (account.role === 'admin') adminId = user.id
  const { error } = await supabase.from('profiles').upsert({
    id: user.id,
    role: account.role,
    staff_id: account.staffId,
    display_name: account.display,
  })
  if (error) {
    console.error(`profile ${account.email}:`, error.message)
    process.exit(1)
  }
  console.log(`${account.role.padEnd(12)} ${account.email}`)
}

if (adminId) await sampleBookings(adminId)
console.log('Done. The demo accounts use the password from SEED_PASSWORD.')
