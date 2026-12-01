import type { TeachingBook } from '../../services/teachingMaterials';

/**
 * HSG Grade 9 — a separate shelf from the grade-10 entrance course, because the
 * two exams ask for different things: the entrance paper tests the twelve
 * grammar units, while the gifted-student paper is built out of task types
 * (word formation, sentence transformation, cloze, error correction, writing).
 *
 * Lessons here follow the same deck rhythm as Grammar Grade 9 — theory, then a
 * 30 + 30 drill bank served in sets of ten — so both shelves share one schema,
 * one pass rule and one progress record. Theory is never copied across: an HSG
 * lesson points back to the relevant grammar lesson instead of repeating it.
 *
 * Every lesson starts as `planned`; flipping one to `ready` is all it takes for
 * it to appear unlocked in the library.
 */
export const HSG_BOOK: TeachingBook = {
  id: 'hsg-grade-9',
  slug: 'hsg-grade-9',
  title: 'HSG Grade 9',
  subtitle: 'Ôn thi học sinh giỏi lớp 9 — luyện theo đúng các dạng bài của đề thi.',
  level: 'Lớp 9 · B1–B2',
  tone: 'amber',
  skills: [
    {
      id: 'vocabulary',
      title: 'Chuyên đề 1 · Ngữ âm & từ vựng nâng cao',
      pages: '01–04',
      units: [
        {
          id: 'vocabulary-1',
          title: 'Bài 1 · Phát âm & trọng âm',
          lessons: [
            {
              id: 'hsg-g9-pronunciation-stress',
              file: 'vocabulary/unit-1/01-pronunciation-and-stress',
              title: 'Bài 1 · Pronunciation & stress',
              subtitle: 'Chọn từ có cách phát âm hoặc trọng âm khác',
              pages: '1',
              status: 'ready',
            },
          ],
        },
        {
          id: 'vocabulary-2',
          title: 'Bài 2 · Cấu tạo từ',
          lessons: [
            {
              id: 'hsg-g9-word-formation',
              file: 'vocabulary/unit-2/02-word-formation',
              title: 'Bài 2 · Word formation',
              subtitle: 'Tiền tố, hậu tố và chọn đúng dạng từ trong câu',
              pages: '2',
              status: 'ready',
            },
          ],
        },
        {
          id: 'vocabulary-3',
          title: 'Bài 3 · Collocation & cụm động từ',
          lessons: [
            {
              id: 'hsg-g9-collocations',
              file: 'vocabulary/unit-3/03-collocations-and-phrasal-verbs',
              title: 'Bài 3 · Collocations & phrasal verbs',
              subtitle: 'Cặp từ đi với nhau và cụm động từ hay gặp trong đề',
              pages: '3',
              status: 'ready',
            },
          ],
        },
        {
          id: 'vocabulary-4',
          title: 'Bài 4 · Thành ngữ & cụm cố định',
          lessons: [
            {
              id: 'hsg-g9-idioms',
              file: 'vocabulary/unit-4/04-idioms-and-expressions',
              title: 'Bài 4 · Idioms & expressions',
              subtitle: 'Thành ngữ, tục ngữ và cụm cố định thường thi',
              pages: '4',
              status: 'ready',
            },
          ],
        },
      ],
    },
    {
      id: 'grammar',
      title: 'Chuyên đề 2 · Ngữ pháp nâng cao & biến đổi câu',
      pages: '05–08',
      units: [
        {
          id: 'grammar-5',
          title: 'Bài 5 · Dạng động từ nâng cao',
          lessons: [
            {
              id: 'hsg-g9-advanced-verb-forms',
              file: 'grammar/unit-5/05-advanced-verb-forms',
              title: 'Bài 5 · Advanced verb forms',
              subtitle: 'Phối thì, giả định cách và động từ khuyết thiếu nâng cao',
              pages: '5',
              status: 'ready',
            },
          ],
        },
        {
          id: 'grammar-6',
          title: 'Bài 6 · Biến đổi câu',
          lessons: [
            {
              id: 'hsg-g9-sentence-transformation',
              file: 'grammar/unit-6/06-sentence-transformation',
              title: 'Bài 6 · Sentence transformation',
              subtitle: 'Viết lại câu giữ nguyên nghĩa với từ cho trước',
              pages: '6',
              status: 'ready',
            },
          ],
        },
        {
          id: 'grammar-7',
          title: 'Bài 7 · Giới từ, mạo từ & từ nối nâng cao',
          lessons: [
            {
              id: 'hsg-g9-prepositions-connectors',
              file: 'grammar/unit-7/07-prepositions-articles-connectors',
              title: 'Bài 7 · Prepositions, articles & connectors',
              subtitle: 'Giới từ đi kèm, mạo từ và liên kết câu trong đề HSG',
              pages: '7',
              status: 'ready',
            },
          ],
        },
        {
          id: 'grammar-8',
          title: 'Bài 8 · Đảo ngữ & nhấn mạnh',
          lessons: [
            {
              id: 'hsg-g9-inversion-emphasis',
              file: 'grammar/unit-8/08-inversion-and-emphasis',
              title: 'Bài 8 · Inversion & emphasis',
              subtitle: 'Đảo ngữ, câu chẻ và các cấu trúc nhấn mạnh',
              pages: '8',
              status: 'ready',
            },
          ],
        },
      ],
    },
    {
      id: 'skills',
      title: 'Chuyên đề 3 · Đọc & viết',
      pages: '09–12',
      units: [
        {
          id: 'skills-9',
          title: 'Bài 9 · Cloze test',
          lessons: [
            {
              id: 'hsg-g9-cloze',
              file: 'skills/unit-9/09-cloze-test',
              title: 'Bài 9 · Cloze test',
              subtitle: 'Điền từ vào đoạn văn — chọn theo nghĩa và theo loại từ',
              pages: '9',
              status: 'ready',
            },
          ],
        },
        {
          id: 'skills-10',
          title: 'Bài 10 · Sửa lỗi',
          lessons: [
            {
              id: 'hsg-g9-error-correction',
              file: 'skills/unit-10/10-error-correction',
              title: 'Bài 10 · Error correction',
              subtitle: 'Tìm và sửa lỗi sai trong câu và trong đoạn văn',
              pages: '10',
              status: 'ready',
            },
          ],
        },
        {
          id: 'skills-11',
          title: 'Bài 11 · Đọc hiểu',
          lessons: [
            {
              id: 'hsg-g9-reading',
              file: 'skills/unit-11/11-reading-comprehension',
              title: 'Bài 11 · Reading comprehension',
              subtitle: 'Đọc hiểu và trả lời câu hỏi ở mức B1–B2',
              pages: '11',
              status: 'ready',
            },
          ],
        },
        {
          id: 'skills-12',
          title: 'Bài 12 · Viết',
          lessons: [
            {
              id: 'hsg-g9-writing',
              file: 'skills/unit-12/12-writing',
              title: 'Bài 12 · Writing',
              subtitle: 'Viết đoạn và viết thư theo gợi ý của đề HSG',
              pages: '12',
              status: 'ready',
            },
          ],
        },
      ],
    },
    {
      id: 'exam',
      title: 'Chuyên đề 4 · Luyện đề HSG',
      pages: '13–14',
      units: [
        {
          id: 'exam-13',
          title: 'Đề 1 · HSG paper A',
          lessons: [
            {
              id: 'hsg-g9-paper-a',
              file: 'exam/unit-13/13-hsg-paper-a',
              title: 'Đề 1 · HSG paper A',
              subtitle: 'Đề tổng hợp theo cấu trúc đề thi học sinh giỏi',
              pages: '13',
              status: 'ready',
            },
          ],
        },
        {
          id: 'exam-14',
          title: 'Đề 2 · HSG paper B',
          lessons: [
            {
              id: 'hsg-g9-paper-b',
              file: 'exam/unit-14/14-hsg-paper-b',
              title: 'Đề 2 · HSG paper B',
              subtitle: 'Đề tổng hợp theo cấu trúc đề thi học sinh giỏi',
              pages: '14',
              status: 'ready',
            },
          ],
        },
      ],
    },
  ],
};
