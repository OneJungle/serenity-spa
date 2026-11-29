import Link from 'next/link'
import { signOut } from '@/app/actions'
import { ROLE_LABEL } from '@/lib/labels'
import type { Profile } from '@/lib/types'

export function Shell({
  email,
  profile,
  preview = false,
  wide = false,
  children,
}: {
  email: string
  profile: Profile | null
  preview?: boolean
  wide?: boolean
  children: React.ReactNode
}) {
  const desk = profile?.role === 'admin' || profile?.role === 'receptionist'
  const frame = wide ? 'max-w-[96rem]' : 'max-w-6xl'

  return (
    <div className="min-h-screen">
      <header className="border-b border-black/5 bg-paper/90">
        <div className={`mx-auto flex ${frame} flex-wrap items-center gap-x-6 gap-y-3 px-6 py-4`}>
          <Link href="/" className="mr-auto" aria-label="返回日曆">
            <img src="/logo.png" alt="One J Spa" className="h-8 w-auto" />
          </Link>
          {preview ? (
            <span className="text-xs text-bronze-300">預覽模式 · 未連接資料庫</span>
          ) : (
            <div className="text-right text-sm">
              <p>{profile ? ROLE_LABEL[profile.role] : '未授權'}</p>
              <p className="text-xs text-ash">{profile?.display_name || email}</p>
            </div>
          )}
          {!preview && profile ? (
            <nav className="flex flex-wrap gap-2">
              <Link className="btn" href={desk ? '/?view=month' : '/roster'}>
                {desk ? '月曆' : '更表'}
              </Link>
              {desk ? (
                <>
                  <Link className="btn" href="/bookings/new">
                    新預約
                  </Link>
                  <Link className="btn" href="/time-off">
                    放假
                  </Link>
                  {profile?.role === 'admin' ? (
                    <Link className="btn" href="/reports">
                      報表
                    </Link>
                  ) : null}
                </>
              ) : null}
            </nav>
          ) : null}
          {preview ? (
            <Link className="btn" href="/login">
              設定登入
            </Link>
          ) : (
            <form action={signOut}>
              <button className="btn" type="submit">
                登出
              </button>
            </form>
          )}
        </div>
      </header>
      <div className={`mx-auto ${frame} px-6 py-6`}>{children}</div>
    </div>
  )
}
