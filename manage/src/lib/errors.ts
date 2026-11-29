export function humanError(message: string): string {
  const clash = message.match(/guest clash:\s*(.*)/i)
  if (clash) return `${clash[1].trim() || '這位師傅'} 呢個時段已經有客`
  const text = message.toLowerCase()
  if (text.includes('no therapist')) return '這段時間沒有可分配的師傅。'
  if (text.includes('not available')) return '這位師傅當時沒有空，或不在更表內。'
  if (text.includes('cannot perform')) return '這位師傅不做這項服務。'
  if (text.includes('past')) return '不能預約已經過去的時間。'
  if (text.includes('outside business')) return '預約必須落在 12:00–22:00。'
  if (text.includes('during this leave') || text.includes('has a booking')) return '這段放假與現有預約衝突。'
  if (text.includes('not allowed') || text.includes('42501') || text.includes('permission')) return '你沒有權限做這個操作。'
  if (text.includes('invalid guest')) return '請填寫客人姓名和電話。'
  if (text.includes('service not found')) return '找不到這項服務。'
  if (text.includes('overlap') || text.includes('exclusion') || text.includes('bookings_no_staff')) {
    return '時間衝突：這位師傅該時段已經有預約。'
  }
  if (text.includes('save_roster_week') || text.includes('review_roster_week') || text.includes('roster_weeks')) {
    return '資料庫還沒有更表審批功能。請在 Supabase 執行最新的 migration。'
  }
  if (text.includes('roster not found')) return '找不到這份更表。'
  if (text.includes('invalid roster decision')) return '無法處理這個審批。'
  if (text.includes('invalid roster')) return '更表格式不正確。'
  if (text.includes('past week')) return '過去的星期不能再改。'
  if (text.includes('week must start on monday')) return '更表必須由星期一開始。'
  if (text.includes('update_booking')) return '資料庫還沒有修改預約的功能。請在 Supabase 執行最新的 migration。'
  if (text.includes('move_booking')) return '資料庫還沒有移動預約的功能。請在 Supabase 執行最新的 migration。'
  if (text.includes('does not exist') || text.includes('schema cache')) {
    return '資料庫尚未建立。請先在 Supabase 執行 migration 和 seed.sql。'
  }
  if (text.includes('fetch') || text.includes('network') || text.includes('enotfound') || text.includes('api key')) {
    return '無法連接 Supabase，請檢查網址和 anon key。'
  }
  if (text.includes('only status')) return '預約建立後只能更改狀態。'
  if (text.includes('booking not found')) return '找不到這張預約。'
  if (text.includes('completed booking')) return '已完成的預約不能移動。'
  if (text.includes('cancelled booking')) return '已取消的預約不能移動。'
  return '操作失敗，請再試一次。'
}
