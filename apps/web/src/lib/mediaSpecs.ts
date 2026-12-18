/**
 * mediaSpecs.ts —— 漫剧 · 视频 · 图片全平台工业规格库（Windows & macOS 双端通用）
 * 借鉴开源 MIT 项目 short-video-maker / smartcrop.js / cropperjs 的平台画幅、帧率与安全区标准。
 */
export type MediaSpecKind = 'drama' | 'video' | 'image';

export type MediaSpec = {
  id: string;
  kind: MediaSpecKind;
  name: string;
  platform: string;
  ratio: string;
  width: number;
  height: number;
  fps?: number;
  bitrate?: string;
  safeZoneNote: string;
};

export const DRAMA_SPECS: MediaSpec[] = [
  { id: 'drama-dy-916', kind: 'drama', name: '红果 / 抖音竖屏漫剧', platform: '抖音 / 红果', ratio: '9:16', width: 1080, height: 1920, fps: 24, bitrate: '8M', safeZoneNote: '顶部留 12%，底部留 22% 避开字幕与点赞栏' },
  { id: 'drama-tt-916', kind: 'drama', name: 'TikTok / Reels 海外短剧', platform: 'TikTok / Shorts', ratio: '9:16', width: 1080, height: 1920, fps: 30, bitrate: '8M', safeZoneNote: '右侧 15% 避开互动按钮，底部 20% 留双语字幕区' },
  { id: 'drama-xhs-34', kind: 'drama', name: '小红书竖版漫剧切片', platform: '小红书', ratio: '3:4', width: 1080, height: 1440, fps: 30, bitrate: '8M', safeZoneNote: '3:4 黄金信息流占位最大，上下均衡构图' },
  { id: 'drama-bili-169', kind: 'drama', name: 'B站 / YouTube 横屏番剧', platform: 'B站 / YouTube', ratio: '16:9', width: 1920, height: 1080, fps: 24, bitrate: '10M', safeZoneNote: '16:9 标准动画番剧，底部 10% 留弹幕与字幕区' },
  { id: 'drama-cine-219', kind: 'drama', name: '电影宽银幕漫剧预告', platform: '宽银幕大片', ratio: '21:9', width: 2560, height: 1080, fps: 24, bitrate: '12M', safeZoneNote: '2.37:1 影院级构图，强叙事张力' },
  { id: 'drama-sq-11', kind: 'drama', name: '公众号 / 信息流方屏漫剧', platform: '视频号 / 信息流', ratio: '1:1', width: 1080, height: 1080, fps: 24, bitrate: '6M', safeZoneNote: '主体居中 80%，适配朋友圈与信息流卡片' },
];

export const VIDEO_SPECS: MediaSpec[] = [
  { id: 'vid-dy-916', kind: 'video', name: '抖音 / 视频号 9:16', platform: '抖音 / 视频号', ratio: '9:16', width: 1080, height: 1920, fps: 30, bitrate: '8M', safeZoneNote: '1080×1920 竖屏 30fps · H.264 faststart' },
  { id: 'vid-tt-916', kind: 'video', name: 'TikTok / Shorts 9:16', platform: 'TikTok / YouTube', ratio: '9:16', width: 1080, height: 1920, fps: 30, bitrate: '8M', safeZoneNote: '海外竖屏高流畅 30fps · AAC 48kHz' },
  { id: 'vid-xhs-34', kind: 'video', name: '小红书 3:4 竖屏视频', platform: '小红书', ratio: '3:4', width: 1080, height: 1440, fps: 30, bitrate: '8M', safeZoneNote: '1080×1440 首屏占比大，适合种草/评测' },
  { id: 'vid-yt-169', kind: 'video', name: 'B站 / YouTube 1080P', platform: 'B站 / YouTube', ratio: '16:9', width: 1920, height: 1080, fps: 30, bitrate: '10M', safeZoneNote: '1920×1080 标准横屏高清' },
  { id: 'vid-yt-4k', kind: 'video', name: 'B站 / YouTube 4K 超清', platform: '4K 横屏', ratio: '16:9', width: 3840, height: 2160, fps: 30, bitrate: '20M', safeZoneNote: '3840×2160 高码率超清母版' },
  { id: 'vid-sq-11', kind: 'video', name: '电商带货方屏 1:1', platform: '淘宝 / 信息流', ratio: '1:1', width: 1080, height: 1080, fps: 30, bitrate: '6M', safeZoneNote: '商品居中 75%，适配商品主图视频' },
];

export const IMAGE_SPECS: MediaSpec[] = [
  { id: 'img-xhs-34', kind: 'image', name: '小红书封面 3:4', platform: '小红书', ratio: '3:4', width: 1242, height: 1660, safeZoneNote: '1242×1660 官方高清，上方留标题区' },
  { id: 'img-tmall-800', kind: 'image', name: '淘宝 / 天猫主图 800', platform: '淘宝 / 天猫', ratio: '1:1', width: 800, height: 800, safeZoneNote: '800×800 标准主图，主体占 70–80%' },
  { id: 'img-tmall-1600', kind: 'image', name: '天猫 / 京东高清主图 1600', platform: '天猫 / 京东', ratio: '1:1', width: 1600, height: 1600, safeZoneNote: '1600×1600 2× 高清商拍主图' },
  { id: 'img-detail-790', kind: 'image', name: '淘宝详情页切片 790', platform: '电商详情页', ratio: '2:3', width: 790, height: 1185, safeZoneNote: '790px 标准切片宽度，无缝拼接长图' },
  { id: 'img-dy-916', kind: 'image', name: '抖音 / 漫剧竖版封面 9:16', platform: '抖音 / TikTok', ratio: '9:16', width: 1080, height: 1920, safeZoneNote: '1080×1920 竖屏海报与漫剧封面' },
  { id: 'img-yt-169', kind: 'image', name: 'B站 / YouTube 横版封面 16:9', platform: 'B站 / YouTube', ratio: '16:9', width: 1920, height: 1080, safeZoneNote: '1920×1080 高点击缩略图，右下角避开时长标' },
  { id: 'img-cine-219', kind: 'image', name: '电影分镜宽幅 21:9', platform: '分镜 / 海报', ratio: '21:9', width: 2560, height: 1080, safeZoneNote: '2560×1080 宽银幕概念图' },
  { id: 'img-amz-2048', kind: 'image', name: '亚马逊 2K 纯白底 1:1', platform: 'Amazon', ratio: '1:1', width: 2048, height: 2048, safeZoneNote: '2048×2048 纯白底，支持放大镜预览' },
];

export const ALL_MEDIA_SPECS: MediaSpec[] = [...DRAMA_SPECS, ...VIDEO_SPECS, ...IMAGE_SPECS];

export type ImageQualityTier = '720p' | '1080p' | '2K' | '4K';

export const IMAGE_QUALITY_TIERS: { id: ImageQualityTier; label: string; desc: string }[] = [
  { id: '720p', label: '720p', desc: '轻量草图 / 极速预览' },
  { id: '1080p', label: '1080p', desc: '全高清商拍 / 社媒封面' },
  { id: '2K', label: '2K', desc: '超清细节 / 详情页主图' },
  { id: '4K', label: '4K', desc: '印刷母版 / 影视级超清' },
];

export const IMAGE_RATIOS = ['1:1', '3:4', '4:3', '9:16', '16:9', '21:9'] as const;

export function resolveImagePixels(tier: ImageQualityTier, ratio: string): { width: number; height: number } {
  const table: Record<ImageQualityTier, Record<string, [number, number]>> = {
    '720p': { '1:1': [720, 720], '3:4': [720, 960], '4:3': [960, 720], '9:16': [720, 1280], '16:9': [1280, 720], '21:9': [1680, 720] },
    '1080p': { '1:1': [1080, 1080], '3:4': [1080, 1440], '4:3': [1440, 1080], '9:16': [1080, 1920], '16:9': [1920, 1080], '21:9': [2520, 1080] },
    '2K': { '1:1': [2048, 2048], '3:4': [1536, 2048], '4:3': [2048, 1536], '9:16': [1440, 2560], '16:9': [2560, 1440], '21:9': [2560, 1080] },
    '4K': { '1:1': [4096, 4096], '3:4': [3072, 4096], '4:3': [4096, 3072], '9:16': [2160, 3840], '16:9': [3840, 2160], '21:9': [3840, 1646] },
  };
  const pair = table[tier]?.[ratio] || table[tier]?.['1:1'] || [1080, 1080];
  return { width: pair[0], height: pair[1] };
}

export type VideoDurationPreset = {
  seconds: number;
  label: string;
  isLongform: boolean;
  chapters: number;
  clipSec: number;
  note: string;
};

export const VIDEO_DURATION_PRESETS: VideoDurationPreset[] = [
  { seconds: 4, label: '4 秒', isLongform: false, chapters: 1, clipSec: 4, note: '极速短镜' },
  { seconds: 5, label: '5 秒', isLongform: false, chapters: 1, clipSec: 5, note: '标准单镜头' },
  { seconds: 6, label: '6 秒', isLongform: false, chapters: 1, clipSec: 6, note: '单镜头出片' },
  { seconds: 7, label: '7 秒', isLongform: false, chapters: 1, clipSec: 7, note: '单镜头出片' },
  { seconds: 8, label: '8 秒', isLongform: false, chapters: 1, clipSec: 8, note: '单镜头出片' },
  { seconds: 9, label: '9 秒', isLongform: false, chapters: 1, clipSec: 9, note: '单镜头出片' },
  { seconds: 10, label: '10 秒', isLongform: false, chapters: 1, clipSec: 10, note: '长运镜单镜' },
  { seconds: 11, label: '11 秒', isLongform: false, chapters: 1, clipSec: 11, note: '长运镜单镜' },
  { seconds: 12, label: '12 秒', isLongform: false, chapters: 1, clipSec: 12, note: '长运镜单镜' },
  { seconds: 13, label: '13 秒', isLongform: false, chapters: 1, clipSec: 13, note: '长运镜单镜' },
  { seconds: 14, label: '14 秒', isLongform: false, chapters: 1, clipSec: 14, note: '长运镜单镜' },
  { seconds: 15, label: '15 秒', isLongform: false, chapters: 1, clipSec: 15, note: '完整短视频单镜' },
  { seconds: 20, label: '20 秒', isLongform: true, chapters: 2, clipSec: 10, note: '多镜串联成片' },
  { seconds: 25, label: '25 秒', isLongform: true, chapters: 2, clipSec: 10, note: '多镜串联成片' },
  { seconds: 30, label: '30 秒', isLongform: true, chapters: 2, clipSec: 10, note: '30 秒标准短片' },
  { seconds: 35, label: '35 秒', isLongform: true, chapters: 3, clipSec: 10, note: '多镜串联成片' },
  { seconds: 40, label: '40 秒', isLongform: true, chapters: 3, clipSec: 10, note: '多镜串联成片' },
  { seconds: 45, label: '45 秒', isLongform: true, chapters: 3, clipSec: 10, note: '多镜串联成片' },
  { seconds: 50, label: '50 秒', isLongform: true, chapters: 3, clipSec: 10, note: '多镜串联成片' },
  { seconds: 55, label: '55 秒', isLongform: true, chapters: 3, clipSec: 10, note: '多镜串联成片' },
  { seconds: 60, label: '60 秒', isLongform: true, chapters: 3, clipSec: 10, note: '60 秒多镜完整成片' },
];

export function formatDurationLabel(sec: number): string {
  return `${Math.min(60, Math.max(1, Math.round(sec)))} 秒`;
}
