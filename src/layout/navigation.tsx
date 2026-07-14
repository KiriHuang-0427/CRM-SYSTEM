import type { ReactNode } from 'react'
import { Bot, Brain, FileText, GitBranch, LayoutDashboard, Swords, Users } from 'lucide-react'

export type TabId = 'dashboard' | 'customers' | 'pipeline' | 'competitive' | 'coach' | 'weekly' | 'aihub'

export const NAV_ITEMS: { id: TabId; label: string; icon: ReactNode }[] = [
  { id: 'dashboard', label: '仪表盘', icon: <LayoutDashboard size={18} data-qoder-id="qel-layoutdashboard-2eed58a0" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-layoutdashboard-2eed58a0&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;Unknown&quot;,&quot;elementRole&quot;:&quot;layoutdashboard&quot;,&quot;loc&quot;:{&quot;line&quot;:24,&quot;column&quot;:42}}" /> },
  { id: 'customers', label: '客户管理', icon: <Users size={18} data-qoder-id="qel-users-3ac6a549" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-users-3ac6a549&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;Unknown&quot;,&quot;elementRole&quot;:&quot;users&quot;,&quot;loc&quot;:{&quot;line&quot;:25,&quot;column&quot;:43}}" /> },
  { id: 'pipeline', label: 'Pipeline 汇总', icon: <GitBranch size={18} data-qoder-id="qel-gitbranch-6c16aae6" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-gitbranch-6c16aae6&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;Unknown&quot;,&quot;elementRole&quot;:&quot;gitbranch&quot;,&quot;loc&quot;:{&quot;line&quot;:26,&quot;column&quot;:42}}" /> },
  { id: 'competitive', label: '竞品分析', icon: <Swords size={18} data-qoder-id="qel-swords-169f8ddf" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-swords-169f8ddf&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;Unknown&quot;,&quot;elementRole&quot;:&quot;swords&quot;,&quot;loc&quot;:{&quot;line&quot;:27,&quot;column&quot;:45}}" /> },
  { id: 'coach', label: 'AI 教练', icon: <Bot size={18} data-qoder-id="qel-bot-34694d61" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-bot-34694d61&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;Unknown&quot;,&quot;elementRole&quot;:&quot;bot&quot;,&quot;loc&quot;:{&quot;line&quot;:29,&quot;column&quot;:40}}" /> },
  { id: 'weekly', label: '周报', icon: <FileText size={18} data-qoder-id="qel-filetext-b5c82248" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-filetext-b5c82248&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;Unknown&quot;,&quot;elementRole&quot;:&quot;filetext&quot;,&quot;loc&quot;:{&quot;line&quot;:30,&quot;column&quot;:38}}" /> },
  { id: 'aihub', label: 'AI 中枢', icon: <Brain size={18} /> },
]
