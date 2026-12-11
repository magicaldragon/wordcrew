/**
 * Exports a mixed paper as .docx, A4 portrait, and its answer key as a second file.
 *
 * Generated with the `docx` library in the browser: the teacher gets a real Word
 * document (not a screenshot of a web page), so they can still adjust wording, add the
 * school's letterhead or change the font after export.
 *
 * The answer key is built from the *rendered* variant, i.e. after the options were
 * shuffled — the letter it prints is the letter that is correct in that code.
 */

import {
  AlignmentType,
  BorderStyle,
  Document,
  Footer,
  Header,
  PageNumber,
  Packer,
  Paragraph,
  Table,
  TableCell,
  TableLayoutType,
  TableRow,
  TextRun,
  VerticalAlign,
  WidthType,
  convertMillimetersToTwip,
} from 'docx';
import type { ExamDocMeta, RenderedQuestion, VariantDoc } from './examBank';

export type { ExamDocMeta };

const FONT = 'Times New Roman';
const LETTERS = 'ABCDEFGH';

const noBorders = {
  top: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
  bottom: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
  left: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
  right: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
  insideHorizontal: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
  insideVertical: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
};

const pageProperties = {
  size: {
    width: convertMillimetersToTwip(210),
    height: convertMillimetersToTwip(297),
  },
  margin: {
    top: convertMillimetersToTwip(20),
    bottom: convertMillimetersToTwip(20),
    left: convertMillimetersToTwip(25),
    right: convertMillimetersToTwip(15),
  },
};

const headerFor = (meta: ExamDocMeta, code: string): Header =>
  new Header({
    children: [
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        layout: TableLayoutType.FIXED,
        borders: noBorders,
        rows: [
          new TableRow({
            children: [
              new TableCell({
                width: { size: 60, type: WidthType.PERCENTAGE },
                borders: noBorders,
                children: [
                  new Paragraph({
                    alignment: AlignmentType.CENTER,
                    children: [new TextRun({ text: meta.school || ' ', font: FONT, size: 18, italics: true })],
                  }),
                  new Paragraph({
                    alignment: AlignmentType.CENTER,
                    children: [new TextRun({ text: meta.teacher || ' ', font: FONT, size: 18, italics: true })],
                  }),
                ],
              }),
              new TableCell({
                width: { size: 40, type: WidthType.PERCENTAGE },
                borders: noBorders,
                verticalAlign: VerticalAlign.CENTER,
                children: [
                  new Paragraph({
                    alignment: AlignmentType.RIGHT,
                    children: [
                      new TextRun({ text: 'Mã đề: ', font: FONT, size: 22 }),
                      new TextRun({ text: code, font: FONT, size: 22, bold: true }),
                    ],
                  }),
                ],
              }),
            ],
          }),
        ],
      }),
    ],
  });

const footerFor = (): Footer =>
  new Footer({
    children: [
      new Paragraph({
        alignment: AlignmentType.CENTER,
        children: [
          new TextRun({ text: 'Trang ', font: FONT, size: 18 }),
          new TextRun({ children: [PageNumber.CURRENT], font: FONT, size: 18 }),
        ],
      }),
    ],
  });

const choicesTable = (choices: string[]): Table => {
  const columns = choices.length % 2 === 0 ? 2 : 1;
  const rows: TableRow[] = [];
  for (let index = 0; index < choices.length; index += columns) {
    const cells: TableCell[] = [];
    for (let column = 0; column < columns; column += 1) {
      const choiceIndex = index + column;
      const text = choices[choiceIndex];
      cells.push(
        new TableCell({
          width: { size: 100 / columns, type: WidthType.PERCENTAGE },
          borders: noBorders,
          margins: { top: 20, bottom: 20, left: 0, right: 80 },
          children: [
            new Paragraph({
              spacing: { after: 0 },
              children: [
                new TextRun({ text: `${LETTERS[choiceIndex]}. `, font: FONT, size: 24 }),
                new TextRun({ text: text ?? '', font: FONT, size: 24 }),
              ],
            }),
          ],
        }),
      );
    }
    rows.push(new TableRow({ children: cells }));
  }

  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    layout: TableLayoutType.FIXED,
    borders: noBorders,
    rows,
  });
};

const questionBlocks = (questions: RenderedQuestion[]): (Paragraph | Table)[] => {
  const blocks: (Paragraph | Table)[] = [];
  questions.forEach((question, index) => {
    blocks.push(
      new Paragraph({
        spacing: { before: 120, after: 40 },
        indent: { left: convertMillimetersToTwip(6), hanging: convertMillimetersToTwip(6) },
        children: [
          new TextRun({ text: `Câu ${index + 1}. `, font: FONT, size: 24, bold: true }),
          new TextRun({ text: question.prompt, font: FONT, size: 24 }),
        ],
      }),
    );
    if (question.choices.length > 0) blocks.push(choicesTable(question.choices));
  });
  return blocks;
};

const buildDocument = (children: (Paragraph | Table)[], meta: ExamDocMeta, code: string): Document =>
  new Document({
    styles: {
      default: { document: { run: { font: FONT, size: 24 } } },
    },
    sections: [
      {
        properties: { page: pageProperties },
        headers: { default: headerFor(meta, code) },
        footers: { default: footerFor() },
        children,
      },
    ],
  });

export const buildExamDocx = async (variant: VariantDoc, meta: ExamDocMeta): Promise<Blob> => {
  const children: (Paragraph | Table)[] = [
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 60 },
      children: [new TextRun({ text: meta.title.toUpperCase(), font: FONT, size: 28, bold: true })],
    }),
  ];

  const subtitle = [meta.subject, meta.grade].filter(Boolean).join(' – ');
  if (subtitle) {
    children.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        children: [new TextRun({ text: subtitle, font: FONT, size: 22, italics: true })],
      }),
    );
  }
  if (meta.durationMinutes > 0) {
    children.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { after: 60 },
        children: [
          new TextRun({ text: `Thời gian làm bài: ${meta.durationMinutes} phút`, font: FONT, size: 22, italics: true }),
        ],
      }),
    );
  }

  if (meta.instructions) {
    children.push(
      new Paragraph({
        spacing: { before: 60, after: 60 },
        children: [new TextRun({ text: meta.instructions, font: FONT, size: 22 })],
      }),
    );
  }

  children.push(
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 60, after: 120 },
      children: [
        new TextRun({ text: 'Họ và tên: ....................................................   Lớp: ..............', font: FONT, size: 22 }),
      ],
      border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: '000000', space: 4 } },
    }),
  );

  children.push(...questionBlocks(variant.questions));

  return Packer.toBlob(buildDocument(children, meta, variant.code));
};

export const buildAnswerKeyDocx = async (variant: VariantDoc, meta: ExamDocMeta): Promise<Blob> => {
  const hasExplanation = variant.questions.some((question) => Boolean(question.explanation));
  const columns = hasExplanation ? 3 : 2;

  const cell = (text: string, bold = false, widthPercent = 100 / columns) =>
    new TableCell({
      width: { size: widthPercent, type: WidthType.PERCENTAGE },
      margins: { top: 40, bottom: 40, left: 80, right: 80 },
      children: [
        new Paragraph({
          children: [new TextRun({ text, font: FONT, size: 22, bold })],
        }),
      ],
    });

  const head = new TableRow({
    tableHeader: true,
    children: [
      cell('Câu', true),
      cell('Đáp án', true),
      ...(hasExplanation ? [cell('Giải thích', true)] : []),
    ],
  });

  const rows = variant.questions.map(
    (question, index) =>
      new TableRow({
        children: [
          cell(String(index + 1)),
          cell(LETTERS[question.answer] ?? '?', true),
          ...(hasExplanation ? [cell(question.explanation ?? '')] : []),
        ],
      }),
  );

  const children: (Paragraph | Table)[] = [
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 120 },
      children: [
        new TextRun({ text: `ĐÁP ÁN – MÃ ĐỀ ${variant.code}`, font: FONT, size: 28, bold: true }),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 120 },
      children: [new TextRun({ text: meta.title, font: FONT, size: 22, italics: true })],
    }),
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      layout: TableLayoutType.FIXED,
      rows: [head, ...rows],
    }),
  ];

  return Packer.toBlob(buildDocument(children, meta, variant.code));
};

export const safeFilename = (value: string): string =>
  value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .replace(/[^A-Za-z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80) || 'exam';

export const downloadBlob = (blob: Blob, filename: string): void => {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  // Give the browser a tick to start the download before releasing the blob.
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
};
