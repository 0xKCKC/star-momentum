import { ChartLineUp, Code, GitFork, Lightning, Pulse, Sparkle, Timer } from '@phosphor-icons/react'

interface MethodologyProps {
  status: 'warmup' | 'live'
  historyDays: number
}

const factors = [
  { name: 'star 動能', weight: '26%', text: '24 小時與三日平均各半的每日新增 stars', icon: Lightning },
  { name: '持續動能', weight: '25%', text: '近七日新增 stars 和 forks，越近期比重越高，一半按體量校正', icon: Pulse },
  { name: '相對增長', weight: '15%', text: '按目前體量校正，小 repo 也有機會', icon: Sparkle },
  { name: '開發活動', weight: '11%', text: '最後 push 距今時間的衰減分數', icon: Code },
  { name: '七日加速度', weight: '7.5%', text: '最新一日速度相比之前幾日是否加快', icon: ChartLineUp },
  { name: 'fork 動能', weight: '7.5%', text: '新增 forks 反映進一步採用意圖', icon: GitFork },
  { name: '項目新鮮度', weight: '7.5%', text: '適度提升真正新項目的能見度', icon: Timer }
]

export function Methodology({ status, historyDays }: MethodologyProps) {
  return (
    <section className="methodology" id="methodology" aria-labelledby="methodology-title">
      <div className="container methodology-inner">
        <div className="methodology-copy">
          <h2 id="methodology-title">名次有證據，摘要不投票。</h2>
          <p>研究文字只解釋數據，不會替喜歡的項目加分。</p>
          <div className="method-note">
            <strong>{status === 'warmup' ? '目前是暖機排名' : `已有 ${historyDays} 日快照`}</strong>
            <span>{status === 'warmup' ? '首日以 stars/day、項目年齡和活躍度建立基線。' : '增量按實際間隔換算成每日速度，缺漏快照會用最近一份補上。'}</span>
          </div>
        </div>
        <div className="factor-grid">
          {factors.map(({ name, weight, text, icon: Icon }) => (
            <article key={name}>
              <Icon size={22} aria-hidden="true" />
              <div className="factor-title"><h3>{name}</h3><strong>{weight}</strong></div>
              <p>{text}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  )
}
