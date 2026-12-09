// Social preview images (1200×630) in the logo's style: logo blue, white type, logo square top left.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';

const BLUE = '#3F59FF';
const logo = readFileSync(join(process.cwd(), 'public/images/heidelberg-run.svg'), 'utf8')
  .replace(/^<svg[^>]*>/, '<g fill="none">')
  .replace(/<\/svg>\s*$/, '</g>');

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Greedy line wrap by character count (good enough for bold sans at a fixed size). */
function wrap(text: string, max: number, lines: number): string[] {
  const out: string[] = [];
  let cur = '';
  for (const w of text.split(/\s+/)) {
    if ((cur + ' ' + w).trim().length > max && cur) {
      out.push(cur);
      cur = w;
    } else cur = (cur + ' ' + w).trim();
  }
  if (cur) out.push(cur);
  if (out.length > lines) {
    out.length = lines;
    out[lines - 1] = out[lines - 1].replace(/\s*\S*$/, '') + ' …';
  }
  return out;
}

export async function ogImage(title: string, lines: string[]): Promise<Buffer> {
  const big = title.length > 40 ? 64 : 76;
  const t = wrap(title, big === 64 ? 30 : 26, 3);
  const font = `font-family="Inter, 'DejaVu Sans', Arial, sans-serif"`;
  const titleY = 310;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <rect width="1200" height="630" fill="${BLUE}"/>
  <svg x="64" y="56" width="150" height="150" viewBox="0 0 465 465">${logo}</svg>
  ${t.map((l, i) => `<text x="72" y="${titleY + i * (big + 12)}" ${font} font-size="${big}" font-weight="800" fill="#fff">${esc(l)}</text>`).join('\n  ')}
  ${lines
    .map((l, i) => `<text x="72" y="${titleY + t.length * (big + 12) + 10 + i * 54}" ${font} font-size="40" font-weight="500" fill="#fff" fill-opacity="0.9">${esc(l)}</text>`)
    .join('\n  ')}
</svg>`;
  return sharp(Buffer.from(svg)).png({ compressionLevel: 9 }).toBuffer();
}
