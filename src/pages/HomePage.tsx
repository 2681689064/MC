import { lazy, Suspense, useState } from 'react';
import Header from '@/components/Header';
import Hero from '@/components/Hero';
import FilterBar, { type ViewMode } from '@/components/FilterBar';
import ListingList from '@/components/ListingList';
import MapView from '@/components/MapView';
import PageLoader from '@/components/PageLoader';

// 图表库较大（recharts chunk ~110KB gzip），懒加载不阻塞首屏渲染
const StatsBar = lazy(() => import('@/components/StatsBar'));

export default function HomePage() {
  const [view, setView] = useState<ViewMode>('split');

  return (
    <div className="min-h-full">
      <Header />

      <main className="mx-auto max-w-[1440px] px-4 pb-10 pt-5 sm:px-7 sm:pt-7 lg:px-10 lg:pt-9">
        {/* 品牌 Hero：标语 + 附近找房入口 */}
        <Hero />

        {/* 数据概览：统计卡片 + 平台/区域分布（lg 一行 8 列） */}
        <div className="mt-5 sm:mt-7">
          <Suspense fallback={<PageLoader className="h-24" />}>
            <StatsBar />
          </Suspense>
        </div>

        {/* 筛选面板：搜索 + 筛选 chips + 底部结果统计/数据规模/视图切换 */}
        <section id="find-home" className="mt-7 sm:mt-9">
          <div className="mb-3 flex items-end justify-between px-1">
            <div>
              <p className="text-[10px] font-bold tracking-[.2em] text-[#32816e]">FIND YOUR PLACE</p>
              <h3 className="mt-1 font-display text-xl font-semibold tracking-wide text-[#183139] sm:text-2xl">从这里，开始筛选</h3>
            </div>
            <span className="hidden pb-1 text-xs text-charcoal-400 sm:block">按区域、预算和通勤距离细选</span>
          </div>
          <FilterBar view={view} onViewChange={setView} />
        </section>

        <div className="mt-5 sm:mt-7">
          {/* split 同屏：gap-5 与其他区块 20px 间距一致 */}
          {view === 'split' ? (
            <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(340px,420px)]">
              {/* 移动端地图在上，桌面端地图固定右侧 */}
              <div className="order-1 lg:order-2 lg:sticky lg:top-24 lg:self-start">
                <MapView className="h-64 sm:h-72 lg:h-[calc(100vh-25rem)]" />
              </div>
              <div className="order-2 lg:order-1">
                <ListingList />
              </div>
            </div>
          ) : view === 'list' ? (
            <ListingList />
          ) : (
            <MapView />
          )}
        </div>
      </main>

      {/* charcoal-500 保证小字对比度 ≥ 4.5:1 */}
      <footer className="border-t border-[#e5e3dc] bg-[#f3f1eb]/70 py-7 text-center text-xs text-charcoal-500">
        觅巢 <span className="mx-1 text-charcoal-300">/</span> 广东租房图鉴 <span className="mx-1 text-charcoal-300">/</span> 房源数据为模拟生成
      </footer>
    </div>
  );
}
