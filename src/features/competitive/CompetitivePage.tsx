import { Swords } from 'lucide-react'
import type { Customer } from '@/lib/api'
import { COMPETITOR_INTEL } from '@/lib/data'
import { DataState, EmptyState } from '@/components/common/AppStates'
import { fmtK } from '@/lib/utils'
/* ═══════════════════════ PAGE 4: COMPETITIVE ═══════════════════ */
export function CompetitivePage({ customers, custLoading, custError, onRetry }: {
  customers: Customer[]; custLoading: boolean; custError: string | null; onRetry: () => void;
}) {
  const activeCusts = customers.filter(c => !c.isGroup && c.comp)
  const compMap = new Map<string, typeof activeCusts>()
  activeCusts.forEach(c => {
    const existing = compMap.get(c.comp!) || []
    existing.push(c)
    compMap.set(c.comp!, existing)
  })

  return (
    <>
      <div className="page-header" data-qoder-id="qel-page-header-01a22de7" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-page-header-01a22de7&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CompetitivePage&quot;,&quot;elementRole&quot;:&quot;page-header&quot;,&quot;loc&quot;:{&quot;line&quot;:758,&quot;column&quot;:7}}">
        <h1 className="page-title" data-qoder-id="qel-page-title-93d00b77" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-page-title-93d00b77&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CompetitivePage&quot;,&quot;elementRole&quot;:&quot;page-title&quot;,&quot;loc&quot;:{&quot;line&quot;:759,&quot;column&quot;:9}}">竞品分析</h1>
        <p className="page-subtitle" data-qoder-id="qel-page-subtitle-0fa09f33" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-page-subtitle-0fa09f33&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CompetitivePage&quot;,&quot;elementRole&quot;:&quot;page-subtitle&quot;,&quot;loc&quot;:{&quot;line&quot;:760,&quot;column&quot;:9}}">{compMap.size} 个主要竞争对手 · {activeCusts.length} 个客户存在竞品</p>
      </div>
      <DataState loading={custLoading} error={custError} onRetry={onRetry} data-qoder-id="qel-datastate-066713b0" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-datastate-066713b0&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CompetitivePage&quot;,&quot;elementRole&quot;:&quot;datastate&quot;,&quot;loc&quot;:{&quot;line&quot;:1299,&quot;column&quot;:7}}">
      {activeCusts.length === 0 ? (
        <EmptyState icon={<Swords size={20} />} message="暂无竞品数据" hint="客户档案中设置竞品信息后将在此显示竞品分析"  data-qoder-id="qel-emptystate-9f3a7d55" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-emptystate-9f3a7d55&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CompetitivePage&quot;,&quot;elementRole&quot;:&quot;emptystate&quot;,&quot;loc&quot;:{&quot;line&quot;:1301,&quot;column&quot;:9}}"/>
      ) : (
      <div className="page-body" data-qoder-id="qel-page-body-681feb9f" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-page-body-681feb9f&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CompetitivePage&quot;,&quot;elementRole&quot;:&quot;page-body&quot;,&quot;loc&quot;:{&quot;line&quot;:1303,&quot;column&quot;:7}}">
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))', gap: 16, marginBottom: 32 }} data-qoder-id="qel-div-55d51347" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-55d51347&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CompetitivePage&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:553,&quot;column&quot;:9}}">
          {COMPETITOR_INTEL.map(comp => (
            <div key={comp.name} className="card" data-qoder-id="qel-card-f862f391" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-card-f862f391&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CompetitivePage&quot;,&quot;elementRole&quot;:&quot;card&quot;,&quot;loc&quot;:{&quot;line&quot;:555,&quot;column&quot;:13}}">
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }} data-qoder-id="qel-div-57d5166d" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-57d5166d&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CompetitivePage&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:556,&quot;column&quot;:15}}">
                <div style={{ width: 36, height: 36, borderRadius: 'var(--radius-sm)', background: 'var(--accent-bg)', display: 'flex', alignItems: 'center', justifyContent: 'center' }} data-qoder-id="qel-div-56d514da" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-56d514da&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CompetitivePage&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:557,&quot;column&quot;:17}}">
                  <Swords size={16} style={{ color: 'var(--accent)' }}  data-qoder-id="qel-swords-91f8ff9f" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-swords-91f8ff9f&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CompetitivePage&quot;,&quot;elementRole&quot;:&quot;swords&quot;,&quot;loc&quot;:{&quot;line&quot;:558,&quot;column&quot;:19}}"/>
                </div>
                <span style={{ fontSize: 15, fontWeight: 600 }} data-qoder-id="qel-span-daede204" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-span-daede204&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CompetitivePage&quot;,&quot;elementRole&quot;:&quot;span&quot;,&quot;loc&quot;:{&quot;line&quot;:560,&quot;column&quot;:17}}">{comp.name}</span>
              </div>
              <p style={{ fontSize: 13, color: 'var(--fg-secondary)', lineHeight: 1.6, margin: 0 }} data-qoder-id="qel-p-e069c155" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-p-e069c155&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CompetitivePage&quot;,&quot;elementRole&quot;:&quot;p&quot;,&quot;loc&quot;:{&quot;line&quot;:562,&quot;column&quot;:15}}">{comp.desc}</p>
            </div>
          ))}
        </div>

        {/* Customer-level competition */}
        <div className="card" data-qoder-id="qel-card-fa62f6b7" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-card-fa62f6b7&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CompetitivePage&quot;,&quot;elementRole&quot;:&quot;card&quot;,&quot;loc&quot;:{&quot;line&quot;:568,&quot;column&quot;:9}}">
          <div style={{ fontSize: 15, fontWeight: 600, marginBottom: 16 }} data-qoder-id="qel-div-4dd506af" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-4dd506af&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CompetitivePage&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:569,&quot;column&quot;:11}}">客户竞品分布</div>
          <table className="data-table" data-qoder-id="qel-data-table-92ac429f" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-data-table-92ac429f&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CompetitivePage&quot;,&quot;elementRole&quot;:&quot;data-table&quot;,&quot;loc&quot;:{&quot;line&quot;:570,&quot;column&quot;:11}}">
            <thead data-qoder-id="qel-thead-6fad7a56" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-thead-6fad7a56&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CompetitivePage&quot;,&quot;elementRole&quot;:&quot;thead&quot;,&quot;loc&quot;:{&quot;line&quot;:571,&quot;column&quot;:13}}">
              <tr data-qoder-id="qel-tr-09f3549d" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-tr-09f3549d&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CompetitivePage&quot;,&quot;elementRole&quot;:&quot;tr&quot;,&quot;loc&quot;:{&quot;line&quot;:572,&quot;column&quot;:15}}">
                <th data-qoder-id="qel-th-eb10f5fc" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-th-eb10f5fc&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CompetitivePage&quot;,&quot;elementRole&quot;:&quot;th&quot;,&quot;loc&quot;:{&quot;line&quot;:573,&quot;column&quot;:17}}">客户</th>
                <th data-qoder-id="qel-th-ec10f78f" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-th-ec10f78f&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CompetitivePage&quot;,&quot;elementRole&quot;:&quot;th&quot;,&quot;loc&quot;:{&quot;line&quot;:574,&quot;column&quot;:17}}">竞争对手</th>
                <th data-qoder-id="qel-th-e910f2d6" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-th-e910f2d6&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CompetitivePage&quot;,&quot;elementRole&quot;:&quot;th&quot;,&quot;loc&quot;:{&quot;line&quot;:575,&quot;column&quot;:17}}">行业</th>
                <th data-qoder-id="qel-th-ea10f469" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-th-ea10f469&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CompetitivePage&quot;,&quot;elementRole&quot;:&quot;th&quot;,&quot;loc&quot;:{&quot;line&quot;:576,&quot;column&quot;:17}}">CY YTD</th>
              </tr>
            </thead>
            <tbody data-qoder-id="qel-tbody-b9fc36e8" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-tbody-b9fc36e8&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CompetitivePage&quot;,&quot;elementRole&quot;:&quot;tbody&quot;,&quot;loc&quot;:{&quot;line&quot;:579,&quot;column&quot;:13}}">
              {activeCusts.sort((a, b) => (b.salesData?.CY_YTD || 0) - (a.salesData?.CY_YTD || 0)).map(c => (
                <tr key={c.id} data-qoder-id="qel-tr-03f34b2b" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-tr-03f34b2b&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CompetitivePage&quot;,&quot;elementRole&quot;:&quot;tr&quot;,&quot;loc&quot;:{&quot;line&quot;:581,&quot;column&quot;:17}}">
                  <td data-qoder-id="qel-td-3eaf6dc2" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-td-3eaf6dc2&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CompetitivePage&quot;,&quot;elementRole&quot;:&quot;td&quot;,&quot;loc&quot;:{&quot;line&quot;:582,&quot;column&quot;:19}}">{c.name}</td>
                  <td data-qoder-id="qel-td-3faf6f55" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-td-3faf6f55&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CompetitivePage&quot;,&quot;elementRole&quot;:&quot;td&quot;,&quot;loc&quot;:{&quot;line&quot;:583,&quot;column&quot;:19}}"><span className="badge badge-orange" data-qoder-id="qel-badge-13749c24" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-badge-13749c24&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CompetitivePage&quot;,&quot;elementRole&quot;:&quot;badge&quot;,&quot;loc&quot;:{&quot;line&quot;:583,&quot;column&quot;:23}}">{c.comp}</span></td>
                  <td style={{ color: 'var(--fg-tertiary)' }} data-qoder-id="qel-td-bfac673e" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-td-bfac673e&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CompetitivePage&quot;,&quot;elementRole&quot;:&quot;td&quot;,&quot;loc&quot;:{&quot;line&quot;:584,&quot;column&quot;:19}}">{c.industry}</td>
                  <td data-qoder-id="qel-td-beac65ab" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-td-beac65ab&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CompetitivePage&quot;,&quot;elementRole&quot;:&quot;td&quot;,&quot;loc&quot;:{&quot;line&quot;:585,&quot;column&quot;:19}}">{fmtK(c.salesData?.CY_YTD || 0)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      )}
      </DataState>
    </>
  )
}


