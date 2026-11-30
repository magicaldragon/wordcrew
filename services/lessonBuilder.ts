/**
 * Client-side PDF intake for the lesson builder.
 *
 * The coursebook PDFs teachers use are usually scans, so text extraction is best
 * effort: the page image is what actually ends up on the slide. Rendering happens
 * on a canvas, which keeps the whole feature offline and avoids uploading a
 * coursebook to a third-party service.
 */

import * as pdfjs from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

export interface RenderedPdfPage {
  pageNumber: number;
  /** JPEG data URL. */
  image: string;
  /** Extracted text, empty for scanned pages. */
  text: string;
}

const MAX_RENDER_WIDTH = 1500;

export const readPdfPageCount = async (file: File): Promise<number> => {
  const data = new Uint8Array(await file.arrayBuffer());
  const task = pdfjs.getDocument({ data });
  const pdf = await task.promise;
  const count = pdf.numPages;
  await task.destroy();
  return count;
};

export const renderPdfPages = async (
  file: File,
  from: number,
  to: number,
  onProgress?: (done: number, total: number) => void,
): Promise<RenderedPdfPage[]> => {
  const data = new Uint8Array(await file.arrayBuffer());
  const task = pdfjs.getDocument({ data });
  const pdf = await task.promise;
  const start = Math.max(1, Math.min(from, pdf.numPages));
  const end = Math.max(start, Math.min(to, pdf.numPages));
  const total = end - start + 1;
  const pages: RenderedPdfPage[] = [];

  try {
    for (let pageNumber = start; pageNumber <= end; pageNumber += 1) {
      const page = await pdf.getPage(pageNumber);
      const base = page.getViewport({ scale: 1 });
      const scale = Math.min(2.4, Math.max(1, MAX_RENDER_WIDTH / base.width));
      const viewport = page.getViewport({ scale });
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(viewport.width);
      canvas.height = Math.round(viewport.height);
      await page.render({ canvas, viewport }).promise;

      let text = '';
      try {
        const content = await page.getTextContent();
        text = content.items
          .map((item) => ('str' in item ? item.str : ''))
          .join(' ')
          .replace(/\s+/g, ' ')
          .trim();
      } catch {
        /* Scanned page — no text layer to read. */
      }

      pages.push({ pageNumber, image: canvas.toDataURL('image/jpeg', 0.84), text });
      onProgress?.(pages.length, total);
    }
  } finally {
    await task.destroy();
  }

  return pages;
};

export const fileToDataUrl = (file: File): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(reader.error ?? new Error('Could not read that file.'));
    reader.readAsDataURL(file);
  });
