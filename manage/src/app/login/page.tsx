import { LoginForm } from './login-form'
import { Setup } from '@/components/setup'
import { supabaseEnv } from '@/lib/env'

export default function LoginPage() {
  if (!supabaseEnv()) return <Setup />
  return <LoginForm />
}
