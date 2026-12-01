import type { TeachingLesson } from '../../../../../services/teachingMaterials';

/**
 * Bài 11 — Reading comprehension.
 *
 * Hai drill block, mỗi block 30 câu. Mỗi câu tự chứa một đoạn ngắn ngay trong
 * prompt để học sinh làm được mà không phải mở lại slide lý thuyết.
 */
const lesson: TeachingLesson = {
  id: 'hsg-g9-reading',
  title: 'Bài 11 · Reading comprehension',
  subtitle: 'Đọc hiểu và trả lời câu hỏi ở mức B1–B2',
  source: 'HSG Grade 9',
  level: 'Lớp 9 · B1–B2',
  pages: '11',
  duration: '30–35 phút',
  createdAt: Date.UTC(2026, 11, 1),
  builtIn: true,
  slides: [
    {
      id: 'cover',
      kicker: 'Bài 11 · Chuyên đề 3 · Đọc & viết',
      title: 'Reading comprehension — đọc đúng ý, chọn đúng đáp án',
      lead: 'Đọc hiểu chiếm số điểm lớn nhất trong đề HSG. Biết câu hỏi thuộc dạng nào và có quy trình đọc hợp lý, em sẽ không còn “đọc xong mà không biết chọn gì”.',
      blocks: [
        {
          kind: 'cards',
          items: [
            {
              title: 'Sáu dạng câu hỏi',
              body: 'Main idea, detail, inference, reference, vocabulary in context, true/false và điền tiêu đề đoạn.',
            },
            {
              title: 'Hai kỹ năng gốc',
              body: 'Skim để nắm ý chính, scan để tìm chi tiết; đọc câu hỏi trước để biết mình cần tìm gì.',
            },
            {
              title: 'Bốn bẫy lớn',
              body: 'Paraphrase, đáp án “đúng nhưng không được nhắc trong bài”, từ phủ định NOT/EXCEPT và đại từ quy chiếu.',
            },
          ],
        },
        {
          kind: 'callout',
          tone: 'goal',
          title: 'Mục tiêu bài học',
          body: 'Nhận ra dạng câu hỏi trong 5 giây, tìm đúng câu chứa thông tin trong bài và loại được đáp án nhiễu — đó là ba kỹ năng giúp em ăn trọn điểm phần đọc hiểu.',
        },
      ],
      notes:
        'Khởi động: chiếu một đoạn 3 câu về câu lạc bộ bóng đá của trường và hỏi “What is the passage mainly about?”. Cho học sinh trả lời miệng rồi mới chỉ ra vì sao đáp án chi tiết không phải ý chính.',
      pageLabel: 'Bài 11 · Trang 1',
      audio: [],
    },
    {
      id: 'question-types',
      kicker: 'Lý thuyết 1',
      title: 'Sáu dạng câu hỏi đọc hiểu và cách xử lý',
      lead: 'Mỗi dạng câu hỏi cần một cách đọc khác nhau. Nhận diện đúng dạng là đã biết phải tìm gì trong bài.',
      blocks: [
        {
          kind: 'table',
          headers: ['Dạng câu hỏi', 'Câu hỏi thường gặp', 'Cách làm'],
          rows: [
            ['Main idea', 'What is the passage mainly about? / Which is the best title?', 'Đọc câu đầu và câu cuối mỗi đoạn, chọn ý bao trùm cả bài chứ không chọn một chi tiết.'],
            ['Detail', 'According to the passage, when / where / who …?', 'Scan tên riêng, con số, ngày tháng rồi đọc đúng câu chứa thông tin đó.'],
            ['Inference', 'What can be inferred? / What will probably happen next?', 'Ghép hai chi tiết trong bài rồi suy ra điều bài không nói thẳng.'],
            ['Reference', 'What does “it / they” in paragraph 2 refer to?', 'Đọc câu trước và câu chứa đại từ, tìm danh từ hợp nghĩa và hợp số ít/số nhiều.'],
            ['Vocabulary in context', 'The word “…” is closest in meaning to …', 'Đọc trọn câu chứa từ đó, đoán nghĩa theo ngữ cảnh thay vì theo nghĩa đầu tiên trong từ điển.'],
            ['True/False – điền tiêu đề đoạn', 'Which statement is TRUE? / Choose the best heading for paragraph 2.', 'Đối chiếu từng đáp án với đúng một đoạn; tiêu đề đoạn chỉ tóm đoạn đó, không lan sang đoạn khác.'],
          ],
        },
        {
          kind: 'bullets',
          items: [
            'Câu hỏi main idea hỏi cả bài; câu hỏi heading chỉ hỏi một đoạn — đừng lấy ý của đoạn khác.',
            'Câu hỏi detail: đáp án phải xuất hiện đúng trong bài, không dựa vào hiểu biết ngoài đời.',
            'Câu hỏi reference: đại từ “it” phải trỏ danh từ số ít, “they / them” phải trỏ danh từ số nhiều.',
            'Câu hỏi true/false: kiểm tra từng đáp án một, chỉ chọn sau khi đã loại được ba đáp án sai.',
          ],
        },
        {
          kind: 'callout',
          tone: 'remember',
          title: 'Bẫy: chi tiết đúng nhưng không phải ý chính',
          body: 'Đoạn văn về câu lạc bộ bóng đá có câu “The club meets on Saturday”. Đáp án “The club meets on Saturday” là chi tiết đúng nhưng không trả lời câu hỏi “What is the passage mainly about?”. Ý chính phải bao trùm cả đoạn, thường nằm ở câu đầu hoặc câu cuối.',
        },
      ],
      notes:
        'Cho học sinh đọc bảng rồi che cột “Cách làm”, tự nói cách xử lý từng dạng. Nhấn mạnh sự khác nhau giữa main idea (cả bài) và heading (một đoạn).',
      pageLabel: 'Bài 11 · Trang 2',
      audio: [],
    },
    {
      id: 'skim-scan',
      kicker: 'Lý thuyết 2',
      title: 'Skim, scan và xử lý từ mới',
      lead: 'Skim để biết bài nói về đâu, scan để tìm đúng chỗ chứa đáp án. Hai kỹ năng này thay nhau trong suốt thời gian làm bài.',
      blocks: [
        {
          kind: 'split',
          left: {
            title: 'Skim — đọc lướt lấy ý chính',
            items: [
              'Đọc tiêu đề, câu đầu và câu cuối mỗi đoạn.',
              'Bỏ qua từ lạ, chỉ cần nắm chủ đề từng đoạn.',
              'Mục tiêu khoảng 30–45 giây cho một đoạn ngắn.',
              'Ghi nhanh 2–3 từ khoá bên lề mỗi đoạn.',
            ],
          },
          right: {
            title: 'Scan — quét tìm chi tiết',
            items: [
              'Gạch từ khoá trong câu hỏi: tên riêng, con số, ngày tháng.',
              'Đưa mắt theo hình chữ Z để tìm đúng từ khoá đó.',
              'Đọc kỹ một đến hai câu quanh chỗ tìm thấy.',
              'Cẩn thận từ đồng nghĩa: bài có thể không dùng đúng từ trong câu hỏi.',
            ],
          },
        },
        {
          kind: 'bullets',
          items: [
            'Đọc câu hỏi trước rồi mới đọc bài: em biết cần tìm gì và không bị lạc giữa đoạn dài. Riêng câu main idea thì đọc lướt cả bài trước rồi mới chọn.',
            'Từ mới: đoán theo ngữ cảnh câu trước và câu sau; đoán theo cấu tạo từ (un-, -less, -ful, re-); chỉ tra từ điển khi đã làm xong các câu khác.',
            'Từ nối quyết định nghĩa: however, although, instead đổi hướng câu; because, so giải thích nguyên nhân – kết quả.',
          ],
        },
        {
          kind: 'callout',
          tone: 'tip',
          title: 'Bẫy: dừng lại quá lâu vì một từ lạ',
          body: 'Một từ không hiểu hiếm khi làm em mất điểm, nhưng dừng lại 2 phút vì nó thì chắc chắn làm em hết giờ. Hãy đánh dấu từ lạ, đọc tiếp cả câu và quay lại sau — nghĩa thường tự lộ ra từ các câu xung quanh.',
        },
      ],
      notes:
        'Cho học sinh skim một đoạn về Tết trong 30 giây rồi hỏi chủ đề. Sau đó đặt một câu hỏi detail và yêu cầu scan tìm đúng câu chứa đáp án — so sánh thời gian hai cách đọc.',
      pageLabel: 'Bài 11 · Trang 3',
      audio: [],
    },
    {
      id: 'common-traps',
      kicker: 'Lý thuyết 3',
      title: 'Bốn bẫy khiến học sinh mất điểm oan',
      lead: 'Đề HSG không khó ở từ vựng mà khó ở đáp án nhiễu. Bốn bẫy dưới đây xuất hiện ở gần như mọi bài đọc.',
      blocks: [
        {
          kind: 'bullets',
          items: [
            'Paraphrase: đáp án đúng thường diễn đạt lại bằng từ khác — “cheap” thành “not expensive”, “rarely” thành “almost never”.',
            'Đáp án “đúng nhưng không được nhắc trong bài”: đúng ngoài đời vẫn bị loại nếu bài không nói.',
            'Từ phủ định trong câu hỏi: NOT, EXCEPT, FALSE — phải tìm đáp án ngược lại với bài.',
            'Đại từ quy chiếu: it / they / this / one phải trỏ đúng danh từ gần nhất phù hợp nghĩa và số.',
          ],
        },
        {
          kind: 'table',
          headers: ['Bẫy', 'Ví dụ trong bài', 'Cách xử lý'],
          rows: [
            ['Paraphrase', 'Bài: “The trip was free.” Đáp án: “It cost nothing.”', 'Chấp nhận đáp án diễn đạt lại, đừng chỉ tìm từ giống hệt.'],
            ['Đúng nhưng không có trong bài', 'Bài chỉ nói Hạ Long có nhiều đảo đá; đáp án nói Hạ Long nổi tiếng thế giới.', 'Luôn tự hỏi: bài CÓ nói điều này không?'],
            ['NOT / EXCEPT', 'Which activity is NOT mentioned?', 'Gạch chân chữ NOT rồi kiểm tra từng đáp án có trong bài hay không.'],
            ['Đại từ quy chiếu', 'Students cleaned the beach. They collected bottles.', '“They” phải trỏ danh từ số nhiều đứng trước: students.'],
          ],
        },
        {
          kind: 'callout',
          tone: 'example',
          title: 'Lỗi hay mắc: chọn đáp án “nghe hợp lý”',
          body: 'Đáp án đúng phải được bài đọc chống lưng, không phải được hiểu biết của em chống lưng. Nếu không tìm được câu chứa thông tin trong bài, hãy bỏ đáp án đó dù nó nghe rất hay.',
        },
      ],
      notes:
        'Đưa một câu hỏi NOT và một câu hỏi paraphrase, yêu cầu học sinh gạch chân từ khoá trong câu hỏi trước khi tìm bài. Đây là bước các em hay bỏ qua nhất.',
      pageLabel: 'Bài 11 · Trang 4',
      audio: [],
    },
    {
      id: 'drill-core',
      kicker: 'Luyện tập 1 · Cơ bản',
      title: '30 câu cơ bản — đọc đoạn ngắn, chọn đáp án',
      lead: 'Mỗi câu kèm một đoạn ngắn tự chứa ngữ cảnh. Chọn đáp án, điền từ, nối cặp hoặc sắp xếp từ rồi bấm “Kiểm tra” để xem giải thích ngay.',
      blocks: [
        {
          kind: 'drill',
          tier: 'basic',
          title: 'Exercise 1 · Reading comprehension · Cơ bản',
          instructions:
            'Mỗi lượt hiện từng câu một, kèm đoạn ngắn ngay trong câu hỏi. Đọc đoạn, trả lời rồi bấm “Kiểm tra” để nhận phản hồi ngay.',
          size: 10,
          questions: [
            {
              id: 'b01',
              level: 'remember',
              kind: 'choice',
              prompt:
                'Read: "Mai\'s school library opens at 7 a.m. and closes at 5 p.m. from Monday to Friday." When does the library close?',
              options: ['5 p.m.', '7 a.m.', '5 a.m.', '7 p.m.'],
              answer: '5 p.m.',
              explanation: 'Bài ghi rõ “closes at 5 p.m.”; các mốc còn lại chỉ là đáp án nhiễu.',
            },
            {
              id: 'b02',
              level: 'remember',
              kind: 'fill',
              prompt:
                'Read: "The school chess club meets every Wednesday afternoon in Room 12." Which day does the chess club meet? ___',
              answer: 'Wednesday',
              accept: ['Wednesday afternoon'],
              explanation: 'Thông tin nằm ở cụm “every Wednesday afternoon”, nên câu trả lời là Wednesday.',
            },
            {
              id: 'b03',
              level: 'remember',
              kind: 'choice',
              prompt:
                'Read: "Many students in Class 9A ride bicycles to school because it is cheap and good for their health." What is the main idea?',
              options: [
                'Riding a bike to school is cheap and healthy.',
                'Class 9A has many new bicycles.',
                'Students in Class 9A cannot afford a bus.',
                'Cycling is dangerous for students.',
              ],
              answer: 'Riding a bike to school is cheap and healthy.',
              explanation: 'Câu duy nhất nêu lý do của cả đoạn là “cheap and good for their health”.',
            },
            {
              id: 'b04',
              level: 'remember',
              kind: 'fill',
              prompt:
                'Read: "Tet is the most important festival in Vietnam. Families clean their homes and cook special food before the holiday." What kind of food do families cook before Tet? ___ food',
              answer: 'special',
              explanation: 'Cụm “cook special food” cho biết loại thức ăn được nhắc tới là special.',
            },
            {
              id: 'b05',
              level: 'remember',
              kind: 'choice',
              prompt:
                'Read: "Da Nang is famous for its beautiful beaches, such as My Khe. Every summer, many visitors come here to swim and relax." Which statement is TRUE?',
              options: [
                'My Khe is a beach in Da Nang.',
                'Da Nang has no beaches.',
                'Visitors come to Da Nang only in winter.',
                'My Khe is a mountain in Da Nang.',
              ],
              answer: 'My Khe is a beach in Da Nang.',
              explanation: 'Bài nói Da Nang nổi tiếng với các bãi biển “such as My Khe”, nên My Khe là bãi biển.',
            },
            {
              id: 'b06',
              level: 'remember',
              kind: 'fill',
              prompt:
                'Read: "Our class planted twenty trees around the school yard last weekend." How many trees did the class plant? ___',
              answer: 'twenty',
              accept: ['20'],
              explanation: 'Con số xuất hiện trực tiếp trong bài là “twenty”.',
            },
            {
              id: 'b07',
              level: 'remember',
              kind: 'choice',
              prompt:
                'Read: "Lan borrowed a book from the library. She read it in two days." What does "it" refer to?',
              options: ['the book', 'the library', 'Lan', 'two days'],
              answer: 'the book',
              explanation: '“It” thay cho danh từ số ít được nhắc ngay trước đó là “a book”.',
            },
            {
              id: 'b08',
              level: 'remember',
              kind: 'match',
              prompt: 'Nối mỗi câu hỏi với dạng câu hỏi đọc hiểu tương ứng.',
              pairs: [
                { left: 'What is the passage mainly about?', right: 'main idea' },
                { left: 'According to the passage, when does the club meet?', right: 'detail' },
                { left: 'What does “it” in paragraph 2 refer to?', right: 'reference' },
                { left: 'What does the word “cheap” mean?', right: 'vocabulary in context' },
              ],
              answer: 'main idea · detail · reference · vocabulary in context',
              explanation: 'Hỏi ý chính là main idea; hỏi mốc thông tin là detail; hỏi đại từ là reference; hỏi nghĩa từ là vocabulary.',
            },
            {
              id: 'b09',
              level: 'remember',
              kind: 'choice',
              prompt:
                'Read: "The book fair will be held in the school playground on Saturday morning." Where will the book fair be held?',
              options: [
                'In the school playground',
                'In the school library',
                'In the classroom',
                'In the city park',
              ],
              answer: 'In the school playground',
              explanation: 'Cụm chỉ địa điểm trong bài là “in the school playground”.',
            },
            {
              id: 'b10',
              level: 'remember',
              kind: 'fill',
              prompt:
                'Read: "Ha Long Bay is in Quang Ninh Province and is famous for its limestone islands." Which province is Ha Long Bay in? ___',
              answer: 'Quang Ninh',
              accept: ['Quang Ninh Province'],
              explanation: 'Bài nói rõ “Ha Long Bay is in Quang Ninh Province”.',
            },
            {
              id: 'b11',
              level: 'remember',
              kind: 'choice',
              prompt:
                'Read: "The football match between Class 9A and 9B ended in a draw: 2–2." What was the result of the match?',
              options: ['2–2', '2–0', '0–2', '3–2'],
              answer: '2–2',
              explanation: '“Ended in a draw: 2–2” nghĩa là hai đội hoà với tỉ số 2–2.',
            },
            {
              id: 'b12',
              level: 'remember',
              kind: 'order',
              prompt: 'Sắp xếp các từ thành câu trả lời cho câu hỏi “When does the school gym open?” (phòng tập mở lúc 6 giờ).',
              tokens: ['The', 'school gym', 'opens', 'at six', "o'clock."],
              answer: "The school gym opens at six o'clock.",
              explanation: 'Câu trả lời lặp lại đúng thông tin giờ mở cửa trong bài: at six o’clock.',
            },
            {
              id: 'b13',
              level: 'understand',
              kind: 'choice',
              prompt:
                'Read: "Nam rarely misses football practice, even when it rains." Which sentence has the same meaning?',
              options: [
                'Nam almost always goes to football practice.',
                'Nam never goes to football practice.',
                'Nam only practises when it is sunny.',
                'Nam hates football practice.',
              ],
              answer: 'Nam almost always goes to football practice.',
              explanation: '“Rarely misses” (hiếm khi nghỉ) được diễn đạt lại là “almost always goes”.',
            },
            {
              id: 'b14',
              level: 'understand',
              kind: 'fill',
              prompt:
                'Read: "Linh looked at the clock and ran to the bus stop." Why did Linh run? She did not want to ___ the bus.',
              answer: 'miss',
              explanation: 'Nhìn đồng hồ rồi chạy cho thấy Linh sợ bị trễ, tức là sợ “miss the bus”.',
            },
            {
              id: 'b15',
              level: 'understand',
              kind: 'choice',
              prompt:
                'Read: "Please turn off the lights and fans before leaving the classroom." What is the purpose of this notice?',
              options: [
                'To save electricity',
                'To clean the classroom',
                'To buy new fans',
                'To change the timetable',
              ],
              answer: 'To save electricity',
              explanation: 'Tắt đèn và quạt khi ra khỏi lớp là để tiết kiệm điện.',
            },
            {
              id: 'b16',
              level: 'understand',
              kind: 'order',
              prompt: 'Sắp xếp các từ thành câu tóm tắt ý chính: câu lạc bộ thu gom sách cũ rồi tặng trẻ em nghèo.',
              tokens: ['The club', 'collects', 'old books', 'and gives', 'them to', 'poor children.'],
              answer: 'The club collects old books and gives them to poor children.',
              explanation: 'Câu tóm tắt giữ đúng hai hành động: thu gom sách cũ và tặng trẻ em nghèo.',
            },
            {
              id: 'b17',
              level: 'understand',
              kind: 'fill',
              prompt:
                'Read: "The bicycle is a cheap and clean way to travel. It does not use petrol and produces no smoke." Why is the bicycle good for the environment? Because it produces no ___.',
              answer: 'smoke',
              explanation: 'Bài nêu lý do thân thiện môi trường là “produces no smoke”.',
            },
            {
              id: 'b18',
              level: 'understand',
              kind: 'choice',
              prompt:
                'Read: "Every year, thousands of tourists visit Ha Long Bay. However, too many boats and too much rubbish are harming the bay." What is the main idea?',
              options: [
                'Tourism is harming Ha Long Bay.',
                'Ha Long Bay has no visitors.',
                'The boats in Ha Long Bay are new.',
                'Tourists should never visit Ha Long Bay.',
              ],
              answer: 'Tourism is harming Ha Long Bay.',
              explanation: 'Câu “However” cho thấy trọng tâm là mặt trái: du lịch đang gây hại cho vịnh.',
            },
            {
              id: 'b19',
              level: 'understand',
              kind: 'match',
              prompt: 'Read: "The festival was colourful, with lanterns and fireworks all night." Nối mỗi từ với nghĩa phù hợp trong ngữ cảnh.',
              pairs: [
                { left: 'colourful', right: 'full of bright colours' },
                { left: 'lanterns', right: 'lights inside paper or glass' },
                { left: 'fireworks', right: 'explosions of light in the sky' },
                { left: 'all night', right: 'from evening until morning' },
              ],
              answer: 'full of bright colours · lights inside paper or glass · explosions of light in the sky · from evening until morning',
              explanation: 'Mỗi từ được hiểu theo đúng ngữ cảnh lễ hội: màu sắc, đèn lồng, pháo hoa và suốt đêm.',
            },
            {
              id: 'b20',
              level: 'understand',
              kind: 'fill',
              prompt:
                'Read: "Hoa\'s family usually visits their grandparents in the countryside during Tet." Who does Hoa\'s family visit during Tet? ___',
              answer: 'grandparents',
              accept: ['their grandparents'],
              explanation: 'Động từ “visits” trong bài đi với tân ngữ “their grandparents”.',
            },
            {
              id: 'b21',
              level: 'understand',
              kind: 'choice',
              prompt:
                'Read: "When the teacher gave back the test, Minh smiled and showed the paper to his friend." How did Minh probably feel?',
              options: ['Pleased', 'Angry', 'Sleepy', 'Hungry'],
              answer: 'Pleased',
              explanation: 'Mỉm cười và khoe bài kiểm tra với bạn cho thấy Minh hài lòng với kết quả.',
            },
            {
              id: 'b22',
              level: 'understand',
              kind: 'choice',
              prompt:
                'Read: "In the school garden, students grow tomatoes, beans and flowers. They water the plants every morning." Which thing is NOT mentioned in the text?',
              options: ['Rice', 'Tomatoes', 'Beans', 'Flowers'],
              answer: 'Rice',
              explanation: 'Bài chỉ nhắc tomatoes, beans và flowers; “rice” không xuất hiện.',
            },
            {
              id: 'b23',
              level: 'apply',
              kind: 'choice',
              prompt:
                'Read: "Last summer, our class built a small library for children in a mountain village. We collected 500 books and painted the room ourselves." Which is the best title?',
              options: [
                'A class project that helps others',
                'How to paint a room',
                'A summer holiday at the beach',
                'Buying 500 new books',
              ],
              answer: 'A class project that helps others',
              explanation: 'Cả đoạn nói về việc cả lớp làm thư viện tặng trẻ em, nên tiêu đề phải bao trùm hoạt động tập thể ấy.',
            },
            {
              id: 'b24',
              level: 'apply',
              kind: 'fill',
              prompt:
                'Read: "The new bike was expensive, but Lan saved money for a year to buy it." Why did Lan save money for a year? ___',
              answer: 'to buy the bike',
              accept: ['to buy a bike'],
              explanation: 'Cụm “saved money … to buy it” nêu rõ mục đích tiết kiệm là để mua chiếc xe đạp.',
            },
            {
              id: 'b25',
              level: 'apply',
              kind: 'order',
              prompt: 'Sắp xếp các từ thành câu nêu lợi ích của việc đạp xe đến trường (giúp học sinh khoẻ mạnh).',
              tokens: ['Cycling', 'to school', 'helps', 'students', 'stay', 'healthy.'],
              answer: 'Cycling to school helps students stay healthy.',
              explanation: 'Cấu trúc “help somebody do something” giữ động từ “stay” ở dạng nguyên thể.',
            },
            {
              id: 'b26',
              level: 'apply',
              kind: 'choice',
              prompt:
                'Read: "Linh and her sister joined the school choir last month. They practise every Thursday after class." What does "They" refer to?',
              options: ['Linh and her sister', 'the school choir', 'the Thursdays', 'the songs'],
              answer: 'Linh and her sister',
              explanation: '“They” là đại từ số nhiều trỏ hai chị em Linh, chứ không trỏ “the school choir”.',
            },
            {
              id: 'b27',
              level: 'apply',
              kind: 'fill',
              prompt:
                'Read: "The family decided to use fewer plastic bags and to cycle to school. They wanted to protect the environment." Why did the family change their habits? ___',
              answer: 'to protect the environment',
              accept: ['to protect the environment.'],
              explanation: 'Câu thứ hai nêu rõ mục đích: “They wanted to protect the environment”.',
            },
            {
              id: 'b28',
              level: 'apply',
              kind: 'match',
              prompt: 'Nối mỗi dạng câu hỏi với việc cần làm khi trả lời.',
              pairs: [
                { left: 'What is the passage mainly about?', right: 'đọc câu đầu và câu cuối mỗi đoạn' },
                { left: 'According to the passage, where …?', right: 'scan tên địa điểm trong bài' },
                { left: 'The word “…” is closest in meaning to …', right: 'đọc cả câu chứa từ đó' },
                { left: 'What does “they” refer to?', right: 'tìm danh từ số nhiều đứng trước' },
              ],
              answer: 'đọc câu đầu và câu cuối mỗi đoạn · scan tên địa điểm trong bài · đọc cả câu chứa từ đó · tìm danh từ số nhiều đứng trước',
              explanation: 'Mỗi dạng câu hỏi cần một thao tác đọc khác nhau như đã học ở phần lý thuyết.',
            },
            {
              id: 'b29',
              level: 'analyze',
              kind: 'choice',
              prompt:
                'Read: "Some people think online classes are easier, but not everyone agrees. Students who study online must manage their own time well." What can be inferred?',
              options: [
                'Online learning requires good time management.',
                'Online classes are always easier.',
                'No one likes online classes.',
                'Students have no homework online.',
              ],
              answer: 'Online learning requires good time management.',
              explanation: 'Câu thứ hai cho biết muốn học online phải tự quản lý thời gian, đó là điều suy ra được.',
            },
            {
              id: 'b30',
              level: 'analyze',
              kind: 'fill',
              prompt:
                'Read: "The notice says the school pool is closed today. Hung put his swimming suit back in his bag." What can we infer about Hung? He will not go ___ today.',
              answer: 'swimming',
              accept: ['to swim'],
              explanation: 'Bể bơi đóng cửa nên việc Hưng cất đồ bơi cho thấy hôm nay bạn ấy không đi bơi.',
            },
          ],
        },
      ],
      notes:
        'Cho học sinh làm cá nhân 4 phút rồi so sánh cặp. Khi chữa, yêu cầu các em chỉ ra câu trong đoạn chứa đáp án trước khi giải thích.',
      pageLabel: 'Bài 11 · Luyện tập 1',
      audio: [],
    },
    {
      id: 'drill-challenge',
      kicker: 'Luyện tập 2 · Nâng cao',
      title: '30 câu nâng cao — suy luận và loại đáp án nhiễu',
      lead: 'Đoạn dài hơn, đáp án nhiễu tinh hơn. Trọng tâm là inference, reference, paraphrase và dạng câu hỏi NOT/EXCEPT.',
      blocks: [
        {
          kind: 'drill',
          tier: 'advanced',
          title: 'Exercise 2 · Reading comprehension · Nâng cao',
          instructions:
            'Đọc đoạn trong mỗi câu rồi trả lời. Câu nâng cao nên đọc kỹ phần giải thích sau khi kiểm tra để hiểu vì sao đáp án nhiễu bị loại.',
          size: 10,
          questions: [
            {
              id: 'c01',
              level: 'remember',
              kind: 'choice',
              prompt:
                'Read: "Mai\'s family has a small garden behind their house. Every morning, her father waters the vegetables before he goes to school to teach. Mai helps him on Sundays." When does Mai help in the garden?',
              options: ['On Sundays', 'Every morning', 'Every evening', 'On Saturdays'],
              answer: 'On Sundays',
              explanation: 'Câu cuối ghi rõ “Mai helps him on Sundays”, các mốc khác thuộc về người bố.',
            },
            {
              id: 'c02',
              level: 'remember',
              kind: 'fill',
              prompt:
                'Read: "The school football team practises every Tuesday and Thursday afternoon. Next month, they will play in the city final." How many times a week does the team practise? ___',
              answer: 'two',
              accept: ['2'],
              explanation: 'Tuesday và Thursday là hai buổi, nên đội tập hai lần mỗi tuần.',
            },
            {
              id: 'c03',
              level: 'remember',
              kind: 'match',
              prompt: 'Read: "The village festival was lively: music played all day and everyone danced in the streets." Nối mỗi từ với nghĩa đúng trong ngữ cảnh.',
              pairs: [
                { left: 'lively', right: 'full of energy and activity' },
                { left: 'all day', right: 'from morning until evening' },
                { left: 'everyone', right: 'all the people' },
                { left: 'streets', right: 'roads in a town or village' },
              ],
              answer: 'full of energy and activity · from morning until evening · all the people · roads in a town or village',
              explanation: 'Bốn từ đều được hiểu theo đúng nghĩa chúng mang trong câu tả lễ hội.',
            },
            {
              id: 'c04',
              level: 'remember',
              kind: 'order',
              prompt: 'Sắp xếp các từ thành câu nêu thông tin trong bài (câu lạc bộ đọc sách có 25 thành viên và họp ở thư viện trường).',
              tokens: ['The reading club', 'has', '25 members', 'and meets', 'in the school library.'],
              answer: 'The reading club has 25 members and meets in the school library.',
              explanation: 'Câu cần giữ đúng hai thông tin: số thành viên và địa điểm họp.',
            },
            {
              id: 'c05',
              level: 'understand',
              kind: 'choice',
              prompt:
                'Read: "Many students in big cities now go to school by electric bike. It is faster than walking and cheaper than a motorbike, and it does not make the air dirty." What is the main idea?',
              options: [
                'Electric bikes have several advantages for students.',
                'Motorbikes are cheaper than electric bikes.',
                'Walking is the fastest way to school.',
                'Electric bikes make the air dirty.',
              ],
              answer: 'Electric bikes have several advantages for students.',
              explanation: 'Đoạn liệt kê nhiều ưu điểm của xe đạp điện nên ý chính là các ưu điểm đó.',
            },
            {
              id: 'c06',
              level: 'understand',
              kind: 'fill',
              prompt:
                'Read: "The match started at 4 p.m., but the referee stopped it after ten minutes because of lightning." Why did the referee stop the match? Because it was ___.',
              answer: 'dangerous',
              accept: ['unsafe'],
              explanation: 'Sét đánh trong lúc thi đấu là nguy hiểm, nên trọng tài phải dừng trận.',
            },
            {
              id: 'c07',
              level: 'understand',
              kind: 'choice',
              prompt:
                'Read: "On the school trip to Ha Long Bay, the students visited a cave, swam at the beach and took a boat trip. They did not have time to visit the night market." What did the students NOT do?',
              options: ['Visit the night market', 'Visit a cave', 'Swim at the beach', 'Take a boat trip'],
              answer: 'Visit the night market',
              explanation: 'Bài nói rõ các em “did not have time to visit the night market”.',
            },
            {
              id: 'c08',
              level: 'understand',
              kind: 'order',
              prompt: 'Sắp xếp các từ thành câu tóm tắt thông tin: Đà Nẵng có phố đi bộ mới ven sông, mở vào cuối tuần.',
              tokens: ['Da Nang', 'has', 'a new walking street', 'near the river', 'that opens', 'every weekend.'],
              answer: 'Da Nang has a new walking street near the river that opens every weekend.',
              explanation: 'Mệnh đề “that opens every weekend” bổ nghĩa cho “a new walking street”.',
            },
            {
              id: 'c09',
              level: 'understand',
              kind: 'fill',
              prompt:
                'Read: "The book was so gripping that Lan read it in one evening without stopping." The word "gripping" is closest in meaning to ___.',
              answer: 'exciting',
              accept: ['interesting', 'very interesting'],
              explanation: 'Đọc một mạch cả buổi tối cho thấy sách rất hấp dẫn, tức là “exciting”.',
            },
            {
              id: 'c10',
              level: 'understand',
              kind: 'match',
              prompt: 'Nối mỗi thao tác đọc với mục đích tương ứng.',
              pairs: [
                { left: 'Read the title and the first sentence', right: 'để dự đoán ý chính' },
                { left: 'Underline names, numbers and dates', right: 'để scan chi tiết nhanh' },
                { left: 'Read the sentence before and after “it”', right: 'để tìm danh từ được thay thế' },
                { left: 'Check every word of an option', right: 'để loại đáp án không có trong bài' },
              ],
              answer: 'để dự đoán ý chính · để scan chi tiết nhanh · để tìm danh từ được thay thế · để loại đáp án không có trong bài',
              explanation: 'Mỗi thao tác phục vụ một dạng câu hỏi khác nhau như đã học ở phần lý thuyết.',
            },
            {
              id: 'c11',
              level: 'apply',
              kind: 'choice',
              prompt:
                'Read: "Every Saturday, a group of students collects rubbish along the beach in Da Nang. Last month, they picked up 300 kilos of plastic and sent it for recycling." Which is the best title?',
              options: [
                'Students cleaning up a beach',
                'A swimming competition',
                'How plastic is made',
                'A new restaurant by the sea',
              ],
              answer: 'Students cleaning up a beach',
              explanation: 'Cả đoạn nói về nhóm học sinh dọn rác bãi biển nên tiêu đề phù hợp nhất là hoạt động này.',
            },
            {
              id: 'c12',
              level: 'apply',
              kind: 'fill',
              prompt:
                'Read: "Please do not leave your bicycles in front of the school gate. Use the bicycle parking area behind the main building." What is the purpose of this notice? To tell students where to ___ their bicycles.',
              answer: 'park',
              accept: ['leave'],
              explanation: 'Thông báo chỉ chỗ để xe nên mục đích là nhắc học sinh nơi gửi xe.',
            },
            {
              id: 'c13',
              level: 'apply',
              kind: 'choice',
              prompt:
                'Read: "When the teacher asked who wanted to join the clean-up day, only five students raised their hands. The class monitor looked at the floor and said nothing." What can we infer about the class monitor?',
              options: [
                'She was disappointed.',
                'She was happy with the class.',
                'She did not know about the event.',
                'She wanted to raise her hand higher.',
              ],
              answer: 'She was disappointed.',
              explanation: 'Cúi nhìn sàn và im lặng khi chỉ có năm bạn giơ tay cho thấy lớp trưởng thất vọng.',
            },
            {
              id: 'c14',
              level: 'apply',
              kind: 'fill',
              prompt:
                'Read: "Many families in the city grow vegetables on their roofs. They say it is a good way to have fresh food." What does "it" refer to? ___',
              answer: 'growing vegetables',
              accept: ['growing vegetables on their roofs'],
              explanation: '“It” trỏ hoạt động được nhắc ngay trước: trồng rau trên mái nhà.',
            },
            {
              id: 'c15',
              level: 'apply',
              kind: 'order',
              prompt: 'Sắp xếp các từ thành câu nêu rằng đi Hạ Long mùa đông rẻ hơn mùa hè.',
              tokens: ['Travelling', 'to Ha Long Bay', 'in winter', 'is cheaper', 'than', 'in summer.'],
              answer: 'Travelling to Ha Long Bay in winter is cheaper than in summer.',
              explanation: 'So sánh hơn với tính từ ngắn “cheap”: cheaper than, đúng vị trí sau “is”.',
            },
            {
              id: 'c16',
              level: 'apply',
              kind: 'choice',
              prompt:
                'Read: "The reading club started with eight members three years ago. Today, more than sixty students join its weekly meetings." Which statement is TRUE?',
              options: [
                'The club has grown quickly.',
                'The club has fewer members now.',
                'The club started last year.',
                'Only teachers join the club.',
              ],
              answer: 'The club has grown quickly.',
              explanation: 'Từ tám thành viên lên hơn sáu mươi trong ba năm cho thấy câu lạc bộ phát triển nhanh.',
            },
            {
              id: 'c17',
              level: 'apply',
              kind: 'fill',
              prompt:
                'Read: "To prepare for Tet, Hoa\'s family cleans the house, buys new clothes and cooks banh chung. They also visit their neighbours on the second day." Which activity is NOT done before Tet? Visiting ___.',
              answer: 'neighbours',
              accept: ['neighbors'],
              explanation: 'Việc thăm hàng xóm diễn ra “on the second day”, tức là sau Tết, không phải trước Tết.',
            },
            {
              id: 'c18',
              level: 'apply',
              kind: 'match',
              prompt: 'Read: "The road to school was flooded after the storm, so the students had to walk a longer way." Nối mỗi câu hỏi với thông tin trong bài.',
              pairs: [
                { left: 'Why did the students take a longer way?', right: 'the road to school was flooded' },
                { left: 'What caused the flood?', right: 'the storm' },
                { left: 'What did the students have to do?', right: 'walk a longer way' },
                { left: 'What was affected?', right: 'the road to school' },
              ],
              answer: 'the road to school was flooded · the storm · walk a longer way · the road to school',
              explanation: 'Mỗi câu hỏi ứng với một cụm thông tin riêng trong câu: nguyên nhân, việc phải làm và đối tượng bị ảnh hưởng.',
            },
            {
              id: 'c19',
              level: 'apply',
              kind: 'choice',
              prompt:
                'Read: "The old bicycle was rusty, but Minh repaired it carefully and now it runs smoothly." What does "rusty" mean?',
              options: [
                'old and damaged by water',
                'new and shiny',
                'fast and safe',
                'heavy and wide',
              ],
              answer: 'old and damaged by water',
              explanation: 'Xe cũ bị gỉ sét nên “rusty” là cũ và bị hư hại, đối lập với “new and shiny”.',
            },
            {
              id: 'c20',
              level: 'apply',
              kind: 'fill',
              prompt:
                'Read: "Not all students agree that homework is useful. Some say it helps them revise, while others think it takes away their free time." The passage says that students ___.',
              answer: 'have different opinions',
              accept: ['disagree', 'have different views'],
              explanation: '“Some say … while others think …” cho thấy học sinh có nhiều ý kiến khác nhau.',
            },
            {
              id: 'c21',
              level: 'analyze',
              kind: 'choice',
              prompt:
                'Read: "Linh had prepared for the speaking test all week. When her turn came, she spoke clearly and answered every question without looking at her notes." What can be inferred?',
              options: [
                'Her hard work helped her do well.',
                'She had not prepared for the test.',
                'She read all her answers from the notes.',
                'She refused to take the test.',
              ],
              answer: 'Her hard work helped her do well.',
              explanation: 'Chuẩn bị cả tuần rồi nói rõ ràng, không cần nhìn giấy cho thấy việc ôn tập đã giúp bạn ấy làm tốt.',
            },
            {
              id: 'c22',
              level: 'analyze',
              kind: 'fill',
              prompt:
                'Read: "Come and join our tree-planting day! Bring gloves, wear old clothes and help us make the school greener." What is the writer\'s purpose? To ___ students to join an activity.',
              answer: 'encourage',
              accept: ['invite', 'persuade'],
              explanation: 'Câu mệnh lệnh “Come and join…” cho thấy người viết muốn kêu gọi, khuyến khích học sinh tham gia.',
            },
            {
              id: 'c23',
              level: 'analyze',
              kind: 'order',
              prompt: 'Sắp xếp các từ thành câu nêu ý chính: đọc sách mỗi ngày mở rộng hiểu biết của em.',
              tokens: ['Reading books', 'every day', 'widens', 'your', 'knowledge.'],
              answer: 'Reading books every day widens your knowledge.',
              explanation: '“Reading books every day” làm chủ ngữ số ít nên động từ “widens” thêm -s.',
            },
            {
              id: 'c24',
              level: 'analyze',
              kind: 'choice',
              prompt:
                'Read: "The festival in Hoi An lasts three days. Visitors can see lanterns, listen to traditional music and try local food." Which statement is probably true but NOT mentioned in the passage?',
              options: [
                'The festival is popular with tourists.',
                'The festival lasts three days.',
                'Visitors can see lanterns.',
                'Visitors can try local food.',
              ],
              answer: 'The festival is popular with tourists.',
              explanation: 'Ba đáp án còn lại được bài nói rõ; “popular with tourists” nghe hợp lý nhưng bài không hề nhắc.',
            },
            {
              id: 'c25',
              level: 'analyze',
              kind: 'fill',
              prompt:
                'Read: "The bicycle lane is for cyclists only. Walkers, cars and motorbikes must use other roads." What does the word "only" tell us about other road users? They are ___.',
              answer: 'not allowed',
              accept: ['not permitted'],
              explanation: '“Only” giới hạn làn đường cho người đi xe đạp, nên các nhóm khác không được đi vào.',
            },
            {
              id: 'c26',
              level: 'analyze',
              kind: 'match',
              prompt: 'Read: "Nam\'s team lost the final 1–2. After the whistle, Nam shook hands with the other players and smiled." Nối mỗi kết luận với bằng chứng trong bài.',
              pairs: [
                { left: 'Why do we know the match ended?', right: 'the whistle was blown' },
                { left: 'Why do we know the score was close?', right: 'it was 1–2' },
                { left: 'Why do we know Nam was not angry?', right: 'he smiled' },
                { left: 'Why do we know the teams were friendly?', right: 'they shook hands' },
              ],
              answer: 'the whistle was blown · it was 1–2 · he smiled · they shook hands',
              explanation: 'Mỗi kết luận đều phải dựa vào một chi tiết cụ thể trong bài, không dựa vào cảm nhận.',
            },
            {
              id: 'c27',
              level: 'analyze',
              kind: 'choice',
              prompt:
                'Read: "The sky turned dark and the wind became stronger. The boys quickly packed up their football and ran home." What will probably happen next?',
              options: [
                'It will rain heavily.',
                'The boys will keep playing.',
                'The sun will come out.',
                'The wind will stop at once.',
              ],
              answer: 'It will rain heavily.',
              explanation: 'Trời tối sầm, gió mạnh và các bạn chạy về là dấu hiệu sắp mưa lớn.',
            },
            {
              id: 'c28',
              level: 'analyze',
              kind: 'fill',
              prompt:
                'Read: "The teacher said, \'Your essay is good, but it could be even better with more examples.\'" What did the teacher think of the essay? It was good but needed ___.',
              answer: 'more examples',
              explanation: 'Mệnh đề sau “but” nêu rõ điều cần cải thiện: thêm nhiều ví dụ hơn.',
            },
            {
              id: 'c29',
              level: 'analyze',
              kind: 'choice',
              prompt:
                'Read: "Some people believe that children should only study, not help at home. Others think that doing simple chores teaches children responsibility and teamwork." What is the passage mainly about?',
              options: [
                'Two different views on children doing housework',
                'Why children should never do housework',
                'How to cook a family dinner',
                'The best way to study for exams',
              ],
              answer: 'Two different views on children doing housework',
              explanation: 'Đoạn nêu hai luồng ý kiến trái ngược nhau về việc trẻ em làm việc nhà.',
            },
            {
              id: 'c30',
              level: 'analyze',
              kind: 'order',
              prompt: 'Sắp xếp các từ thành câu kết luận rút ra từ bài học: đọc câu hỏi trước giúp ta biết cần tìm gì trong bài.',
              tokens: ['Reading', 'the questions first', 'helps us', 'know', 'what to look for.'],
              answer: 'Reading the questions first helps us know what to look for.',
              explanation: 'Cấu trúc “help somebody do something” giữ “know” ở dạng nguyên thể sau “helps us”.',
            },
          ],
        },
      ],
      notes:
        'Bài này khó hơn nên cho học sinh làm theo cặp. Câu c13, c21, c24, c25 là các câu suy luận then chốt — chữa kỹ để học sinh thấy vì sao đáp án nhiễu bị loại.',
      pageLabel: 'Bài 11 · Luyện tập 2',
      audio: [],
    },
    {
      id: 'wrap',
      kicker: 'Tổng kết',
      title: 'Quy trình 3 bước khi làm bài đọc hiểu',
      lead: 'Đọc câu hỏi → skim/scan tìm đúng chỗ → đối chiếu từng đáp án với bài. Làm đúng thứ tự này, phần lớn bẫy sẽ lộ ra.',
      blocks: [
        {
          kind: 'steps',
          items: [
            { title: 'Đọc câu hỏi trước', body: 'Gạch từ khoá và nhận diện dạng câu hỏi: main idea, detail, inference, reference hay vocabulary.' },
            { title: 'Skim rồi scan đúng chỗ', body: 'Skim nắm chủ đề từng đoạn, scan tên riêng, con số, ngày tháng để tìm câu chứa thông tin.' },
            { title: 'Đối chiếu từng đáp án với bài', body: 'Loại đáp án không được bài nhắc tới, cảnh giác với NOT/EXCEPT và đại từ quy chiếu.' },
          ],
        },
        {
          kind: 'callout',
          tone: 'remember',
          title: 'Bài tập về nhà',
          body: 'Chọn một đoạn đọc ngắn trong sách (về trường học, Tết hoặc môi trường), tự viết 5 câu hỏi: 1 main idea, 2 detail, 1 inference và 1 vocabulary in context. Ghi bên cạnh câu trong bài chứa đáp án.',
        },
      ],
      notes:
        'Exit ticket: mỗi học sinh nói một bẫy vừa gặp khi làm bài và cách mình loại đáp án nhiễu. Tiết sau chuyển sang dạng bài viết đoạn văn.',
      pageLabel: 'Bài 11 · Tổng kết',
      audio: [],
    },
  ],
};

export default lesson;
