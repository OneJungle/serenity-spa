import { DEMO_ACCOUNTS } from '@/lib/labels'

export function Setup() {
  return (
    <main className="mx-auto flex min-h-screen max-w-xl flex-col justify-center px-6 py-16">
      <p className="text-4xl font-semibold tracking-tight text-sage">One J</p>
      <h1 className="mt-2 text-lg">連接 Supabase 之後就可以登入</h1>
      <ol className="mt-6 space-y-3 text-sm leading-6 text-cream-muted">
        <li>1. 在 Supabase 建立專案。</li>
        <li>2. SQL Editor 先執行 supabase/migrations/20261018000000_init.sql，再執行 supabase/seed.sql。</li>
        <li>3. 把 manage/.env.example 複製成 manage/.env.local，填上 Project URL、anon key，以及 seed 用的 service role key。</li>
        <li>4. 在 manage 目錄執行 npm run seed，建立三種角色的登入帳號。</li>
      </ol>
      <div className="mt-8 overflow-hidden rounded-xl border border-black/5 bg-white shadow-sm">
        {DEMO_ACCOUNTS.map(([role, email, password]) => (
          <p key={email} className="border-b border-ember-700 px-4 py-3 text-sm last:border-b-0">
            <span className="text-ash">{role}</span>
            <span className="mt-1 block text-cream">{email}</span>
            <span className="text-bronze-300">{password}</span>
          </p>
        ))}
      </div>
      <p className="mt-4 text-xs leading-5 text-ash">其餘師傅帳號是名字加 @one-j.example，密碼同為 OneJ-Staff-2026。正式使用前請改掉這些密碼。</p>
    </main>
  )
}
