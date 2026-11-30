import type { TeachingLesson } from '../../../../../services/teachingMaterials';

/**
 * Bài 2 — Các thì quá khứ.
 *
 * Hai drill block dùng chung một ngân hàng câu hỏi chia theo tháp nhận thức;
 * mỗi lượt làm bài chỉ phục vụ 10 câu và được xáo lại hoàn toàn.
 */
const lesson: TeachingLesson = {
  id: 'grammar-g9-past-tenses',
  title: 'Bài 2 · Past tenses',
  subtitle: 'Quá khứ đơn, quá khứ tiếp diễn & quá khứ hoàn thành',
  source: 'Grammar Grade 9',
  level: 'Lớp 9 · A2–B1',
  pages: '2',
  duration: '30–35 phút',
  createdAt: Date.UTC(2026, 11, 1),
  builtIn: true,
  slides: [
    {
      id: 'cover',
      kicker: 'Bài 2 · Chuyên đề 1 · Thì & dạng động từ',
      title: 'Ba thì quá khứ — kể lại một câu chuyện',
      lead: 'Quá khứ đơn, quá khứ tiếp diễn và quá khứ hoàn thành là bộ ba xuất hiện dày đặc trong phần đọc hiểu và viết lại câu của đề thi vào lớp 10.',
      blocks: [
        {
          kind: 'cards',
          items: [
            { title: 'Quá khứ đơn', body: 'Hành động đã xảy ra và kết thúc tại một thời điểm trong quá khứ.' },
            { title: 'Quá khứ tiếp diễn', body: 'Hành động đang diễn ra tại một thời điểm trong quá khứ, thường bị hành động khác ngắt lời.' },
            { title: 'Quá khứ hoàn thành', body: 'Hành động đã xảy ra TRƯỚC một hành động khác cũng ở quá khứ.' },
          ],
        },
        {
          kind: 'callout',
          tone: 'goal',
          title: 'Mục tiêu bài học',
          body: 'Đọc câu, xác định hành động nào xảy ra trước, hành động nào đang diễn ra, rồi mới chọn thì — không dịch máy móc từ tiếng Việt.',
        },
      ],
      notes:
        'Khởi động: kể một câu chuyện ngắn (ví dụ: hôm qua đi học muộn) và hỏi học sinh hành động nào xảy ra trước, hành động nào đang diễn ra. Ghi hai câu lên bảng rồi mới vào bài.',
      pageLabel: 'Bài 2 · Trang 1',
      audio: [],
    },
    {
      id: 'past-simple-continuous',
      kicker: 'Lý thuyết 1',
      title: 'Quá khứ đơn vs quá khứ tiếp diễn',
      lead: 'Một thì kể sự việc đã kết thúc, một thì mô tả bối cảnh đang diễn ra — hai thì này thường ghép trong cùng một câu qua “when” và “while”.',
      blocks: [
        {
          kind: 'table',
          headers: ['', 'Quá khứ đơn', 'Quá khứ tiếp diễn'],
          rows: [
            ['Khẳng định', 'S + V2/ed · She went', 'S + was/were + V-ing · She was going'],
            ['Phủ định', "S + didn't + V · She didn't go", 'S + was/were not + V-ing · She was not going'],
            ['Nghi vấn', 'Did + S + V? · Did she go?', 'Was/Were + S + V-ing? · Was she going?'],
            ['Dấu hiệu', 'yesterday, last week, ago, in 2019, when I was young', 'at 8 p.m. yesterday, while, at that time, when (bị ngắt lời)'],
          ],
        },
        {
          kind: 'bullets',
          items: [
            'Quá khứ đơn kể chuỗi hành động liên tiếp: She got up, had breakfast and went to school.',
            'Quá khứ đơn dùng với “used to + V” để nói thói quen trong quá khứ: I used to play marbles when I was small.',
            'Quá khứ tiếp diễn mô tả bối cảnh: It was raining when we left the house.',
            'Kết hợp “while + quá khứ tiếp diễn” và “when + quá khứ đơn”: While I was cooking, the phone rang.',
          ],
        },
        {
          kind: 'callout',
          tone: 'remember',
          title: 'Bẫy thường gặp',
          body: 'Động từ chỉ trạng thái (know, like, want, believe, need, own…) không chia tiếp diễn, kể cả ở quá khứ. Nói “I knew the answer”, không nói “I was knowing the answer”.',
        },
      ],
      notes:
        'Cho học sinh so sánh: “I read a book at 8 p.m.” (đọc xong rồi) và “I was reading a book at 8 p.m.” (đang đọc dở). Hỏi: câu nào tả hành động đang diễn ra tại thời điểm đó?',
      pageLabel: 'Bài 2 · Trang 2',
      audio: [],
    },
    {
      id: 'past-perfect',
      kicker: 'Lý thuyết 2',
      title: 'Quá khứ hoàn thành — hành động xảy ra trước',
      lead: 'Khi câu có hai hành động cùng ở quá khứ, hành động nào xảy ra trước dùng quá khứ hoàn thành, hành động xảy ra sau dùng quá khứ đơn.',
      blocks: [
        {
          kind: 'split',
          left: {
            title: 'Cấu trúc',
            items: [
              'Khẳng định: S + had + V3/ed',
              'Phủ định: S + had not + V3/ed',
              'Nghi vấn: Had + S + V3/ed?',
              'Dùng “had” cho mọi chủ ngữ, không phân biệt số ít hay số nhiều',
            ],
          },
          right: {
            title: 'Dấu hiệu',
            items: [
              'before + mốc/hành động quá khứ',
              'after + hành động đã hoàn tất',
              'by the time + quá khứ đơn',
              'when + quá khứ đơn (hành động xảy ra sau)',
            ],
          },
        },
        {
          kind: 'table',
          headers: ['Cấu trúc', 'Ví dụ', 'Nghĩa'],
          rows: [
            ['before', 'She had left before I arrived.', 'Cô ấy đi trước khi tôi đến'],
            ['after', 'After he had finished, he went home.', 'Sau khi xong việc, anh ấy về'],
            ['by the time', 'By the time we got there, the film had started.', 'Khi tới thì phim đã bắt đầu rồi'],
            ['when', 'When I arrived, the train had left.', 'Khi tôi tới thì tàu đã chạy'],
          ],
        },
        {
          kind: 'callout',
          tone: 'example',
          title: 'Lỗi kinh điển',
          body: 'Nếu cả hai hành động đều dùng quá khứ đơn, người đọc hiểu là chúng xảy ra gần như cùng lúc. Muốn nói hành động trước, phải dùng “had + V3/ed”: “When I arrived, the train had left.”',
        },
      ],
      notes:
        'Nhấn mạnh cặp “by the time” và “when” trong đề thi viết lại câu. Yêu cầu học sinh xác định hành động nào trước bằng cách vẽ hai mũi tên thời gian trên bảng.',
      pageLabel: 'Bài 2 · Trang 3',
      audio: [],
    },
    {
      id: 'drill-core',
      kicker: 'Luyện tập 1',
      title: 'Chọn đúng thì quá khứ — mức cơ bản',
      lead: 'Mỗi lượt gồm 10 câu, rút ngẫu nhiên từ ngân hàng và luôn có đủ bốn mức nhận thức.',
      blocks: [
        {
          kind: 'drill',
          title: 'Exercise 1 · Past tenses',
          instructions:
            'Điền dạng đúng của động từ trong ngoặc hoặc chọn đáp án đúng. Làm hết rồi bấm “Chấm điểm” để xem giải thích.',
          size: 10,
          questions: [
            {
              id: 'b2-r1',
              level: 'remember',
              prompt: 'Yesterday, we ___ (visit) our grandparents.',
              answer: 'visited',
              explanation: '“Yesterday” là dấu hiệu của quá khứ đơn; động từ có quy tắc thêm -ed.',
            },
            {
              id: 'b2-r2',
              level: 'remember',
              prompt: 'She ___ (not / go) to school last Monday.',
              answer: "didn't go",
              accept: ['did not go'],
              explanation: 'Phủ định quá khứ đơn: didn’t + V (nguyên thể).',
            },
            {
              id: 'b2-r3',
              level: 'remember',
              prompt: 'At 8 p.m. yesterday, I ___ (watch) TV.',
              answer: 'was watching',
              explanation: '“At 8 p.m. yesterday” chỉ một thời điểm cụ thể trong quá khứ → quá khứ tiếp diễn.',
            },
            {
              id: 'b2-r4',
              level: 'remember',
              prompt: '___ you ___ your homework last night?',
              options: ['Did / finish', 'Do / finish', 'Were / finishing', 'Have / finished'],
              answer: 'Did / finish',
              explanation: 'Câu hỏi quá khứ đơn: Did + S + V? Dấu hiệu “last night”.',
            },
            {
              id: 'b2-u1',
              level: 'understand',
              prompt: 'When the phone rang, we ___ dinner.',
              options: ['had', 'were having', 'have', 'have had'],
              answer: 'were having',
              explanation: 'Hành động đang diễn ra (ăn tối) thì bị ngắt bởi “rang” → quá khứ tiếp diễn.',
            },
            {
              id: 'b2-u2',
              level: 'understand',
              prompt: 'My father ___ (read) a newspaper when I came home.',
              answer: 'was reading',
              explanation: '“When I came home” là hành động ngắt lời; hành động đang diễn ra dùng quá khứ tiếp diễn.',
            },
            {
              id: 'b2-u3',
              level: 'understand',
              prompt: 'Which sentence is correct?',
              options: [
                'I saw him yesterday.',
                'I have seen him yesterday.',
                'I was seeing him yesterday.',
                'I see him yesterday.',
              ],
              answer: 'I saw him yesterday.',
              explanation: '“Yesterday” là mốc đã kết thúc nên phải dùng quá khứ đơn.',
            },
            {
              id: 'b2-u4',
              level: 'understand',
              prompt: 'They ___ (build) this bridge in 1990.',
              answer: 'built',
              explanation: '“In 1990” là mốc thời gian đã qua → quá khứ đơn; “build” có dạng quá khứ là “built”.',
            },
            {
              id: 'b2-a1',
              level: 'apply',
              prompt: 'While my mother was cooking, my father ___ (clean) the floor.',
              answer: 'was cleaning',
              explanation: '“While” nối hai hành động đang diễn ra song song → cả hai dùng quá khứ tiếp diễn.',
            },
            {
              id: 'b2-a2',
              level: 'apply',
              prompt: 'The children ___ football when it started to rain.',
              options: ['played', 'were playing', 'had played', 'play'],
              answer: 'were playing',
              explanation: 'Hành động đang diễn ra (chơi bóng) thì bị ngắt bởi “started to rain”.',
            },
            {
              id: 'b2-a3',
              level: 'apply',
              prompt: 'Lan ___ (meet) her old friend at the party last night.',
              answer: 'met',
              explanation: 'Sự việc xảy ra và kết thúc tại “last night” → quá khứ đơn; “meet” có dạng quá khứ “met”.',
            },
            {
              id: 'b2-a4',
              level: 'apply',
              prompt: 'We ___ (not / enjoy) the film last night.',
              answer: "didn't enjoy",
              accept: ['did not enjoy'],
              explanation: 'Phủ định quá khứ đơn với chủ ngữ “We”: didn’t + V.',
            },
            {
              id: 'b2-x1',
              level: 'analyze',
              prompt: 'Which sentence uses the past perfect to show an earlier action?',
              options: [
                'When I arrived, the train left.',
                'When I arrived, the train had left.',
                'When I arrived, the train leaves.',
                'When I arrived, the train was leaving.',
              ],
              answer: 'When I arrived, the train had left.',
              explanation: '“Had left” cho thấy tàu đã chạy trước khi tôi đến → quá khứ hoàn thành.',
            },
            {
              id: 'b2-x2',
              level: 'analyze',
              prompt: 'By the time we got to the cinema, the film ___ (start).',
              answer: 'had started',
              explanation: '“By the time + quá khứ đơn” → hành động xảy ra trước dùng quá khứ hoàn thành.',
            },
            {
              id: 'b2-x3',
              level: 'analyze',
              prompt: 'Choose the correct sentence.',
              options: [
                'She was doing her homework when the lights went out.',
                'She did her homework when the lights was going out.',
                'She was done her homework when the lights went out.',
                'She has done her homework when the lights went out.',
              ],
              answer: 'She was doing her homework when the lights went out.',
              explanation: 'Hành động đang diễn ra dùng quá khứ tiếp diễn, hành động ngắt lời dùng quá khứ đơn.',
            },
            {
              id: 'b2-x4',
              level: 'analyze',
              prompt: 'After he ___ (finish) his work, he went home.',
              answer: 'had finished',
              explanation: '“After” đánh dấu hành động hoàn tất trước → quá khứ hoàn thành “had finished”.',
            },
          ],
        },
      ],
      notes:
        'Cho học sinh làm cá nhân 4 phút rồi so sánh cặp. Khi chữa, yêu cầu các em khoanh dấu hiệu thời gian trong câu trước khi giải thích thì.',
      pageLabel: 'Bài 2 · Trang 4',
      audio: [],
    },
    {
      id: 'drill-challenge',
      kicker: 'Luyện tập 2',
      title: 'Phân biệt trong ngữ cảnh — mức nâng cao',
      lead: 'Cùng một động từ, nhưng trật tự hành động và dấu hiệu quyết định thì. Đây là dạng câu xuất hiện ở phần viết lại câu.',
      blocks: [
        {
          kind: 'drill',
          title: 'Exercise 2 · Past tenses in context',
          instructions:
            'Chọn hoặc viết dạng đúng. Chú ý các cặp dễ nhầm: quá khứ đơn / tiếp diễn, quá khứ đơn / hoàn thành, when / while.',
          size: 10,
          questions: [
            {
              id: 'b2b-r1',
              level: 'remember',
              prompt: '___ she ___ to Da Lat last summer?',
              options: ['Did / go', 'Does / go', 'Was / going', 'Has / gone'],
              answer: 'Did / go',
              explanation: '“Last summer” → câu hỏi quá khứ đơn: Did + S + V?',
            },
            {
              id: 'b2b-r2',
              level: 'remember',
              prompt: 'The film ___ (end) at 9 p.m. yesterday.',
              answer: 'ended',
              explanation: 'Sự việc kết thúc tại mốc “at 9 p.m. yesterday” → quá khứ đơn.',
            },
            {
              id: 'b2b-r3',
              level: 'remember',
              prompt: 'They ___ (not / be) at home at 7 p.m. last night.',
              answer: 'were not',
              accept: ["weren't"],
              explanation: 'Phủ định quá khứ đơn với “be” và chủ ngữ số nhiều: were not.',
            },
            {
              id: 'b2b-r4',
              level: 'remember',
              prompt: 'I ___ my keys while I ___ in the park.',
              options: ['lost / walked', 'lost / was walking', 'was losing / was walking', 'had lost / walked'],
              answer: 'lost / was walking',
              explanation: 'Hành động ngắn (lost) ngắt hành động đang diễn ra (was walking) → đơn + tiếp diễn.',
            },
            {
              id: 'b2b-u1',
              level: 'understand',
              prompt: 'What ___ at 3 p.m. yesterday?',
              options: ['did you do', 'were you doing', 'have you done', 'you did'],
              answer: 'were you doing',
              explanation: 'Hỏi việc đang làm tại một thời điểm cụ thể trong quá khứ → quá khứ tiếp diễn.',
            },
            {
              id: 'b2b-u2',
              level: 'understand',
              prompt: 'When I was a child, I ___ (use) to play marbles.',
              answer: 'used',
              explanation: 'Cấu trúc “used to + V” diễn tả thói quen trong quá khứ.',
            },
            {
              id: 'b2b-u3',
              level: 'understand',
              prompt: 'She ___ when her mother called her for dinner.',
              options: ['studied', 'was studying', 'has studied', 'studies'],
              answer: 'was studying',
              explanation: 'Hành động đang diễn ra thì bị “called” ngắt lời → quá khứ tiếp diễn.',
            },
            {
              id: 'b2b-u4',
              level: 'understand',
              prompt: 'We ___ (live) in Hue when I was ten.',
              answer: 'lived',
              explanation: 'Mô tả tình huống trong quá khứ với mốc “when I was ten” → quá khứ đơn.',
            },
            {
              id: 'b2b-a1',
              level: 'apply',
              prompt: 'While I ___ (walk) to school, I met an old friend.',
              answer: 'was walking',
              explanation: '“While” mở đầu hành động đang diễn ra → quá khứ tiếp diễn “was walking”.',
            },
            {
              id: 'b2b-a2',
              level: 'apply',
              prompt: 'When the teacher came in, the students ___ (talk) loudly.',
              answer: 'were talking',
              explanation: 'Hành động đang diễn ra khi giáo viên bước vào → quá khứ tiếp diễn.',
            },
            {
              id: 'b2b-a3',
              level: 'apply',
              prompt: 'He ___ in that company from 2015 to 2019.',
              options: ['works', 'worked', 'has worked', 'was working'],
              answer: 'worked',
              explanation: 'Khoảng thời gian đã kết thúc “from 2015 to 2019” → quá khứ đơn.',
            },
            {
              id: 'b2b-a4',
              level: 'apply',
              prompt: 'My grandfather ___ smoke, but he stopped ten years ago.',
              options: ['use to', 'used to', 'used', 'was used to'],
              answer: 'used to',
              explanation: 'Thói quen trong quá khứ: used to + V (nguyên thể).',
            },
            {
              id: 'b2b-x1',
              level: 'analyze',
              prompt: 'Which sentence is NOT correct?',
              options: [
                'I was watching TV at 9 p.m. yesterday.',
                'I watched TV at 9 p.m. yesterday.',
                'I was watch TV at 9 p.m. yesterday.',
                'I was having dinner when he called.',
              ],
              answer: 'I was watch TV at 9 p.m. yesterday.',
              explanation: 'Sau was/were phải là V-ing, không thể là “watch”. Câu này sai cấu trúc.',
            },
            {
              id: 'b2b-x2',
              level: 'analyze',
              prompt: 'When we arrived at the stadium, the match ___ (already / begin).',
              answer: 'had already begun',
              explanation: 'Trận đấu đã bắt đầu trước khi chúng tôi tới → quá khứ hoàn thành với “already”.',
            },
            {
              id: 'b2b-x3',
              level: 'analyze',
              prompt: 'Nam said: “I ___ my homework before I went out.”',
              options: ['finish', 'finished', 'had finished', 'have finished'],
              answer: 'had finished',
              explanation: 'Làm bài xong TRƯỚC khi ra ngoài (went out) → quá khứ hoàn thành.',
            },
            {
              id: 'b2b-x4',
              level: 'analyze',
              prompt: 'She realized that she ___ (forget) her umbrella at home.',
              answer: 'had forgotten',
              explanation: 'Việc quên ô xảy ra trước việc nhận ra → quá khứ hoàn thành “had forgotten”.',
            },
          ],
        },
      ],
      notes:
        'Bài này khó hơn nên cho học sinh làm theo cặp. Câu x2, x3, x4 là dạng phân biệt then chốt giữa quá khứ đơn và quá khứ hoàn thành — chữa kỹ trước khi chuyển bài.',
      pageLabel: 'Bài 2 · Trang 5',
      audio: [],
    },
    {
      id: 'wrap',
      kicker: 'Tổng kết',
      title: 'Quy trình 3 bước khi gặp câu chia thì quá khứ',
      lead: 'Xác định số hành động → xác định trật tự → chọn thì. Làm đúng thứ tự này sẽ tránh được phần lớn lỗi.',
      blocks: [
        {
          kind: 'steps',
          items: [
            { title: 'Khoanh dấu hiệu thời gian', body: 'yesterday, ago, at 8 p.m., while, when, before, after, by the time…' },
            { title: 'Xác định trật tự hành động', body: 'Hành động đang diễn ra → tiếp diễn; hành động xảy ra trước → hoàn thành; còn lại → quá khứ đơn.' },
            { title: 'Kiểm tra dạng và hòa hợp chủ ngữ', body: 'Đúng V2/ed, was/were, had + V3/ed, và didn’t + V nguyên thể.' },
          ],
        },
        {
          kind: 'callout',
          tone: 'remember',
          title: 'Bài tập về nhà',
          body: 'Viết 6 câu kể lại một ngày của em: 2 câu quá khứ đơn, 2 câu quá khứ tiếp diễn (có while/when) và 2 câu quá khứ hoàn thành (có before/after). Gạch chân dấu hiệu trong mỗi câu.',
        },
      ],
      notes:
        'Exit ticket: mỗi học sinh nói một câu có “when” kết hợp quá khứ đơn và quá khứ tiếp diễn. Tiết sau chuyển sang Bài 3 — thì tương lai và câu điều kiện.',
      pageLabel: 'Bài 2 · Trang 6',
      audio: [],
    },
  ],
};

export default lesson;
