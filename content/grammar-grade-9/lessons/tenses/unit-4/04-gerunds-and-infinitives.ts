import type { TeachingLesson } from '../../../../../services/teachingMaterials';

/**
 * Bài 4 — Danh động từ và động từ nguyên thể.
 *
 * Hai drill block dùng chung một ngân hàng câu hỏi chia theo tháp nhận thức;
 * mỗi lượt làm bài chỉ phục vụ 10 câu và được xáo lại hoàn toàn.
 */
const lesson: TeachingLesson = {
  id: 'grammar-g9-gerunds-infinitives',
  title: 'Bài 4 · Gerunds & infinitives',
  subtitle: 'V-ing hay to-V — chọn đúng sau mỗi động từ',
  source: 'Grammar Grade 9',
  level: 'Lớp 9 · A2–B1',
  pages: '4',
  duration: '30–35 phút',
  createdAt: Date.UTC(2026, 11, 1),
  builtIn: true,
  slides: [
    {
      id: 'cover',
      kicker: 'Bài 4 · Chuyên đề 1 · Thì & dạng động từ',
      title: 'V-ing hay to-V — chọn đúng sau mỗi động từ',
      lead: 'Không có quy tắc chung cho mọi động từ, nên cách học hiệu quả nhất là ghi nhớ theo nhóm và nhận ra động từ đứng trước.',
      blocks: [
        {
          kind: 'cards',
          items: [
            { title: 'V + V-ing', body: 'enjoy, mind, avoid, suggest, finish, keep… nhóm động từ luôn đi với V-ing.' },
            { title: 'V + to-V', body: 'want, decide, hope, plan, promise, refuse… nhóm động từ luôn đi với to-V.' },
            { title: 'Đổi nghĩa', body: 'stop, remember, forget, try, need… đổi nghĩa tùy theo V-ing hay to-V.' },
          ],
        },
        {
          kind: 'callout',
          tone: 'goal',
          title: 'Mục tiêu bài học',
          body: 'Nhận diện động từ đứng trước để chọn V-ing hay to-V, và phân biệt nghĩa khi cùng một động từ đi với hai dạng.',
        },
      ],
      notes:
        'Khởi động: viết lên bảng hai câu “I enjoy ___” và “I want ___”, cho học sinh điền nhanh. Từ hai câu đó dẫn vào quy tắc chọn V-ing hay to-V.',
      pageLabel: 'Bài 4 · Trang 1',
      audio: [],
    },
    {
      id: 'verb-groups',
      kicker: 'Lý thuyết 1',
      title: 'Hai nhóm động từ — V-ing và to-V',
      lead: 'Phần lớn câu hỏi trong đề chỉ kiểm tra việc em có nhớ động từ đứng trước thuộc nhóm nào hay không.',
      blocks: [
        {
          kind: 'table',
          headers: ['Nhóm', 'Động từ điển hình', 'Ví dụ'],
          rows: [
            ['V + V-ing', 'enjoy, mind, avoid, suggest, finish, keep, practise, consider', 'I enjoy listening to music.'],
            ['V + to-V', 'want, decide, hope, plan, promise, refuse, expect, agree, learn', 'She decided to buy a new house.'],
            ['V + O + to-V', 'ask, tell, advise, want, invite, remind, allow', 'My teacher advised me to study harder.'],
            ['Giới từ + V-ing', 'be interested in, look forward to, be good at, be afraid of, instead of', 'I am interested in learning English.'],
          ],
        },
        {
          kind: 'bullets',
          items: [
            'Sau giới từ (in, at, of, about, to, for, without…) luôn dùng V-ing: She is afraid of failing the exam.',
            'Cụm “look forward to” kết thúc bằng giới từ “to” nên theo sau là V-ing, không phải to-V.',
            'Cấu trúc V + O + to-V cần có tân ngữ ở giữa: They asked him to wait outside.',
            'Một số cấu trúc đặc biệt: let/make + O + V (không to), help + O + (to) V.',
          ],
        },
        {
          kind: 'callout',
          tone: 'remember',
          title: 'Mẹo làm bài',
          body: 'Nhìn động từ hoặc giới từ NGAY TRƯỚC chỗ trống. Nếu là giới từ, chọn V-ing. Nếu là một động từ, xem nó thuộc nhóm V-ing hay nhóm to-V.',
        },
      ],
      notes:
        'Cho học sinh lập hai cột V-ing và to-V trên vở và điền dần trong suốt tiết học. Nhấn mạnh “look forward to + V-ing” vì đây là lỗi rất phổ biến.',
      pageLabel: 'Bài 4 · Trang 2',
      audio: [],
    },
    {
      id: 'meaning-change',
      kicker: 'Lý thuyết 2',
      title: 'Động từ đổi nghĩa theo V-ing và to-V',
      lead: 'Một số động từ đi được với cả hai dạng nhưng nghĩa khác nhau — đề thi hay khai thác đúng điểm này.',
      blocks: [
        {
          kind: 'table',
          headers: ['Động từ', 'V + V-ing', 'V + to-V'],
          rows: [
            ['stop', 'stop doing: dừng hẳn việc đang làm', 'stop to do: dừng lại để làm việc khác'],
            ['remember', 'remember doing: nhớ đã làm việc gì', 'remember to do: nhớ phải làm việc gì'],
            ['forget', 'forget doing: quên đã làm việc gì', 'forget to do: quên chưa làm việc gì'],
            ['try', 'try doing: thử làm theo cách khác', 'try to do: cố gắng làm việc gì'],
          ],
        },
        {
          kind: 'split',
          left: {
            title: 'V-ing · việc đã/đang xảy ra',
            items: [
              'I stopped smoking two years ago. (bỏ thuốc)',
              'I remember meeting him at the party. (đã gặp)',
              'I forgot locking the door. (đã khóa nhưng quên)',
            ],
          },
          right: {
            title: 'To-V · việc sắp/ cần làm',
            items: [
              'I stopped to smoke a cigarette. (dừng lại để hút)',
              'Remember to lock the door. (nhớ khóa cửa)',
              'I forgot to lock the door. (chưa khóa)',
            ],
          },
        },
        {
          kind: 'callout',
          tone: 'example',
          title: 'Lỗi kinh điển',
          body: '“I stopped to smoke” nghĩa là dừng lại ĐỂ hút thuốc, không phải bỏ thuốc. Muốn nói bỏ thuốc phải dùng “I stopped smoking”.',
        },
      ],
      notes:
        'Cho học sinh dịch hai câu “I stopped to smoke” và “I stopped smoking” ra tiếng Việt để thấy rõ khác biệt. Đây là câu hỏi phân tích hay gặp ở mức vận dụng cao.',
      pageLabel: 'Bài 4 · Trang 3',
      audio: [],
    },
    {
      id: 'drill-core',
      kicker: 'Luyện tập 1',
      title: 'Chọn V-ing hay to-V — mức cơ bản',
      lead: 'Mỗi lượt gồm 10 câu, rút ngẫu nhiên từ ngân hàng và luôn có đủ bốn mức nhận thức.',
      blocks: [
        {
          kind: 'drill',
          title: 'Exercise 1 · Gerunds & infinitives',
          instructions:
            'Điền dạng đúng của động từ trong ngoặc hoặc chọn đáp án đúng. Làm hết rồi bấm “Chấm điểm” để xem giải thích.',
          size: 10,
          questions: [
            {
              id: 'b4-r1',
              level: 'remember',
              prompt: 'I enjoy ___ music in the evening.',
              options: ['listen', 'to listen', 'listening', 'listened'],
              answer: 'listening',
              explanation: '“Enjoy” luôn đi với V-ing.',
            },
            {
              id: 'b4-r2',
              level: 'remember',
              prompt: 'She wants ___ (become) a doctor.',
              answer: 'to become',
              explanation: '“Want” đi với to-V: want + to + V.',
            },
            {
              id: 'b4-r3',
              level: 'remember',
              prompt: 'Would you like ___ tea?',
              options: ['drink', 'to drink', 'drinking', 'drank'],
              answer: 'to drink',
              explanation: '“Would like” đi với to-V: would like + to + V.',
            },
            {
              id: 'b4-r4',
              level: 'remember',
              prompt: 'He finished ___ (do) his homework at 9 p.m.',
              answer: 'doing',
              explanation: '“Finish” luôn đi với V-ing.',
            },
            {
              id: 'b4-u1',
              level: 'understand',
              prompt: 'My mother suggested ___ to the beach.',
              options: ['go', 'to go', 'going', 'went'],
              answer: 'going',
              explanation: '“Suggest” đi với V-ing: suggest + V-ing.',
            },
            {
              id: 'b4-u2',
              level: 'understand',
              prompt: 'They decided ___ (buy) a new house.',
              answer: 'to buy',
              explanation: '“Decide” đi với to-V: decide + to + V.',
            },
            {
              id: 'b4-u3',
              level: 'understand',
              prompt: 'I am looking forward to ___ you again.',
              options: ['see', 'seeing', 'to see', 'saw'],
              answer: 'seeing',
              explanation: '“Look forward to” kết thúc bằng giới từ “to” nên theo sau là V-ing.',
            },
            {
              id: 'b4-u4',
              level: 'understand',
              prompt: 'She is afraid of ___ (fail) the exam.',
              answer: 'failing',
              explanation: 'Sau giới từ “of” phải dùng V-ing.',
            },
            {
              id: 'b4-a1',
              level: 'apply',
              prompt: 'My teacher advised me ___ (study) harder.',
              answer: 'to study',
              explanation: 'Cấu trúc advise + O + to-V: advise somebody to do something.',
            },
            {
              id: 'b4-a2',
              level: 'apply',
              prompt: 'We spent two hours ___ the project.',
              options: ['finish', 'to finish', 'finishing', 'finished'],
              answer: 'finishing',
              explanation: 'Cấu trúc “spend time + V-ing” chỉ việc dành thời gian làm gì.',
            },
            {
              id: 'b4-a3',
              level: 'apply',
              prompt: 'He promised ___ (not / be) late again.',
              answer: 'not to be',
              explanation: 'Phủ định của to-V là “not to + V”: promise not to be late.',
            },
            {
              id: 'b4-a4',
              level: 'apply',
              prompt: "I don't mind ___ the washing-up.",
              options: ['do', 'to do', 'doing', 'did'],
              answer: 'doing',
              explanation: '“Mind” đi với V-ing: mind + V-ing.',
            },
            {
              id: 'b4-x1',
              level: 'analyze',
              prompt: 'Which sentence means “I quit smoking two years ago”?',
              options: [
                'I stopped to smoke two years ago.',
                'I stopped smoking two years ago.',
                'I stopped smoke two years ago.',
                'I stopped to smoking two years ago.',
              ],
              answer: 'I stopped smoking two years ago.',
              explanation: '“Stop + V-ing” nghĩa là bỏ hẳn việc gì đó, đúng với ý “bỏ thuốc”.',
            },
            {
              id: 'b4-x2',
              level: 'analyze',
              prompt: 'Remember ___ (lock) the door before you leave.',
              answer: 'to lock',
              explanation: '“Remember to do” là nhớ phải làm một việc sắp tới — phù hợp với lời nhắc trước khi đi.',
            },
            {
              id: 'b4-x3',
              level: 'analyze',
              prompt: 'Which sentence means “I have a memory of meeting him before”?',
              options: [
                'I remember to meet him.',
                'I remember meeting him.',
                'I remembered to meet him.',
                'I am remembering meet him.',
              ],
              answer: 'I remember meeting him.',
              explanation: '“Remember + V-ing” diễn tả việc nhớ lại một hành động đã xảy ra.',
            },
            {
              id: 'b4-x4',
              level: 'analyze',
              prompt: 'I tried ___ (open) the box, but it was too tight, so I used a knife.',
              answer: 'to open',
              explanation: '“Try to do” là cố gắng làm việc gì — đúng với ý cố mở hộp mà không được.',
            },
          ],
        },
      ],
      notes:
        'Cho học sinh làm cá nhân 4 phút rồi so sánh cặp. Khi chữa, yêu cầu các em khoanh tròn động từ hoặc giới từ đứng ngay trước chỗ trống.',
      pageLabel: 'Bài 4 · Trang 4',
      audio: [],
    },
    {
      id: 'drill-challenge',
      kicker: 'Luyện tập 2',
      title: 'Phân biệt trong ngữ cảnh — mức nâng cao',
      lead: 'Một số câu không chỉ hỏi nhớ nhóm động từ mà còn kiểm tra nghĩa — đây là dạng câu phân hóa học sinh khá giỏi.',
      blocks: [
        {
          kind: 'drill',
          title: 'Exercise 2 · Gerunds & infinitives in context',
          instructions:
            'Chọn hoặc viết dạng đúng. Chú ý các cấu trúc: giới từ + V-ing, V + O + to-V, và các động từ đổi nghĩa.',
          size: 10,
          questions: [
            {
              id: 'b4b-r1',
              level: 'remember',
              prompt: 'He avoids ___ in heavy traffic.',
              options: ['drive', 'to drive', 'driving', 'drove'],
              answer: 'driving',
              explanation: '“Avoid” đi với V-ing: avoid + V-ing.',
            },
            {
              id: 'b4b-r2',
              level: 'remember',
              prompt: 'I hope ___ (see) you soon.',
              answer: 'to see',
              explanation: '“Hope” đi với to-V: hope + to + V.',
            },
            {
              id: 'b4b-r3',
              level: 'remember',
              prompt: "She can't help ___ when she watches comedies.",
              options: ['laugh', 'to laugh', 'laughing', 'laughed'],
              answer: 'laughing',
              explanation: '“Can’t help + V-ing” nghĩa là không nhịn được việc gì.',
            },
            {
              id: 'b4b-r4',
              level: 'remember',
              prompt: 'They plan ___ (move) to the city next year.',
              answer: 'to move',
              explanation: '“Plan” đi với to-V: plan + to + V.',
            },
            {
              id: 'b4b-u1',
              level: 'understand',
              prompt: 'He is good at ___ (solve) difficult problems.',
              answer: 'solving',
              explanation: 'Sau giới từ “at” phải dùng V-ing.',
            },
            {
              id: 'b4b-u2',
              level: 'understand',
              prompt: 'My parents let me ___ out with my friends.',
              options: ['go', 'to go', 'going', 'went'],
              answer: 'go',
              explanation: 'Cấu trúc “let + O + V” (không có “to”).',
            },
            {
              id: 'b4b-u3',
              level: 'understand',
              prompt: 'She refused ___ my apology.',
              options: ['accept', 'to accept', 'accepting', 'accepted'],
              answer: 'to accept',
              explanation: '“Refuse” đi với to-V: refuse + to + V.',
            },
            {
              id: 'b4b-u4',
              level: 'understand',
              prompt: "I don't feel like ___ (go) out tonight.",
              answer: 'going',
              explanation: 'Cụm “feel like” kết thúc bằng giới từ “like” nên theo sau là V-ing.',
            },
            {
              id: 'b4b-a1',
              level: 'apply',
              prompt: 'The doctor advised him ___ (stop) smoking.',
              answer: 'to stop',
              explanation: 'Cấu trúc advise + O + to-V: advise him to stop.',
            },
            {
              id: 'b4b-a2',
              level: 'apply',
              prompt: 'Would you mind ___ the window?',
              options: ['close', 'to close', 'closing', 'closed'],
              answer: 'closing',
              explanation: '“Mind” đi với V-ing: would you mind + V-ing.',
            },
            {
              id: 'b4b-a3',
              level: 'apply',
              prompt: 'We are used to ___ (get) up early.',
              answer: 'getting',
              explanation: '“Be used to” có giới từ “to” nên theo sau là V-ing.',
            },
            {
              id: 'b4b-a4',
              level: 'apply',
              prompt: "It's important ___ regular exercise.",
              options: ['take', 'to take', 'taking', 'took'],
              answer: 'to take',
              explanation: 'Cấu trúc “It is + adjective + to-V”: It is important to take exercise.',
            },
            {
              id: 'b4b-x1',
              level: 'analyze',
              prompt: 'Which sentence is correct?',
              options: [
                'I look forward to see you.',
                'I look forward to seeing you.',
                'I look forward seeing you.',
                'I look forward to saw you.',
              ],
              answer: 'I look forward to seeing you.',
              explanation: '“Look forward to” cần V-ing sau giới từ “to”.',
            },
            {
              id: 'b4b-x2',
              level: 'analyze',
              prompt: 'He forgot ___ (turn) off the lights, so they were on all night.',
              answer: 'to turn',
              explanation: '“Forget to do” là quên chưa làm việc gì — đúng với việc đèn còn sáng cả đêm.',
            },
            {
              id: 'b4b-x3',
              level: 'analyze',
              prompt: 'Which sentence is closest in meaning to “I quit playing tennis last year”?',
              options: [
                'I stopped playing tennis last year.',
                'I stopped to play tennis last year.',
                'I remember playing tennis last year.',
                'I tried playing tennis last year.',
              ],
              answer: 'I stopped playing tennis last year.',
              explanation: '“Stop + V-ing” nghĩa là bỏ hẳn một hoạt động, tương đương “quit”.',
            },
            {
              id: 'b4b-x4',
              level: 'analyze',
              prompt: "I don't remember ___ (meet) him, but he says we have met before.",
              answer: 'meeting',
              explanation: '“Remember + V-ing” là nhớ lại việc đã làm; ở đây người nói không nhớ lại được việc đã gặp.',
            },
          ],
        },
      ],
      notes:
        'Bài này khó hơn nên cho học sinh làm theo cặp. Câu x2 và x4 là dạng phân biệt nghĩa then chốt — chữa kỹ trước khi chuyển bài.',
      pageLabel: 'Bài 4 · Trang 5',
      audio: [],
    },
    {
      id: 'wrap',
      kicker: 'Tổng kết',
      title: 'Quy trình 3 bước khi gặp câu chia V-ing / to-V',
      lead: 'Nhìn từ đứng trước → xác định nhóm → chọn dạng. Làm đúng thứ tự này sẽ tránh được phần lớn lỗi.',
      blocks: [
        {
          kind: 'steps',
          items: [
            { title: 'Nhìn từ đứng ngay trước chỗ trống', body: 'Đó là giới từ hay động từ? Là động từ thuộc nhóm nào?' },
            { title: 'Xác định cấu trúc và nghĩa', body: 'Giới từ + V-ing; V + O + to-V; động từ đổi nghĩa thì dựa vào nghĩa câu.' },
            { title: 'Kiểm tra dạng phủ định và đặc biệt', body: 'not to + V; let/make + O + V; look forward to + V-ing.' },
          ],
        },
        {
          kind: 'callout',
          tone: 'remember',
          title: 'Bài tập về nhà',
          body: 'Viết 6 câu: 2 câu với V-ing (enjoy/avoid/mind), 2 câu với to-V (want/decide/promise) và 2 câu dùng động từ đổi nghĩa (stop, remember, forget, try). Gạch chân động từ quyết định dạng.',
        },
      ],
      notes:
        'Exit ticket: mỗi học sinh đặt một câu có “I stopped ___” và giải thích nghĩa theo dạng đã chọn. Kết thúc chuyên đề 1 — chuyển sang Bài 5 về câu bị động.',
      pageLabel: 'Bài 4 · Trang 6',
      audio: [],
    },
  ],
};

export default lesson;
