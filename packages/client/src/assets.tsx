import type { CSSProperties, ReactNode } from 'react';
import { create } from 'zustand';
import manifest from './assets/manifest.json';

/**
 * 이미지 에셋 시스템
 * - 모든 이미지는 manifest.json의 ID로 참조한다. 저장 형식은 WebP(용량 절약).
 * - 시작 시 전부 미리 불러와서, 파일이 있으면 이미지를, 없으면 fallback(코드로 그린 대체 그래픽)을 보여준다.
 * - WebP가 없으면 같은 이름의 PNG를 찾는다. 그래서 GPT로 만든 PNG를 그대로 넣어도 바로 반영된다.
 */
export type AssetId = keyof typeof manifest;

type Status = 'loading' | 'ok' | 'missing';
const useAssetStore = create<{ status: Partial<Record<AssetId, Status>>; url: Partial<Record<AssetId, string>> }>(() => ({ status: {}, url: {} }));

const mainUrl = (id: AssetId): string => `/assets/${manifest[id].file}`;
const pngUrl = (id: AssetId): string => mainUrl(id).replace(/\.webp$/, '.png');

export function preloadAssets(): void {
  for (const id of Object.keys(manifest) as AssetId[]) {
    const done = (st: Status, url?: string) => useAssetStore.setState((s) => ({ status: { ...s.status, [id]: st }, url: url ? { ...s.url, [id]: url } : s.url }));
    const tryLoad = (url: string, next?: () => void) => {
      const img = new Image();
      img.onload = () => (img.naturalWidth > 0 ? done('ok', url) : next ? next() : done('missing'));
      img.onerror = () => (next ? next() : done('missing'));
      img.src = url;
    };
    const main = mainUrl(id);
    tryLoad(main, main.endsWith('.webp') ? () => tryLoad(pngUrl(id)) : undefined);
  }
}

/** 이미지가 준비됐으면 URL, 아니면 null */
export function useAssetUrl(id: AssetId): string | null {
  const st = useAssetStore((s) => s.status[id]);
  const url = useAssetStore((s) => s.url[id]);
  return st === 'ok' && url ? url : null;
}

interface AssetProps {
  id: AssetId;
  fallback: ReactNode;
  className?: string;
  style?: CSSProperties;
  alt?: string;
}

export function Asset({ id, fallback, className, style, alt }: AssetProps) {
  const url = useAssetUrl(id);
  if (!url) return <>{fallback}</>;
  return <img src={url} alt={alt ?? ''} className={className} style={style} draggable={false} />;
}

export function teamEmblemId(slot: number): AssetId {
  return `team.emblem-${(slot % 6) + 1}` as AssetId;
}
