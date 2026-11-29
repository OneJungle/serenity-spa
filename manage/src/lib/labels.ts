export const ROLE_LABEL = {
  admin: '管理員',
  therapist: '師傅',
  receptionist: '接待',
} as const

export const STATUS_LABEL = {
  pending: '待確認',
  confirmed: '已確認',
  completed: '已完成',
  cancelled: '已取消',
} as const

export const DEMO_ACCOUNTS = [
  ['管理員', 'admin@one-j.example', 'OneJ-Admin-2026'],
  ['接待', 'reception@one-j.example', 'OneJ-Desk-2026'],
  ['師傅（以 Kai 為例）', 'kai@one-j.example', 'OneJ-Staff-2026'],
] as const
