import { memo } from 'react';
import { ArrowDownRight, MapPin, Navigation, Sparkles } from 'lucide-react';
import { formatNumber } from '@/lib/utils';
import { isInGuangdong, useListingStore } from '@/store/useListingStore';

function HeroImpl() {
  const { filters, setFilters, totalCount, userLocation, requestLocation, setMockLocation } =
    useListingStore();

  const handleNearby = async () => {
    if (!userLocation || !isInGuangdong(userLocation.lng, userLocation.lat)) {
      const loc = await requestLocation();
      if (!loc) setMockLocation();
    }
    setFilters({ nearbyRadiusKm: 3 });
  };

  return (
    <section className="relative isolate overflow-hidden rounded-[28px] bg-[#183139] px-6 py-8 text-white shadow-[0_24px_70px_rgba(24,49,57,.16)] sm:px-9 sm:py-9 min-[900px]:min-h-[330px] min-[900px]:px-12 min-[900px]:py-11">
      <div className="hero-grain pointer-events-none absolute inset-0 -z-10 opacity-50" />
      <div className="pointer-events-none absolute -left-32 -top-40 -z-10 h-[26rem] w-[26rem] rounded-full bg-[#32816e]/25 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-36 left-1/3 -z-10 h-80 w-80 rounded-full bg-[#e95e40]/15 blur-3xl" />

      <div className="relative grid items-center gap-8 min-[900px]:grid-cols-[1.05fr_.95fr] min-[900px]:gap-10">
        <div className="max-w-[620px]">
          <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[.08] px-3.5 py-1.5 text-[11px] font-semibold tracking-wide text-[#c5e4d8]">
            <Sparkles size={13} />
            广东租房图鉴 <span className="h-1 w-1 rounded-full bg-white/50" /> {formatNumber(totalCount)} 套模拟样本
          </div>
          <h2 className="font-display text-[2.25rem] font-semibold leading-[1.13] tracking-wide sm:text-5xl min-[900px]:text-[3.1rem] min-[1200px]:text-[3.65rem]">
            在广东，
            <span className="block text-[#c4e2d4]">寻一处称心的家。</span>
          </h2>
          <p className="mt-4 max-w-[510px] text-sm leading-7 text-white/65 sm:text-[15px]">
            从海河两岸到熟悉的街巷，用地图、租金和通勤条件慢慢找到适合自己的生活半径。
          </p>
          <div className="mt-7 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleNearby}
              className="group inline-flex h-12 items-center gap-3 rounded-xl bg-[#e95e40] px-4.5 text-sm font-bold text-white shadow-lg shadow-black/15 transition hover:-translate-y-0.5 hover:bg-[#f16c4d] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-white/15">
                <Navigation size={15} />
              </span>
              附近找房
              <ArrowDownRight size={15} className="ml-1 opacity-65 transition group-hover:translate-x-0.5 group-hover:translate-y-0.5" />
            </button>
            <span className="text-xs text-white/55">
              {userLocation
                ? `已定位 · ${filters.nearbyRadiusKm > 0 ? `${filters.nearbyRadiusKm}km 范围` : '点击搜索周边'}`
                : '定位当前位置，查看附近房源'}
            </span>
          </div>
          <p className="mt-5 text-[11px] leading-relaxed text-white/40">
            演示数据仅用于体验筛选与分析，房源、租金和核验状态均为模拟内容。
          </p>
        </div>

        <div className="relative mx-auto w-full max-w-[540px] min-[900px]:ml-auto min-[900px]:mr-0">
          <div className="relative h-[225px] overflow-hidden rounded-[24px] border border-white/15 bg-[#e8eee8] shadow-2xl shadow-black/20 sm:h-[255px] lg:h-[265px]">
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_80%_20%,rgba(255,255,255,.95),transparent_35%),linear-gradient(135deg,#edf1e9,#dce9df)]" />
            <svg aria-hidden="true" viewBox="0 0 620 320" className="absolute inset-0 h-full w-full" preserveAspectRatio="xMidYMid slice">
              <path d="M-20 208 C85 173 132 204 189 164 S290 95 361 123 469 199 655 94" fill="none" stroke="#c8d8cc" strokeWidth="22" strokeLinecap="round" />
              <path d="M-20 208 C85 173 132 204 189 164 S290 95 361 123 469 199 655 94" fill="none" stroke="#f8faf6" strokeWidth="14" strokeLinecap="round" />
              <path d="M105 -20 C145 51 161 97 226 153 S338 220 379 340" fill="none" stroke="#c9d8cf" strokeWidth="16" strokeLinecap="round" />
              <path d="M105 -20 C145 51 161 97 226 153 S338 220 379 340" fill="none" stroke="#fbfcf7" strokeWidth="10" strokeLinecap="round" />
              <path d="M422 -20 C393 40 416 89 468 136 S526 235 545 340" fill="none" stroke="#c9d8cf" strokeWidth="14" strokeLinecap="round" />
              <path d="M422 -20 C393 40 416 89 468 136 S526 235 545 340" fill="none" stroke="#fbfcf7" strokeWidth="8" strokeLinecap="round" />
              <path d="M-20 73 C93 103 158 73 254 76 S426 99 650 42" fill="none" stroke="#d0ddd2" strokeWidth="10" strokeLinecap="round" />
              <path d="M-20 73 C93 103 158 73 254 76 S426 99 650 42" fill="none" stroke="#fafbf7" strokeWidth="6" strokeLinecap="round" />
              <path d="M286 -10 C263 55 296 76 322 111 S316 176 283 202 275 271 314 330" fill="none" stroke="#77b6a5" strokeWidth="16" strokeLinecap="round" opacity=".72" />
              <path d="M286 -10 C263 55 296 76 322 111 S316 176 283 202 275 271 314 330" fill="none" stroke="#d9f0e4" strokeWidth="7" strokeLinecap="round" />
              <g fill="#b6cdbd" opacity=".6">
                <rect x="35" y="25" width="45" height="26" rx="7" /><rect x="186" y="21" width="57" height="32" rx="8" />
                <rect x="347" y="25" width="42" height="27" rx="7" /><rect x="502" y="40" width="65" height="32" rx="9" />
                <rect x="34" y="112" width="65" height="34" rx="8" /><rect x="127" y="116" width="40" height="24" rx="6" />
                <rect x="384" y="73" width="54" height="25" rx="7" /><rect x="486" y="164" width="62" height="31" rx="8" />
                <rect x="84" y="244" width="59" height="30" rx="8" /><rect x="185" y="247" width="44" height="23" rx="6" />
                <rect x="423" y="246" width="60" height="33" rx="8" /><rect x="554" y="226" width="45" height="28" rx="7" />
              </g>
              <g fill="#e6b78d" opacity=".7">
                <rect x="437" y="22" width="19" height="17" rx="5" /><rect x="100" y="218" width="25" height="16" rx="5" />
                <rect x="344" y="207" width="24" height="17" rx="5" /><rect x="30" y="157" width="20" height="14" rx="4" />
              </g>
            </svg>
            <span className="absolute left-[47%] top-[40%] flex h-11 w-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-[5px] border-white bg-[#e95e40] text-white shadow-lg shadow-[#ad4934]/30">
              <MapPin size={18} fill="currentColor" />
            </span>
            <span className="absolute left-[47%] top-[40%] h-16 w-16 -translate-x-1/2 -translate-y-1/2 animate-ping rounded-full border border-[#e95e40]/25" />
            <span className="absolute left-[18%] top-[24%] rounded-md bg-white/80 px-2 py-1 text-[10px] font-medium text-[#557065] shadow-sm">广州</span>
            <span className="absolute right-[13%] top-[31%] rounded-md bg-white/80 px-2 py-1 text-[10px] font-medium text-[#557065] shadow-sm">深圳</span>
            <span className="absolute bottom-[19%] left-[27%] rounded-md bg-white/80 px-2 py-1 text-[10px] font-medium text-[#557065] shadow-sm">佛山</span>
            <div className="absolute bottom-4 right-4 rounded-xl border border-white/80 bg-white/90 px-3.5 py-2.5 text-[#183139] shadow-lg shadow-[#183139]/10 backdrop-blur-md">
              <p className="text-[10px] font-medium tracking-wide text-[#75877d]">地图找房 · 样例价格</p>
              <p className="mt-1 text-sm font-bold">¥2,300 <span className="text-[10px] font-medium text-[#75877d]">/ 月起</span></p>
            </div>
            <div className="absolute left-4 top-4 flex items-center gap-1.5 rounded-full border border-white/70 bg-white/80 px-2.5 py-1.5 text-[10px] font-semibold text-[#42685b] shadow-sm backdrop-blur">
              <span className="h-1.5 w-1.5 rounded-full bg-[#32816e]" /> 广东城市示意图
            </div>
          </div>
          <div className="absolute -bottom-3 left-5 h-3 w-[72%] rounded-b-2xl bg-[#b8d3c4]/55 blur-[1px]" />
        </div>
      </div>
    </section>
  );
}

export const Hero = memo(HeroImpl);
export default Hero;
