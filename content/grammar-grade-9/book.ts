import type { TeachingBook } from '../../services/teachingMaterials';

/**
 * Grammar Grade 9 — a four-stage revision course for the Vietnamese grade-10
 * entrance exam.
 *
 * Every lesson follows the same rhythm: theory with examples, two graded
 * randomised drills (30 basic + 30 advanced, split into three sets of ten) and
 * a quick check. The mock tests at the end follow the same pattern, so a class
 * can redo a paper and rarely meet the same ten questions twice.
 */
export const GRAMMAR_BOOK: TeachingBook = {
  id: 'grammar-grade-9',
  slug: 'grammar-grade-9',
  title: 'Grammar Grade 9',
  subtitle: 'Ôn thi THCS vào lớp 10 — lý thuyết trọng tâm, luyện tập phân loại và đề kiểm tra.',
  level: 'Lớp 9 · A2–B1',
  tone: 'indigo',
  skills: [
    {
      id: 'tenses',
      title: 'Chuyên đề 1 · Thì & dạng động từ',
      pages: '01–04',
      units: [
        {
          id: 'tenses-1',
          title: 'Bài 1 · Các thì hiện tại',
          lessons: [
            {
              id: 'grammar-g9-present-tenses',
              file: 'tenses/unit-1/01-present-tenses',
              title: 'Bài 1 · Present tenses',
              subtitle: 'Hiện tại đơn, hiện tại tiếp diễn & hiện tại hoàn thành',
              pages: '1',
              status: 'ready',
            },
          ],
        },
        {
          id: 'tenses-2',
          title: 'Bài 2 · Các thì quá khứ',
          lessons: [
            {
              id: 'grammar-g9-past-tenses',
              file: 'tenses/unit-2/02-past-tenses',
              title: 'Bài 2 · Past tenses',
              subtitle: 'Quá khứ đơn, quá khứ tiếp diễn & quá khứ hoàn thành',
              pages: '2',
              status: 'ready',
            },
          ],
        },
        {
          id: 'tenses-3',
          title: 'Bài 3 · Tương lai & câu điều kiện',
          lessons: [
            {
              id: 'grammar-g9-future-conditionals',
              file: 'tenses/unit-3/03-future-and-conditionals',
              title: 'Bài 3 · Future & conditionals',
              subtitle: 'Will, be going to, câu điều kiện loại 1 & loại 2',
              pages: '3',
              status: 'ready',
            },
          ],
        },
        {
          id: 'tenses-4',
          title: 'Bài 4 · Danh động từ & động từ nguyên thể',
          lessons: [
            {
              id: 'grammar-g9-gerunds-infinitives',
              file: 'tenses/unit-4/04-gerunds-and-infinitives',
              title: 'Bài 4 · Gerunds & infinitives',
              subtitle: 'V-ing hay to-V — chọn đúng sau mỗi động từ',
              pages: '4',
              status: 'ready',
            },
          ],
        },
      ],
    },
    {
      id: 'sentences',
      title: 'Chuyên đề 2 · Câu & mệnh đề',
      pages: '05–07',
      units: [
        {
          id: 'sentences-5',
          title: 'Bài 5 · Câu bị động',
          lessons: [
            {
              id: 'grammar-g9-passive-voice',
              file: 'sentences/unit-5/05-passive-voice',
              title: 'Bài 5 · Passive voice',
              subtitle: 'Câu bị động qua các thì và cấu trúc đặc biệt',
              pages: '5',
              status: 'ready',
            },
          ],
        },
        {
          id: 'sentences-6',
          title: 'Bài 6 · Mệnh đề quan hệ',
          lessons: [
            {
              id: 'grammar-g9-relative-clauses',
              file: 'sentences/unit-6/06-relative-clauses',
              title: 'Bài 6 · Relative clauses',
              subtitle: 'Đại từ quan hệ, mệnh đề xác định & không xác định',
              pages: '6',
              status: 'ready',
            },
          ],
        },
        {
          id: 'sentences-7',
          title: 'Bài 7 · Câu tường thuật',
          lessons: [
            {
              id: 'grammar-g9-reported-speech',
              file: 'sentences/unit-7/07-reported-speech',
              title: 'Bài 7 · Reported speech',
              subtitle: 'Tường thuật câu nói, câu hỏi & mệnh lệnh',
              pages: '7',
              status: 'ready',
            },
          ],
        },
      ],
    },
    {
      id: 'word-classes',
      title: 'Chuyên đề 3 · Từ loại & liên kết',
      pages: '08–10',
      units: [
        {
          id: 'word-classes-8',
          title: 'Bài 8 · Động từ khuyết thiếu',
          lessons: [
            {
              id: 'grammar-g9-modal-verbs',
              file: 'word-classes/unit-8/08-modal-verbs',
              title: 'Bài 8 · Modal verbs',
              subtitle: 'Can, must, should, may… và mức độ chắc chắn',
              pages: '8',
              status: 'ready',
            },
          ],
        },
        {
          id: 'word-classes-9',
          title: 'Bài 9 · So sánh, mạo từ & lượng từ',
          lessons: [
            {
              id: 'grammar-g9-comparisons-articles',
              file: 'word-classes/unit-9/09-comparisons-articles-quantifiers',
              title: 'Bài 9 · Comparisons, articles & quantifiers',
              subtitle: 'So sánh, mạo từ và lượng từ trong đề thi',
              pages: '9',
              status: 'ready',
            },
          ],
        },
        {
          id: 'word-classes-10',
          title: 'Bài 10 · Giới từ, cụm động từ & cấu tạo từ',
          lessons: [
            {
              id: 'grammar-g9-prepositions-word-formation',
              file: 'word-classes/unit-10/10-prepositions-phrasal-verbs-word-formation',
              title: 'Bài 10 · Prepositions & word formation',
              subtitle: 'Giới từ, cụm động từ và cấu tạo từ',
              pages: '10',
              status: 'ready',
            },
          ],
        },
      ],
    },
    {
      id: 'exam',
      title: 'Chuyên đề 4 · Luyện đề vào lớp 10',
      pages: '11–12',
      units: [
        {
          id: 'exam-11',
          title: 'Đề 1 · Mock test A',
          lessons: [
            {
              id: 'grammar-g9-mock-test-a',
              file: 'exam/unit-11/11-mock-test-a',
              title: 'Đề 1 · Mock test A',
              subtitle: 'Đề tổng hợp 60 câu · 30 cơ bản + 30 nâng cao',
              pages: '11',
              status: 'ready',
            },
          ],
        },
        {
          id: 'exam-12',
          title: 'Đề 2 · Mock test B',
          lessons: [
            {
              id: 'grammar-g9-mock-test-b',
              file: 'exam/unit-12/12-mock-test-b',
              title: 'Đề 2 · Mock test B',
              subtitle: 'Đề tổng hợp 60 câu · 30 cơ bản + 30 nâng cao',
              pages: '12',
              status: 'ready',
            },
          ],
        },
      ],
    },
  ],
};
