/**
 * Client-side PDF intake for the lesson builder.
 *
 * Slides are rebuilt from the page text, never from a screenshot, so the class
 * gets a native outline instead of a photographed page. Everything happens in
 * the browser: the coursebook never leaves the teacher's device.
 */

import * as pdfjs from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

export interface ExtractedPdfPage {
  pageNumber: number;
  /** Text with one visual line per row. Empty for scanned pages. */
  text: string;
}

const openPdf = async (file: File) => {
  const data = new Uint8Array(await file.arrayBuffer());
  const task = pdfjs.getDocument({ data });
  const pdf = await task.promise;
  return { task, pdf };
};

export const readPdfPageCount = async (file: File): Promise<number> => {
  const { task, pdf } = await openPdf(file);
  const count = pdf.numPages;
  await task.destroy();
  return count;
};

/** Text items that share a baseline belong to the same printed line. */
const itemsToLines = (items: Array<{ str: string; transform: number[] }>): string => {
  const lines: Array<{ y: number; parts: Array<{ x: number; str: string }> }> = [];
  for (const item of items) {
    const value = item.str.trim();
    if (!value) continue;
    const x = item.transform[4] ?? 0;
    const y = item.transform[5] ?? 0;
    const line = lines.find((candidate) => Math.abs(candidate.y - y) < 2.5);
    if (line) line.parts.push({ x, str: value });
    else lines.push({ y, parts: [{ x, str: value }] });
  }
  return lines
    .sort((a, b) => b.y - a.y)
    .map((line) =>
      line.parts
        .sort((a, b) => a.x - b.x)
        .map((part) => part.str)
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim(),
    )
    .filter(Boolean)
    .join('\n');
};

export const extractPdfPages = async (
  file: File,
  from: number,
  to: number,
  onProgress?: (done: number, total: number) => void,
): Promise<ExtractedPdfPage[]> => {
  const { task, pdf } = await openPdf(file);
  const start = Math.max(1, Math.min(from, pdf.numPages));
  const end = Math.max(start, Math.min(to, pdf.numPages));
  const total = end - start + 1;
  const pages: ExtractedPdfPage[] = [];

  try {
    for (let pageNumber = start; pageNumber <= end; pageNumber += 1) {
      const page = await pdf.getPage(pageNumber);
      let text = '';
      try {
        const content = await page.getTextContent();
        text = itemsToLines(content.items.filter((item) => 'str' in item) as Array<{ str: string; transform: number[] }>);
      } catch {
        /* Scanned page — there is no text layer to read. */
      }
      pages.push({ pageNumber, text });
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
