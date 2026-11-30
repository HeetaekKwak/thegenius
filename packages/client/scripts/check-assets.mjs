// 사용법: npm run assets:check  — manifest.json 기준으로 public/assets 에 빠진 이미지를 알려준다.
import { readFileSync, existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const manifest = JSON.parse(readFileSync(resolve(here, '../src/assets/manifest.json'), 'utf8'));
const root = resolve(here, '../public/assets');
const entries = Object.entries(manifest);
// WebP가 없어도 같은 이름의 PNG가 있으면 게임이 그걸 쓴다
const has = (f) => existsSync(resolve(root, f)) || existsSync(resolve(root, f.replace(/\.webp$/, '.png')));
const missing = entries.filter(([, v]) => !has(v.file));
const pngOnly = entries.filter(([, v]) => v.file.endsWith('.webp') && !existsSync(resolve(root, v.file)) && has(v.file));
console.log(`이미지 ${entries.length - missing.length}/${entries.length}개 준비됨 (${root})`);
if (pngOnly.length) console.log(`(PNG로 들어 있는 이미지 ${pngOnly.length}개: 동작은 하지만 WebP로 바꾸면 용량이 줄어듭니다)`);
if (missing.length) {
  console.log('\n빠진 파일 (없어도 게임은 대체 그래픽으로 동작합니다):');
  for (const [id, v] of missing) console.log(`  - ${v.file.padEnd(42)} ${v.size}${v.transparent ? ' 투명배경' : ''}  [${id}]`);
}
