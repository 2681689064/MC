import { memo } from 'react';
import { MapPin } from 'lucide-react';
import { formatNumber } from '@/lib/utils';
import { useListingStore } from '@/store/useListingStore';

/** 首页 Hero：品牌标语 + 附近找房主 CTA（快捷筛选在筛选面板，不在此重复） */
function HeroImpl() {
  const { filters, setFilters, totalCount, userLocation, requestLocation, setMockLocation } =
    useListingStore();

  /** 附近找房：一键定位 → 开 3km 半径 → 按距离排序 */
  const handleNearby = async () => {
    if (!userLocation) {
      const loc = await requestLocation();
      if (!loc) setMockLocation(); // 无 GPS 环境降级为市中心模拟位置
    }
    setFilters({ nearbyRadiusKm: 3 });
  };

  return (
    <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-brand-700 via-brand-600 to-brand-500 px-6 py-8 text-white shadow-lg shadow-brand-700/15 sm:px-10 sm:py-10">
      {/* 单一大光晕：唯一的装饰，保持克制 */}
      <div className="pointer-events-none absolute -right-20 -top-28 h-72 w-72 rounded-full bg-white/10 blur-3xl" />

      <div className="relative flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="mb-2.5 inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-medium backdrop-blur-sm">
            <MapPin size={12} />
            天津租房演示 · {formatNumber(totalCount)} 套模拟样例
          </div>
          <h2 className="text-3xl font-bold leading-tight tracking-wide sm:text-4xl">
            在天津，找一个
            <span className="mx-1.5 rounded-lg bg-white/95 px-2 text-brand-600">称心的家</span>
          </h2>
          {/* 移动端隐藏长描述，压缩 Hero 高度让核心内容前移 */}
          <p className="mt-3 hidden max-w-lg text-sm leading-relaxed text-white/75 sm:block">
            用模拟数据体验筛选、地图和租金分析。房源与租金并非实时挂牌；平台按钮会打开对应小区的搜索页供你查看最新信息。
          </p>
        </div>

        {/* 附近找房大按钮：页面唯一的主 CTA */}
        <button
          type="button"
          onClick={handleNearby}
          className="group inline-flex shrink-0 items-center gap-3 self-start rounded-2xl bg-white/95 px-4 py-3 text-left shadow-xl shadow-brand-700/20 transition hover:-translate-y-0.5 hover:bg-white sm:px-5 sm:py-3.5"
        >
          <span className="relative flex h-10 w-10 items-center justify-center rounded-xl bg-brand-500 text-white shadow-md shadow-brand-500/40">
            <MapPin size={20} className="animate-page-bounce" />
            <span className="absolute -right-1 -top-1 flex h-3 w-3">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-mint-400 opacity-75" />
              <span className="relative inline-flex h-3 w-3 rounded-full border-2 border-white bg-mint-500" />
            </span>
          </span>
          <span>
            <span className="block text-base font-bold text-charcoal-900">
              附近找房
            </span>
            <span className="block text-xs text-charcoal-500">
              {userLocation
                ? `已定位 · ${filters.nearbyRadiusKm > 0 ? `${filters.nearbyRadiusKm}km 内` : '点此搜索 3km 内'}`
                : '定位我的位置 · 搜索周边房源'}
            </span>
          </span>
        </button>
      </div>
    </section>
  );
}

export const Hero = memo(HeroImpl);
export default Hero;

