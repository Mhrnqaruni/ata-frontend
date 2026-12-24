// Builds a printable PDF with no library: draws page elements as JPEGs and puts one on each A4 page.
// Area: family

/**
 * A tiny PDF writer for printable reports: each page is one JPEG drawn full-page on A4.
 * No library needed; html-to-image (already in the app) turns each page element into a JPEG.
 */
import { getFontEmbedCSS, toJpeg } from 'html-to-image';

const A4 = [595.28, 841.89]; // points

function dataUrlBytes(url) {
  const b64 = url.slice(url.indexOf(',') + 1);
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) out[i] = bin.charCodeAt(i);
  return out;
}

function jpegSize(bytes) {
  // Walk the JPEG markers to the first SOFn frame header to read width and height.
  let i = 2;
  while (i < bytes.length) {
    if (bytes[i] !== 0xff) {
      i += 1;
      continue;
    }
    const marker = bytes[i + 1];
    const len = (bytes[i + 2] << 8) + bytes[i + 3];
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker))
      return { h: (bytes[i + 5] << 8) + bytes[i + 6], w: (bytes[i + 7] << 8) + bytes[i + 8] };
    i += 2 + len;
  }
  throw new Error('Not a JPEG');
}

/** Build a PDF (Blob) from JPEG images, one per A4 page. */
export function jpegsToPdf(images) {
  const enc = new TextEncoder();
  const parts = [];
  const offsets = [];
  let size = 0;
  const push = (chunk) => {
    const b = typeof chunk === 'string' ? enc.encode(chunk) : chunk;
    parts.push(b);
    size += b.length;
  };
  const obj = (n, body) => {
    offsets[n] = size;
    push(`${n} 0 obj\n`);
    body();
    push('\nendobj\n');
  };
  push('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');
  const n = images.length;
  const pageIds = images.map((_, k) => 3 + k * 3);
  obj(1, () => push('<< /Type /Catalog /Pages 2 0 R >>'));
  obj(2, () => push(`<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${n} >>`));
  images.forEach((bytes, k) => {
    const page = 3 + k * 3,
      img = page + 1,
      content = page + 2;
    const { w, h } = jpegSize(bytes);
    obj(page, () =>
      push(
        `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${A4[0]} ${A4[1]}] /Resources << /XObject << /Im${k} ${img} 0 R >> >> /Contents ${content} 0 R >>`
      )
    );
    obj(img, () => {
      push(
        `<< /Type /XObject /Subtype /Image /Width ${w} /Height ${h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${bytes.length} >>\nstream\n`
      );
      push(bytes);
      push('\nendstream');
    });
    const draw = `q ${A4[0]} 0 0 ${A4[1]} 0 0 cm /Im${k} Do Q`;
    obj(content, () => push(`<< /Length ${draw.length} >>\nstream\n${draw}\nendstream`));
  });
  const xref = size;
  const count = 3 + n * 3;
  push(`xref\n0 ${count}\n0000000000 65535 f \n`);
  for (let k = 1; k < count; k += 1) push(`${String(offsets[k]).padStart(10, '0')} 00000 n \n`);
  push(`trailer\n<< /Size ${count} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`);
  return new Blob(parts, { type: 'application/pdf' });
}

const SIDES = ['top', 'right', 'bottom', 'left'];
// What a paper's look is made of. By itself the library copies some 400 values for each small piece of a formula. Heights
// aren't among them: it draws the letters a little smaller, so a line may need less room than it was measured with.
const LOOK = [
  ...'display position width min-width min-height max-width max-height box-sizing overflow-x overflow-y'.split(' '),
  ...'font-family font-size font-style font-weight font-variant-numeric line-height letter-spacing color'.split(' '),
  ...'text-align text-overflow text-rendering white-space vertical-align overflow-wrap direction'.split(' '),
  ...'unicode-bidi content'.split(' '),
  ...'align-items align-self justify-content justify-items flex flex-direction flex-wrap column-gap row-gap'.split(' '),
  ...'grid-template-columns grid-column-start grid-column-end table-layout border-collapse list-style-type'.split(' '),
  ...'background-color background-image background-position background-size fill stroke'.split(' '),
  ...SIDES.flatMap((side) => [side, `margin-${side}`, `padding-${side}`]),
  ...SIDES.flatMap((side) => ['width', 'style', 'color'].map((part) => `border-${side}-${part}`)),
  ...['top-left', 'top-right', 'bottom-left', 'bottom-right'].map((corner) => `border-${corner}-radius`),
];

/** One sign that a drawing can't hold (half an emoji, a sign without a shape) would stop the whole paper. */
function withoutStraySigns(element) {
  const texts = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  while (texts.nextNode()) {
    const clean = texts.currentNode.data.replace(/(?![\n\t])[\p{Cc}\p{Cs}\uFFFE\uFFFF]/gu, '');
    if (clean !== texts.currentNode.data) texts.currentNode.data = clean;
  }
}

/** Draws page elements (each laid out at A4 proportions), one after the other. Gives back their JPEGs, as bytes. */
export async function drawPages(elements) {
  const look = {
    quality: 0.92,
    pixelRatio: 2,
    backgroundColor: '#ffffff',
    cacheBust: false,
    includeStyleProperties: LOOK,
    filter: (node) => !node.classList?.contains('katex-mathml'), // a formula's second copy, for screen readers
  };
  for (const element of elements) withoutStraySigns(element);
  look.fontEmbedCSS = await getFontEmbedCSS(elements[0].parentNode); // the letters of them all, read once
  // Safari may draw the very first page before its letters are there: known of the library, so that one is drawn twice.
  if (/apple/i.test(navigator.vendor)) await toJpeg(elements[0], look);
  const images = [];
  for (const element of elements) images.push(dataUrlBytes(await toJpeg(element, look)));
  return images;
}
