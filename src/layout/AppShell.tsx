import type { CSSProperties, ReactNode } from 'react'
import { Menu, Moon, Sun, Zap } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { cn } from '@/lib/utils'
import { NAV_ITEMS, type TabId } from '@/layout/navigation'
import { TAB_PATHS } from '@/routing/appRoutes'

type AppShellProps = {
  activeTab: TabId
  theme: 'light' | 'dark'
  mobileNavOpen: boolean
  onMobileNavOpen: () => void
  onMobileNavClose: () => void
  onToggleTheme: () => void
  onQuickNote: () => void
  children: ReactNode
  overlays?: ReactNode
  className?: string
  style?: CSSProperties
  'data-qoder-id'?: string
  'data-qoder-source'?: string
}

export function AppShell({
  activeTab,
  theme,
  mobileNavOpen,
  onMobileNavOpen,
  onMobileNavClose,
  onToggleTheme,
  onQuickNote,
  children,
  overlays,
  className,
  style,
  'data-qoder-id': qoderId,
  'data-qoder-source': qoderSource,
}: AppShellProps) {
  const navigate = useNavigate()
  const moreActive = ['competitive', 'coach', 'weekly', 'aihub'].includes(activeTab)

  return (
    <div className={["app-layout", className].filter(Boolean).join(" ")} data-component="AppShell" style={style} data-qoder-id={qoderId} data-qoder-source={qoderSource}>
      <div className="mobile-header" data-qoder-id="qel-mobile-header-7733e646" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-mobile-header-7733e646&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;App&quot;,&quot;elementRole&quot;:&quot;mobile-header&quot;,&quot;loc&quot;:{&quot;line&quot;:59,&quot;column&quot;:7}}">
        <button className="mobile-hamburger" onClick={onMobileNavOpen} aria-label="打开导航" aria-expanded={mobileNavOpen} aria-controls="app-sidebar" data-qoder-id="qel-mobile-hamburger-873bae8b" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-mobile-hamburger-873bae8b&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;App&quot;,&quot;elementRole&quot;:&quot;mobile-hamburger&quot;,&quot;loc&quot;:{&quot;line&quot;:60,&quot;column&quot;:9}}">
          <Menu size={20} data-qoder-id="qel-menu-a285b646" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-menu-a285b646&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;App&quot;,&quot;elementRole&quot;:&quot;menu&quot;,&quot;loc&quot;:{&quot;line&quot;:61,&quot;column&quot;:11}}" />
        </button>
        <span className="mobile-header-title" data-qoder-id="qel-mobile-header-title-4ee34c40" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-mobile-header-title-4ee34c40&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;App&quot;,&quot;elementRole&quot;:&quot;mobile-header-title&quot;,&quot;loc&quot;:{&quot;line&quot;:63,&quot;column&quot;:9}}">Sales CRM</span>
        <button className="mobile-hamburger" onClick={onToggleTheme} aria-label={theme === 'dark' ? '切换到浅色模式' : '切换到深色模式'} data-qoder-id="qel-mobile-hamburger-883bb01e" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-mobile-hamburger-883bb01e&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;App&quot;,&quot;elementRole&quot;:&quot;mobile-hamburger&quot;,&quot;loc&quot;:{&quot;line&quot;:64,&quot;column&quot;:9}}">
          {theme === 'dark' ? <Sun size={18} data-qoder-id="qel-sun-c0e79fab" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-sun-c0e79fab&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;App&quot;,&quot;elementRole&quot;:&quot;sun&quot;,&quot;loc&quot;:{&quot;line&quot;:65,&quot;column&quot;:31}}" /> : <Moon size={18} data-qoder-id="qel-moon-c59d75ca" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-moon-c59d75ca&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;App&quot;,&quot;elementRole&quot;:&quot;moon&quot;,&quot;loc&quot;:{&quot;line&quot;:65,&quot;column&quot;:51}}" />}
        </button>
      </div>

      {mobileNavOpen && <div className="drawer-overlay" onClick={onMobileNavClose} data-qoder-id="qel-drawer-overlay-3e8a618e" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-drawer-overlay-3e8a618e&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;App&quot;,&quot;elementRole&quot;:&quot;drawer-overlay&quot;,&quot;loc&quot;:{&quot;line&quot;:70,&quot;column&quot;:21}}" />}

      <aside id="app-sidebar" className={cn('sidebar', mobileNavOpen && 'drawer-open')} data-component="Sidebar" data-qoder-id="qel-sidebar-9297e275" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-sidebar-9297e275&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;App&quot;,&quot;elementRole&quot;:&quot;sidebar&quot;,&quot;loc&quot;:{&quot;line&quot;:57,&quot;column&quot;:7}}">
        <div className="sidebar-brand" data-qoder-id="qel-sidebar-brand-6028b41a" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-sidebar-brand-6028b41a&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;App&quot;,&quot;elementRole&quot;:&quot;sidebar-brand&quot;,&quot;loc&quot;:{&quot;line&quot;:58,&quot;column&quot;:9}}">
          <div className="sidebar-brand-title" data-qoder-id="qel-sidebar-brand-title-337a837c" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-sidebar-brand-title-337a837c&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;App&quot;,&quot;elementRole&quot;:&quot;sidebar-brand-title&quot;,&quot;loc&quot;:{&quot;line&quot;:59,&quot;column&quot;:11}}">Sales CRM</div>
          <div className="sidebar-brand-sub" data-qoder-id="qel-sidebar-brand-sub-721b69b1" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-sidebar-brand-sub-721b69b1&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;App&quot;,&quot;elementRole&quot;:&quot;sidebar-brand-sub&quot;,&quot;loc&quot;:{&quot;line&quot;:60,&quot;column&quot;:11}}">OEM 南京区域 · FY26</div>
        </div>

        <div className="sidebar-section" data-qoder-id="qel-sidebar-section-5285a2e1" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-sidebar-section-5285a2e1&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;App&quot;,&quot;elementRole&quot;:&quot;sidebar-section&quot;,&quot;loc&quot;:{&quot;line&quot;:63,&quot;column&quot;:9}}">
          <div className="sidebar-section-label" data-qoder-id="qel-sidebar-section-label-32c2e865" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-sidebar-section-label-32c2e865&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;App&quot;,&quot;elementRole&quot;:&quot;sidebar-section-label&quot;,&quot;loc&quot;:{&quot;line&quot;:64,&quot;column&quot;:11}}">导航</div>
          {NAV_ITEMS.map(item => (
            <button key={item.id} className={cn('sidebar-item', activeTab === item.id && 'active')} onClick={() => { navigate(TAB_PATHS[item.id]); onMobileNavClose() }} data-qoder-id="qel-button-e144d554" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-button-e144d554&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;App&quot;,&quot;elementRole&quot;:&quot;button&quot;,&quot;loc&quot;:{&quot;line&quot;:66,&quot;column&quot;:13}}">
              {item.icon}
              <span data-qoder-id="qel-span-4a02c36d" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-span-4a02c36d&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;App&quot;,&quot;elementRole&quot;:&quot;span&quot;,&quot;loc&quot;:{&quot;line&quot;:72,&quot;column&quot;:15}}">{item.label}</span>
            </button>
          ))}
        </div>

        <div className="sidebar-footer" data-qoder-id="qel-sidebar-footer-202f9bc1" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-sidebar-footer-202f9bc1&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;App&quot;,&quot;elementRole&quot;:&quot;sidebar-footer&quot;,&quot;loc&quot;:{&quot;line&quot;:77,&quot;column&quot;:9}}">
          <button className="sidebar-item" onClick={onQuickNote} data-qoder-id="qel-sidebar-item-dab28eeb" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-sidebar-item-dab28eeb&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;App&quot;,&quot;elementRole&quot;:&quot;sidebar-item&quot;,&quot;loc&quot;:{&quot;line&quot;:78,&quot;column&quot;:11}}">
            <Zap size={18} data-qoder-id="qel-zap-2547267c" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-zap-2547267c&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;App&quot;,&quot;elementRole&quot;:&quot;zap&quot;,&quot;loc&quot;:{&quot;line&quot;:79,&quot;column&quot;:13}}" />
            <span data-qoder-id="qel-span-b1fb1860" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-span-b1fb1860&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;App&quot;,&quot;elementRole&quot;:&quot;span&quot;,&quot;loc&quot;:{&quot;line&quot;:80,&quot;column&quot;:13}}">速记</span>
          </button>
          <button className="sidebar-item" onClick={onToggleTheme} data-qoder-id="qel-sidebar-item-64ab1964" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-sidebar-item-64ab1964&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;App&quot;,&quot;elementRole&quot;:&quot;sidebar-item&quot;,&quot;loc&quot;:{&quot;line&quot;:86,&quot;column&quot;:11}}">
            {theme === 'dark' ? <Sun size={18} data-qoder-id="qel-sun-afe0c923" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-sun-afe0c923&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;App&quot;,&quot;elementRole&quot;:&quot;sun&quot;,&quot;loc&quot;:{&quot;line&quot;:87,&quot;column&quot;:33}}" /> : <Moon size={18} data-qoder-id="qel-moon-42a07928" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-moon-42a07928&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;App&quot;,&quot;elementRole&quot;:&quot;moon&quot;,&quot;loc&quot;:{&quot;line&quot;:87,&quot;column&quot;:53}}" />}
            <span data-qoder-id="qel-span-b8fb2365" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-span-b8fb2365&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;App&quot;,&quot;elementRole&quot;:&quot;span&quot;,&quot;loc&quot;:{&quot;line&quot;:88,&quot;column&quot;:13}}">{theme === 'dark' ? '浅色模式' : '深色模式'}</span>
          </button>
        </div>
      </aside>

      <div className="main-content" data-component="MainContent" data-qoder-id="qel-maincontent-be46cf2f" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-maincontent-be46cf2f&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;App&quot;,&quot;elementRole&quot;:&quot;maincontent&quot;,&quot;loc&quot;:{&quot;line&quot;:94,&quot;column&quot;:7}}">
        {children}
      </div>

      {overlays}

      <nav className="bottom-tabs" data-qoder-id="qel-bottom-tabs-3cd06e47" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-bottom-tabs-3cd06e47&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;App&quot;,&quot;elementRole&quot;:&quot;bottom-tabs&quot;,&quot;loc&quot;:{&quot;line&quot;:134,&quot;column&quot;:7}}">
        {NAV_ITEMS.slice(0, 3).map(item => (
          <button key={item.id} className={cn('bottom-tab-item', activeTab === item.id && 'active')} onClick={() => { navigate(TAB_PATHS[item.id]); onMobileNavClose() }} data-qoder-id="qel-button-594c4e01" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-button-594c4e01&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;App&quot;,&quot;elementRole&quot;:&quot;button&quot;,&quot;loc&quot;:{&quot;line&quot;:136,&quot;column&quot;:11}}">
            {item.icon}
            <span data-qoder-id="qel-span-bc0c713f" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-span-bc0c713f&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;App&quot;,&quot;elementRole&quot;:&quot;span&quot;,&quot;loc&quot;:{&quot;line&quot;:142,&quot;column&quot;:13}}">{item.label}</span>
          </button>
        ))}
        <button className={cn('bottom-tab-item', moreActive && 'active')} onClick={onMobileNavOpen} data-qoder-id="qel-button-554e864c" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-button-554e864c&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;App&quot;,&quot;elementRole&quot;:&quot;button&quot;,&quot;loc&quot;:{&quot;line&quot;:145,&quot;column&quot;:9}}">
          <Menu size={18} data-qoder-id="qel-menu-398f9e57" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-menu-398f9e57&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;App&quot;,&quot;elementRole&quot;:&quot;menu&quot;,&quot;loc&quot;:{&quot;line&quot;:149,&quot;column&quot;:11}}" />
          <span data-qoder-id="qel-span-bd0c72d2" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-span-bd0c72d2&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;App&quot;,&quot;elementRole&quot;:&quot;span&quot;,&quot;loc&quot;:{&quot;line&quot;:150,&quot;column&quot;:11}}">更多</span>
        </button>
      </nav>
    </div>
  )
}
