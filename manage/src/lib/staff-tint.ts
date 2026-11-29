const TINTS = ['#F4C7D4', '#C9D8F8', '#F6D7A8', '#D5E8C8', '#E4D4F5', '#F8D2C4', '#CDE8E4', '#F3E3B8', '#D7D6F2']

export function staffTint(id: string): string {
  if (id.startsWith('a0000000-0000-4000-8000-00000000000')) {
    const index = Number(id.slice(-1))
    if (index >= 1 && index <= TINTS.length) return TINTS[index - 1]
  }
  let hash = 0
  for (const char of id) hash = (hash * 33 + char.charCodeAt(0)) >>> 0
  return TINTS[hash % TINTS.length]
}
