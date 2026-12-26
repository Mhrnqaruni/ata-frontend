// Where a paper goes (Phase 1.71's follow-up, C9): into the phone's own window with WhatsApp, Mail and Print, to the
// printer, or into a file. The first three do what assessments/phone/shareFile.js of Phase 1.72 does.
// Area: family

export const canShare = (file) => Boolean(navigator.share && navigator.canShare?.({ files: [file] }));

/** 'shared', 'cancelled' (the parent closed the phone's window) or 'refused'. Call it from the press itself. */
export async function shareFile(file) {
  try {
    await navigator.share({ files: [file] });
    return 'shared';
  } catch (error) {
    return error?.name === 'AbortError' ? 'cancelled' : 'refused';
  }
}

export function saveFile(file) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(file);
  link.download = file.name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 4000);
}

const ON_PAPER =
  '@page { size: A4; margin: 0 } body { margin: 0 } img { display: block; width: 210mm; height: 296.5mm } img + img { break-before: page }';

/** Prints the pages' pictures, each on a sheet: from a page of their own, so that nothing of the app is on the paper. */
export async function printPages(pictures, name) {
  document.getElementById('pp-print')?.remove(); // the one before
  const frame = document.createElement('iframe');
  frame.id = 'pp-print';
  frame.style.cssText = 'position:fixed;left:-10px;width:1px;height:1px;border:0';
  document.body.append(frame);
  const page = frame.contentDocument;
  page.title = name;
  const look = page.createElement('style');
  look.textContent = ON_PAPER;
  page.head.append(look);
  const pages = pictures.map((src) => Object.assign(page.createElement('img'), { src }));
  page.body.append(...pages);
  await Promise.all(pages.map((img) => img.decode()));
  frame.contentWindow.focus();
  frame.contentWindow.print();
}
