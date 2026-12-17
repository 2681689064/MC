import { useMemo } from 'react';
import { Building2, Coins, Train, BadgeCheck } from 'lucide-react';
import {
  Bar,
  BarChart,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { cn, formatNumber } from '@/lib/utils';
import { useListingStore } from '@/store/useListingStore';
import { PLATFORM_COLORS, PLATFORM_LABELS, type Platform } from '@/types/house';

const PLATFORMS: Platform[] = [
  'lianjia',
  'beike',
  'anjuke',
  '58',
  'ziroom',
  'personal',
];

interface StatCardProps {
  label: string;
  value: string;
  hint?: string;
  icon: React.ReactNode;
  /** 强调样式：仅用于核心指标"模拟房源"，其余保持中性 */
  emphasized?: boolean;
}

function StatCard({ label, value, hint, icon, emphasized }: StatCardProps) {
  return (
    <div className="group flex min-h-[126px] flex-col justify-center rounded-[20px] border border-[#e9e6df] bg-white/90 px-4 py-4 shadow-[0_2px_8px_rgba(35,48,46,.035)] transition duration-200 hover:-translate-y-0.5 hover:border-[#d6e1d9] hover:shadow-[0_12px_30px_rgba(35,48,46,.08)] sm:px-5">
      <div className="flex items-center gap-2 text-xs font-medium tracking-wide text-charcoal-400">
        <span className={emphasized ? 'text-[#e95e40]' : 'text-[#32816e]'}>{icon}</span>
        {label}
      </div>
      <div
        className={cn(
          'mt-1.5 text-[1.65rem] font-semibold tabular-nums tracking-tight',
          emphasized ? 'text-[#d85034]' : 'text-[#183139]',
        )}
      >
        {value}
      </div>
      {hint && <div className="mt-1 text-[11px] text-charcoal-400">{hint}</div>}
    </div>
  );
}

export default function StatsBar() {
  const listings = useListingStore((s) => s.listings);
  const filtered = useListingStore((s) => s.getFiltered());

  const { avgPrice, avgPsm, nearSubwayRate, verifiedRate, nearCount, verifiedCount } =
    useMemo(() => {
      const base = filtered.length ? filtered : listings;
      let sum = 0;
      let psm = 0;
      let near = 0;
      let verified = 0;
      for (const l of base) {
        sum += l.price;
        psm += l.price / l.areaSize;
        if (l.nearSubway) near++;
        if (l.isVerified) verified++;
      }
      const n = base.length || 1;
      return {
        avgPrice: Math.round(sum / n),
        avgPsm: Math.round(psm / n),
        nearSubwayRate: Math.round((near / n) * 100),
        verifiedRate: Math.round((verified / n) * 100),
        nearCount: near,
        verifiedCount: verified,
      };
    }, [filtered, listings]);

  const platformData = useMemo(() => {
    const map = new Map<Platform, number>();
    for (const p of PLATFORMS) map.set(p, 0);
    for (const l of listings) map.set(l.platform, (map.get(l.platform) ?? 0) + 1);
    return PLATFORMS.map((p) => ({
      key: p,
      name: PLATFORM_LABELS[p],
      value: map.get(p) ?? 0,
      color: PLATFORM_COLORS[p],
    }));
  }, [listings]);

  const districtData = useMemo(() => {
    const map = new Map<string, number>();
    for (const l of listings) {
      map.set(l.district, (map.get(l.district) ?? 0) + 1);
    }
    return Array.from(map.entries())
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 12);
  }, [listings]);

  return (
    <section aria-label="房源数据概览" className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4 lg:gap-5">
      <StatCard
        label="模拟房源"
        value={formatNumber(listings.length)}
        hint={`筛选 ${formatNumber(filtered.length)} 套`}
        icon={<Building2 size={13} />}
        emphasized
      />
      <StatCard
        label="模拟平均月租"
        value={`¥${formatNumber(avgPrice)}`}
        hint={`¥${avgPsm}/㎡·月`}
        icon={<Coins size={13} />}
      />
      {/* 后两张卡补 hint，四卡均为 3 行内容，大数字基线对齐 */}
      <StatCard
        label="近地铁占比"
        value={`${nearSubwayRate}%`}
        hint={`${formatNumber(nearCount)} 套近地铁`}
        icon={<Train size={13} />}
      />
      <StatCard
        label="模拟核验"
        value={`${verifiedRate}%`}
        hint={`${formatNumber(verifiedCount)} 套带模拟标签`}
        icon={<BadgeCheck size={13} />}
      />

      <div className="col-span-2 min-h-[184px] rounded-[20px] border border-[#e9e6df] bg-white/90 p-4 shadow-[0_2px_8px_rgba(35,48,46,.035)] transition hover:shadow-[0_12px_30px_rgba(35,48,46,.08)] sm:p-5">
        <div className="flex items-center justify-between">
          <div className="text-sm font-semibold text-[#183139]">房源来源</div>
          <span className="rounded-full bg-[#f2f4ef] px-2.5 py-1 text-[10px] font-medium text-[#708178]">样本分布</span>
        </div>
        <div className="flex flex-1 items-center gap-3">
          <div className="h-20 w-20 shrink-0 sm:h-[92px] sm:w-[92px]">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={platformData}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={28}
                  outerRadius={40}
                  paddingAngle={1}
                  stroke="none"
                >
                  {platformData.map((d) => (
                    <Cell key={d.key} fill={d.color} />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(v: number, n: string) => [`${formatNumber(v)} 套`, n]}
                  contentStyle={{
                    borderRadius: 8,
                    border: '1px solid #E5E5EA',
                    fontSize: 12,
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="grid flex-1 grid-cols-2 gap-x-4 gap-y-2 text-xs text-charcoal-600">
            {platformData.map((d) => (
              <span key={d.key} className="inline-flex items-center gap-1.5">
                <span
                  className="inline-block h-2 w-2 shrink-0 rounded-full"
                  style={{ background: d.color }}
                />
                <span className="shrink-0">{d.name}</span>
                <span className="ml-auto tabular-nums text-charcoal-400">
                  {formatNumber(d.value)}
                </span>
              </span>
            ))}
          </div>
        </div>
      </div>

      <div className="col-span-2 min-h-[184px] rounded-[20px] border border-[#e9e6df] bg-white/90 p-4 shadow-[0_2px_8px_rgba(35,48,46,.035)] transition hover:shadow-[0_12px_30px_rgba(35,48,46,.08)] sm:p-5">
        <div className="mb-1 flex items-center justify-between">
          <div className="text-sm font-semibold text-[#183139]">城市分布</div>
          <span className="rounded-full bg-[#fbf1e8] px-2.5 py-1 text-[10px] font-medium text-[#b36b44]">广东各市</span>
        </div>
        <div className="h-20">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={districtData} margin={{ top: 4, right: 4, left: -20, bottom: 0 }}>
              <XAxis
                dataKey="name"
                tick={{ fontSize: 9, fill: '#8E8E93' }}
                tickLine={false}
                axisLine={false}
                interval={0}
              />
              <YAxis hide />
              <Tooltip
                formatter={(v: number) => [`${formatNumber(v)} 套`, '房源数']}
                cursor={{ fill: '#F5F5F7' }}
                contentStyle={{
                  borderRadius: 8,
                  border: '1px solid #E5E5EA',
                  fontSize: 12,
                }}
              />
              <defs>
                <linearGradient id="districtBar" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#75b19d" />
                  <stop offset="100%" stopColor="#32816e" />
                </linearGradient>
              </defs>
              <Bar dataKey="value" radius={[3, 3, 0, 0]} fill="url(#districtBar)" />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </section>
  );
}
