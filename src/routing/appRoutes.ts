import type { TabId } from '@/layout/navigation'

export const TAB_PATHS: Record<TabId, string> = {
  dashboard: '/',
  customers: '/customers',
  pipeline: '/opportunities',
  competitive: '/competitive',
  coach: '/coach',
  weekly: '/weekly',
  aihub: '/aihub',
}

export function tabFromPath(pathname: string): TabId {
  if (pathname.startsWith('/opportunities')) return 'pipeline'
  const match = Object.entries(TAB_PATHS).find(([, path]) => path !== '/' && pathname.startsWith(path))
  return (match?.[0] as TabId | undefined) ?? 'dashboard'
}
