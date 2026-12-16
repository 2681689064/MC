import type {
  Decoration,
  FloorLevel,
  HouseListing,
  Orientation,
  Platform,
  RentType,
} from '../types/house';
import {
  BEIKE_COMMUNITY_IDS,
  DISTRICTS,
  LANDLORD_NAMES,
} from './tianjin';

// ---------- 确定性伪随机（mulberry32），保证同 count 下结果稳定 ----------
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pick<T>(rand: () => number, arr: readonly T[]): T {
  return arr[Math.floor(rand() * arr.length)];
}

function randInt(rand: () => number, min: number, max: number): number {
  return Math.floor(rand() * (max - min + 1)) + min;
}

// 区域权重：市中心房源更密集（参考贝壳各区域在租套数比例）
const DISTRICT_WEIGHTS: Record<string, number> = {
  和平区: 1.4,
  河西区: 1.6,
  南开区: 1.6,
  河北区: 0.9,
  河东区: 1.0,
  红桥区: 0.8,
  北辰区: 1.0,
  东丽区: 0.9,
  西青区: 0.8,
  津南区: 1.1,
};

// 演示租金的区域系数；用于生成合理区间的样例值，不表示实时挂牌价格。
const DISTRICT_PRICE_FACTOR: Record<string, number> = {
  和平区: 1.55,
  河西区: 1.3,
  南开区: 1.25,
  河北区: 0.95,
  河东区: 1.05,
  红桥区: 0.82,
  北辰区: 0.72,
  东丽区: 0.65,
  西青区: 0.72,
  津南区: 0.5,
};

const BASE_PRICE_PER_SQM = 36; // 演示租金基准：元/㎡·月

const PLATFORMS: Platform[] = [
  'lianjia',
  'beike',
  'anjuke',
  '58',
  'ziroom',
  'personal',
];

const PLATFORM_WEIGHTS: Record<Platform, number> = {
  lianjia: 1.4,
  beike: 1.5,
  anjuke: 1.2,
  '58': 1.3,
  ziroom: 0.9,
  personal: 1.0,
};

const RENT_TYPES: RentType[] = ['whole', 'shared', 'apartment'];
const RENT_TYPE_WEIGHTS: Record<RentType, number> = {
  whole: 1.6,
  shared: 1.0,
  apartment: 0.8,
};

const ORIENTATIONS: Orientation[] = [
  '南',
  '南北',
  '东南',
  '东',
  '西南',
  '北',
  '西',
  '东北',
  '西北',
];

const DECORATIONS: Decoration[] = ['毛坯', '简装', '精装', '豪装'];
const DECORATION_WEIGHTS: Record<Decoration, number> = {
  毛坯: 0.4,
  简装: 1.2,
  精装: 1.6,
  豪装: 0.6,
};

function weightedPick<T extends string>(
  rand: () => number,
  items: readonly T[],
  weights: Record<T, number>,
): T {
  const total = items.reduce((s, k) => s + weights[k], 0);
  let r = rand() * total;
  for (const k of items) {
    r -= weights[k];
    if (r <= 0) return k;
  }
  return items[items.length - 1];
}

function floorLevelFrom(floor: number, total: number): FloorLevel {
  const ratio = total > 0 ? floor / total : 0.5;
  if (ratio < 0.34) return '低楼层';
  if (ratio < 0.67) return '中楼层';
  return '高楼层';
}

const TITLE_TEMPLATES = [
  '{community} {rooms}室{halls}厅 朝{orientation} {decoration}',
  '{community} {rentType} {area}㎡ 朝{orientation} 近地铁',
  '【{platform}】{community} {rooms}室{halls}厅 精装好房',
  '{community} 业主直租 {rooms}室{halls}厅 采光好',
  '{community} {rooms}室{halls}厅 {decoration} {floor}',
];

function buildTitle(
  rand: () => number,
  platform: Platform,
  rentType: RentType,
  rooms: number,
  halls: number,
  areaSize: number,
  decoration: Decoration,
  orientation: Orientation,
  floorLevel: FloorLevel,
  community: string,
): string {
  const tpl = pick(rand, TITLE_TEMPLATES);
  const platformLabel: Record<Platform, string> = {
    lianjia: '链家',
    beike: '贝壳',
    anjuke: '安居客',
    '58': '58同城',
    ziroom: '自如',
    personal: '个人房东',
  };
  const rentLabel = rentType === 'whole' ? '整租' : rentType === 'shared' ? '合租' : '公寓';
  return tpl
    .replace('{community}', community)
    .replace('{platform}', platformLabel[platform])
    .replace('{rentType}', rentLabel)
    .replace('{rooms}', String(rooms))
    .replace('{halls}', String(halls))
    .replace('{area}', String(areaSize))
    .replace('{decoration}', decoration)
    .replace('{orientation}', orientation)
    .replace('{floor}', floorLevel)
    .replace(/\s+/g, ' ')
    .trim();
}

interface GenerateOptions {
  count: number;
  seed?: number;
}

// ---------- 外部平台小区搜索入口 ----------
// 生成的样例不是平台中的具体挂牌；此处仅按平台与小区名构造搜索入口。
function buildSourceUrl(
  platform: Platform,
  community: string
): string {
  const kw = encodeURIComponent(community);
  const cid = BEIKE_COMMUNITY_IDS[community];
  switch (platform) {
    case 'lianjia':
      return cid
        ? `https://tj.lianjia.com/zufang/${cid}/`
        : `https://tj.lianjia.com/zufang/rs${kw}/`;
    case 'beike':
      return cid
        ? `https://tj.zu.ke.com/zufang/${cid}/`
        : `https://tj.zu.ke.com/zufang/rs${kw}/`;
    case 'anjuke':
      return `https://tj.zu.anjuke.com/fangyuan/?kw=${kw}`;
    case '58':
      return `https://tj.58.com/chuzu/?key=${kw}`;
    case 'ziroom':
      // 自如域名被 WAF 硬拦截，自如托管房源在贝壳同步展示
      return cid
        ? `https://tj.zu.ke.com/zufang/${cid}/`
        : `https://tj.zu.anjuke.com/fangyuan/?kw=${kw}`;
    default:
      return `https://tj.zu.anjuke.com/fangyuan/?kw=${kw}`;
  }
}

/**
 * 生成演示用房源样本，不是平台实时在租数据。区域、小区和地铁参考天津公开信息，
 * 数量可用于压测筛选、列表和地图性能；增大数量不会增加真实可租房源。
 */
export function generateListings({ count, seed = 20260824 }: GenerateOptions): HouseListing[] {
  const rand = mulberry32(seed);
  const now = Date.now();

  // 预计算区域加权抽样池，避免每条重复计算
  const districtPool: typeof DISTRICTS = [];
  for (const d of DISTRICTS) {
    const w = DISTRICT_WEIGHTS[d.name] ?? 1;
    const n = Math.max(1, Math.round(w * 10));
    for (let i = 0; i < n; i++) districtPool.push(d);
  }

  const listings: HouseListing[] = new Array(count);

  for (let i = 0; i < count; i++) {
    const district = pick(rand, districtPool);
    const block = pick(rand, district.blocks);
    // 真实小区名（来自贝壳/安居客/自如在租小区数据）
    const community = pick(rand, block.communities);

    // 坐标：真实板块中心附近小幅撒点（±0.005°，约 500m）
    const lng = +(block.lng + (rand() - 0.5) * 0.01).toFixed(6);
    const lat = +(block.lat + (rand() - 0.5) * 0.008).toFixed(6);

    // 地铁：使用板块真实地铁信息（无地铁板块 nearSubway=false）
    const sw = block.subway;
    const nearSubway = sw !== null;
    const subwayLine = sw ? sw.line : '';
    const subwayStation = sw ? sw.station : '';
    const subwayDistance = sw
      ? Math.max(80, Math.round(sw.walk * (0.85 + rand() * 0.3)))
      : 0;

    const platform = weightedPick(rand, PLATFORMS, PLATFORM_WEIGHTS);
    const rentType = weightedPick(rand, RENT_TYPES, RENT_TYPE_WEIGHTS);

    // 户型：合租偏向 1-2 室，整租偏向 2-3 室，公寓 1-2 室
    let rooms: number;
    if (rentType === 'shared') rooms = pick(rand, [1, 1, 2]);
    else if (rentType === 'apartment') rooms = pick(rand, [1, 1, 2]);
    else rooms = pick(rand, [1, 2, 2, 3, 3, 4]);
    const halls = rooms <= 1 ? 0 : pick(rand, [1, 1, 2]);
    const baths = rooms <= 2 ? 1 : pick(rand, [1, 2]);

    // 面积：随室数+扰动
    const baseArea = rooms * 28 + 12;
    const areaSize = +Math.max(8, baseArea + rand() * 22).toFixed(1);

    const decoration = weightedPick(rand, DECORATIONS, DECORATION_WEIGHTS);
    const orientation = pick(rand, ORIENTATIONS);

    const totalFloor = randInt(rand, 6, 34);
    const floor = randInt(rand, 1, totalFloor);
    const floorLevel = floorLevelFrom(floor, totalFloor);

    // 价格：按演示模型的区域/类型/装修/楼层/地铁系数生成
    const districtFactor = DISTRICT_PRICE_FACTOR[district.name] ?? 1;
    const rentFactor =
      rentType === 'whole' ? 1 : rentType === 'apartment' ? 1.1 : 0.55;
    const decoFactor =
      decoration === '豪装'
        ? 1.25
        : decoration === '精装'
          ? 1.12
          : decoration === '简装'
            ? 1.0
            : 0.88;
    const floorFactor =
      floorLevel === '中楼层' ? 1.05 : floorLevel === '高楼层' ? 0.98 : 0.95;
    const subwayFactor = nearSubway ? 1.06 : 1.0;

    const rawPrice =
      areaSize *
      BASE_PRICE_PER_SQM *
      districtFactor *
      rentFactor *
      decoFactor *
      floorFactor *
      subwayFactor;
    // 模拟价格分散：多数接近参考值，少量偏低，部分偏高
    const drift = 0.87 + rand() * 0.3;
    // 合租按间计价，整数化到 50
    const price = Math.max(600, Math.round((rawPrice * drift) / 50) * 50);

    // 生成演示用核验标签；不代表真实平台审核或房源真实性。
    const dev = Math.abs(price - rawPrice) / rawPrice;
    const verifiedProb = dev < 0.08 ? 0.92 : dev < 0.15 ? 0.72 : 0.3;

    const publishedDaysAgo = randInt(rand, 0, 30);
    const publishedAt = now - publishedDaysAgo * 86400000 - randInt(rand, 0, 86400000);

    listings[i] = {
      id: `TJ${String(i + 1).padStart(6, '0')}`,
      title: buildTitle(
        rand,
        platform,
        rentType,
        rooms,
        halls,
        areaSize,
        decoration,
        orientation,
        floorLevel,
        community,
      ),
      community,
      district: district.name,
      area: block.name,
      platform,
      rentType,
      rooms,
      halls,
      baths,
      areaSize,
      price,
      floor,
      totalFloor,
      floorLevel,
      orientation,
      decoration,
      lng,
      lat,
      subwayLine,
      subwayStation,
      subwayDistance,
      hasElevator: totalFloor >= 7 ? rand() < 0.85 : rand() < 0.3,
      hasParking: rand() < 0.5,
      nearSubway,
      images: randInt(rand, 3, 18),
      publishedAt,
      isVerified: rand() < verifiedProb,
      landlord: pick(rand, LANDLORD_NAMES),
      sourceUrl: buildSourceUrl(platform, community),
    };
  }

  return listings;
}

// ---------- 对外常量与缓存封装 ----------

/**
 * 市场参考价：按房源的区域/租型/装修/楼层/地铁因子重算的基准月租
 * （不含生成时的随机扰动），作为「价格核验」的比对基准。
 */
export function estimateMarketPrice(listing: HouseListing): number {
  const districtFactor = DISTRICT_PRICE_FACTOR[listing.district] ?? 1;
  const rentFactor =
    listing.rentType === 'whole' ? 1 : listing.rentType === 'apartment' ? 1.1 : 0.55;
  const decoFactor =
    listing.decoration === '豪装'
      ? 1.25
      : listing.decoration === '精装'
        ? 1.12
        : listing.decoration === '简装'
          ? 1.0
          : 0.88;
  const floorFactor =
    listing.floorLevel === '中楼层'
      ? 1.05
      : listing.floorLevel === '高楼层'
        ? 0.98
        : 0.95;
  const subwayFactor = listing.nearSubway ? 1.06 : 1.0;
  const base =
    listing.areaSize *
    BASE_PRICE_PER_SQM *
    districtFactor *
    rentFactor *
    decoFactor *
    floorFactor *
    subwayFactor;
  return Math.max(600, Math.round(base / 50) * 50);
}

export const MAX_LISTING_COUNT = 50000;
export const DEFAULT_LISTING_COUNT = MAX_LISTING_COUNT;

/** 最多保留最近使用的 3 份数据集，避免切换自定义规模后缓存长期占用过多内存。 */
const cache = new Map<number, HouseListing[]>();
const MAX_CACHED_DATASETS = 3;

export function getListings(count: number): HouseListing[] {
  const safeCount = Number.isFinite(count) ? Math.round(count) : DEFAULT_LISTING_COUNT;
  const n = Math.min(MAX_LISTING_COUNT, Math.max(1, safeCount));
  let data = cache.get(n);
  if (data) {
    // Map 保留插入顺序：命中后移到末尾，淘汰时删除最久未使用项。
    cache.delete(n);
    cache.set(n, data);
    return data;
  }

  data = generateListings({ count: n });
  if (cache.size >= MAX_CACHED_DATASETS) {
    const oldest = cache.keys().next().value;
    if (oldest !== undefined) cache.delete(oldest);
  }
  cache.set(n, data);
  return data;
}

