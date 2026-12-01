import type { Dictionary } from '../types';

/**
 * Vietnamese copy for the portal shell. Mirrors `en/dashboard.ts` key for key — the
 * `Dictionary` type makes a missing or mistyped entry a compile error.
 */
export const dashboard: Dictionary['dashboard'] = {
  brand: { product: 'WordCrew', portal: 'Cổng' },
  navAria: 'Các mục trong bảng điều khiển',

  nav: {
    games: 'Luyện từ',
    tools: 'Công cụ giảng dạy',
    class: 'Lớp của tôi',
    teaching: 'Học liệu giảng dạy',
    progress: 'Tiến độ của tôi',
    account: 'Tài khoản',
    admin: 'Quản trị',
    accounts: 'Quản lý tài khoản',
  },

  sections: {
    games: { title: 'Bộ luyện từ', subtitle: 'Chọn một chế độ và bắt đầu ván mới.' },
    tools: {
      title: 'Công cụ giảng dạy',
      subtitle: 'Công cụ lớp học đi kèm phần luyện từ — không điểm số, không bảng xếp hạng.',
    },
    class: {
      title: 'Lớp của tôi',
      subtitle: 'Giao bài, nhận bài, và xem cả lớp tiến bộ.',
    },
    teaching: {
      title: 'Học liệu giảng dạy',
      subtitle: 'Biến file PDF và audio của giáo trình thành bài giảng trình chiếu cho lớp.',
    },
    progress: { title: 'Tiến độ của tôi', subtitle: 'Số ván, điểm số và chuỗi ngày của bạn.' },
    account: { title: 'Tài khoản', subtitle: 'Trạng thái đăng nhập và thiết bị này.' },
    admin: {
      title: 'Quản trị',
      subtitle: 'Đơn hàng, doanh thu, cấp quyền và kỷ lục Solo.',
    },
    accounts: {
      title: 'Quản lý tài khoản',
      subtitle: 'Mọi tài khoản, FREE hay PRO, ai đang online và ai mở được công cụ.',
    },
  },

  games: {
    dailyAria: 'Thử thách hôm nay',
    dailyTitle: 'Thử thách hôm nay đang chờ bạn',
    dailyStreak: (days: number) =>
      `🔥 Chuỗi ${days} ngày — đừng để đứt. Mọi người cùng một bậc thang, khoảng 90 giây.`,
    dailyFresh: 'Mọi người cùng một bậc thang. Mỗi ngày một ván, khoảng 90 giây.',
    playToday: 'Chơi hôm nay',

    welcomeBack: (name: string) => `Chào mừng trở lại, ${name}.`,
    heroTitle: 'Luyện từ vựng mà cả lớp cùng hò reo.',
    heroBody:
      'Một người mô tả từ, cả nhóm đoán trước khi hết giờ. Chuyền một màn hình quanh lớp — không cần tài khoản, không cần thêm thiết bị.',
    playFull: 'Chơi bản đầy đủ',
    playDemo: 'Chơi bản dùng thử',
    fullVersion: 'Bản đầy đủ',
    freeDemo: 'Bản dùng thử',
    unlockFull: 'Mở khóa bản đầy đủ',
    leaderboard: 'Bảng xếp hạng Solo',
    leaderboardAria: 'Mở bảng xếp hạng Solo',

    describe: 'Mô tả từ này',
    sampleClue: 'Nó cảnh báo tàu thuyền tránh xa những rạn đá lúc đêm.',
    sampleRound: 'Vòng 3/8',

    statsAria: 'Trong hộp có gì',
    stats: { words: 'Từ sẵn sàng', packs: 'Bộ CEFR', modes: 'Chế độ chơi' },
    chips: {
      levels: 'Trình độ Pre-A1 đến B2',
      words: (count: string) => `${count} từ`,
      passAndPlay: 'Chuyền tay nhau chơi',
      offline: 'Chơi được offline',
    },
    game: {
      tagline: 'Một người mô tả từ, cả nhóm đoán trước khi hết giờ.',
      meta: 'Chế độ Thường, Địa ngục, Đồng đội và Chơi đơn',
    },
    perks: [
      {
        title: 'Bộ từ Cambridge CEFR',
        body: 'Từ Starters đến B2 First. Chọn trình độ cho lớp là có ngay danh sách từ.',
      },
      {
        title: 'Vẫn chạy khi mất mạng',
        body: 'Cài một lần lên laptop của lớp; mất wifi vẫn dùng được.',
      },
      {
        title: 'Không cần thiết lập',
        body: 'Học sinh chỉ việc chạm màn hình. Không tài khoản, không lời mời, không cần thêm thiết bị.',
      },
    ],
    play: 'Chơi',
  },

  tools: {
    definition: {
      slot: 'Công cụ 1',
      name: 'Kiểm tra từ vựng',
      summary:
        'Kiểm tra một trình độ CEFR từ A1 đến B2, hoặc dán danh sách từ của tuần này. Nghĩa được điền sẵn để bạn xem lại, và học sinh nhận báo cáo thay vì điểm số.',
      meta: ['Trình độ A1–B2', 'Danh sách từ của bạn', 'Báo cáo từng học sinh'],
    },
    lockedPayment:
      'Công cụ này thuộc bản đầy đủ. Mở khóa một lần là dùng được mãi, kể cả khi offline trên thiết bị này.',
    lockedRole:
      'Công cụ này dành cho tài khoản giáo viên. Nhờ quản trị viên gán tài khoản của bạn thành giáo viên trong Quản lý tài khoản.',
    unlockFull: 'Mở khóa bản đầy đủ',
    footerFree: (date: string) => `Miễn phí cho mọi người đến ${date}.`,
    footerPaid: 'Đã bao gồm trong bản đầy đủ.',
    footerRole: 'Đã bao gồm với tài khoản giáo viên.',
    open: (slot: string) => `Mở ${slot}`,
    more: 'Sẽ còn thêm công cụ trên kệ này.',
  },

  class: {
    signIn:
      'Đăng nhập để vào lớp. Giáo viên có thể thêm địa chỉ email này hoặc đưa bạn mã lớp sáu ký tự — cách nào thì bài tập cũng hiện ở đây.',
  },

  teaching: {
    libraryHint:
      'Tạo bài giảng từ file PDF và audio nghe của giáo trình, rồi trình chiếu ngay trong cổng — không cần phần mềm khác.',
    emptyHint:
      'Bài giảng bạn tạo được lưu trên thiết bị này. Hai giáo trình Cambridge Guide to IELTS và Grammar Grade 9 có sẵn trong ứng dụng.',
    create: 'Tạo bài giảng',
    createTitle: 'Tạo bài giảng mới',
    createBody:
      'Chọn file PDF, chọn khoảng trang cho bài học, rồi gắn các file audio đi kèm. Mọi thứ được lưu trên thiết bị này.',
    readyMade: 'Có sẵn',
    yourLesson: 'Bài của bạn',
    slidesCount: (count: number) => `${count} trang chiếu`,
    audioCount: (count: number) => `${count} file audio`,
    present: 'Trình chiếu',
    download: 'Tải file',
    downloadTitle: 'Tải bài giảng thành một file HTML trình chiếu độc lập',
    downloadFailed: 'Không tạo được file trình chiếu.',
    delete: 'Xoá',
    deleteAsk: (title: string) =>
      `Xoá “${title}”? Bài giảng và các file media sẽ bị xoá khỏi thiết bị này.`,
    deleteLabel: 'Xoá',
    deleted: 'Đã xoá bài giảng.',

    details: 'Thông tin bài giảng',
    titleLabel: 'Tiêu đề',
    subtitleLabel: 'Phụ đề',
    sourceLabel: 'Giáo trình',
    levelLabel: 'Trình độ',
    pagesLabel: 'Trang',
    defaultSource: 'Học liệu của bạn',

    pdfLabel: 'File PDF',
    choosePdf: 'Chọn file PDF',
    pageFrom: 'Từ trang',
    pageTo: 'Đến trang',
    pagesInFile: (count: number) => `File có ${count} trang`,
    generate: 'Tạo trang chiếu',
    generating: 'Đang đọc PDF…',
    renderProgress: (done: number, total: number) => `Đang đọc trang ${done}/${total}…`,
    readError: 'Không đọc được file PDF này. Hãy thử file khác.',
    noTextFound:
      'PDF này không có lớp văn bản (trang scan). Các trang chiếu đã được tạo trống — bạn hãy nhập nội dung cho từng trang.',

    audioLibrary: 'Kho audio',
    addAudioFiles: 'Thêm file audio',
    audioHint: 'Gắn từng track vào trang chiếu bên dưới.',
    noAudio: 'Chưa có file audio nào.',

    slidesLabel: 'Các trang chiếu',
    slideN: (number: number) => `Trang ${number}`,
    slideTitle: 'Tiêu đề trang',
    bulletsLabel: 'Gạch đầu dòng — mỗi dòng một ý',
    notesLabel: 'Ghi chú giáo viên (không hiện khi trình chiếu)',
    addAudioToSlide: 'Gắn audio vào trang này',
    removeAudio: 'Bỏ audio',
    removeSlide: 'Xoá trang',
    noSlides: 'Chọn khoảng trang rồi bấm tạo trang chiếu.',

    save: 'Lưu bài giảng',
    saving: 'Đang lưu…',
    cancel: 'Huỷ',
    saved: 'Đã lưu bài giảng trên thiết bị này.',
    storageError: 'Không lưu được bài giảng trên thiết bị này.',
    incomplete: 'Cần có tiêu đề và ít nhất một trang chiếu.',

    presentHint: '← → chuyển trang · A đáp án · S băng ghi âm · N ghi chú · F toàn màn hình · Esc đóng',
    notes: 'Ghi chú',
    fullscreen: 'Toàn màn hình',
    exit: 'Thoát',
    slideOf: (current: number, total: number) => `Trang ${current} / ${total}`,
    slidePrev: 'Trang trước',
    slideNext: 'Trang sau',
    close: 'Đóng',

    bookLibrary: 'Thư viện giáo trình',
    readyOf: (ready: number, total: number) => `${ready}/${total} bài đã số hoá`,
    pagesRange: (pages: string) => `Trang ${pages}`,
    pageLabel: (pages: string) => `Trang ${pages}`,
    notDigitised: 'Chưa số hoá.',
    planned: 'Dự kiến',
    loading: 'Đang mở…',
    loadFailed: 'Không mở được bài này.',
    yourLessons: 'Bài bạn tự tạo',
    answer: 'Đáp án',
    answers: 'Đáp án',
    tapToReveal: 'Chạm để xem đáp án',
    transcript: 'Băng ghi âm',
    play: 'Phát',
    pause: 'Tạm dừng',
    scriptHint: 'Bấm vào câu bất kỳ để tua audio tới đó · Space phát/tạm dừng · Esc đóng',
    goal: 'Mục tiêu hôm nay',
    audioLabel: 'Âm thanh',

    drillMeta: (perSet: number, sets: number, bank: number) =>
      `${perSet} câu mỗi bộ · ${sets} bộ · ngân hàng ${bank} câu`,
    drillProgress: (checked: number, total: number) => `Đã kiểm tra ${checked}/${total}`,
    drillReset: 'Reset',
    drillRetry: 'Làm lại bộ này',
    drillScore: (correct: number, total: number) => `${correct}/${total} câu đúng`,
    drillGreat: 'Xuất sắc — bạn đã làm chủ chuyên đề này.',
    drillOkay: 'Khá tốt — xem lại các câu sai rồi thử bộ mới.',
    drillLow: 'Hãy đọc lại lý thuyết rồi quay lại với một bộ mới.',
    drillAnswer: 'Đáp án đúng',
    drillPlaceholder: 'Nhập câu trả lời…',
    drillUnanswered: (count: number) => `Còn ${count} câu chưa kiểm tra.`,
    drillRandomHint: 'Bấm “Reset” để xoá tiến độ và xáo lại thứ tự câu trong bộ hiện tại.',
    drillLevels: {
      remember: 'Nhận biết',
      understand: 'Thông hiểu',
      apply: 'Vận dụng',
      analyze: 'Vận dụng cao',
    },
    drillTier: { basic: 'Cơ bản', advanced: 'Nâng cao' },
    drillSetTab: (index: number) => `Bộ ${index}`,
    drillSetOf: (current: number, total: number) => `Bộ ${current}/${total}`,
    drillQuestionOf: (current: number, total: number) => `Câu ${current}/${total}`,
    drillPrev: 'Câu trước',
    drillNext: 'Câu tiếp',
    drillCheckOne: 'Kiểm tra',
    drillCorrect: 'Chính xác',
    drillWrong: 'Chưa đúng',
    drillSeeResult: 'Xem kết quả',
    drillBackToSet: 'Quay lại làm bài',
    drillNextSet: 'Sang bộ tiếp',
    drillSetResult: 'Kết quả bộ này',
    drillOrderHint: 'Chạm hoặc kéo các từ theo đúng thứ tự để tạo câu.',
    drillOrderReset: 'Xoá hết',
    drillOrderSlot: 'Thả từ vào đây',
    drillMatchHint: 'Kéo từ bên phải vào ô trống, hoặc chạm từ rồi chạm ô.',
    drillMatchPool: 'Từ để nối',
    drillMatchEmpty: 'Chạm để chọn',
    drillViewOne: 'Một câu',
    drillViewAll: 'Cả bộ',
    drillAllHint: 'Chạm vào một câu để mở lại chế độ một câu và chấm điểm.',
    drillZoomLess: 'Cỡ chữ nhỏ hơn',
    drillZoomMore: 'Cỡ chữ lớn hơn',
  },

  progress: {
    signIn: 'Đăng nhập để đồng bộ số ván và điểm số giữa các thiết bị.',
    stats: {
      streak: 'Chuỗi ngày',
      rounds: 'Số ván đã chơi',
      best: 'Điểm cao nhất',
      guessed: 'Số từ đã đoán',
      bestStreak: 'Chuỗi dài nhất',
    },
    dailyTitle: '🌅 Thử thách hằng ngày',
    dailyBody: (freezes: number) =>
      `Mỗi ngày một bậc thang cố định — mọi người chơi cùng một bộ từ. Ngày bỏ lỡ được bù bằng một lượt băng, tối đa ${freezes} lượt mỗi tháng.`,
    playAgain: 'Chơi lại',
    playToday: 'Chơi hôm nay',
    dayStreak: 'Chuỗi ngày',
    bestStreak: 'Chuỗi dài nhất',
    freezesLeft: 'Lượt băng còn lại',
    badgeNext: (days: number, emoji: string, label: string) =>
      `Còn ${days} ngày nữa đến ${emoji} ${label}`,
    badgeAll: 'Đã mở mọi huy hiệu — huyền thoại.',
    badges: {
      Regular: 'Đều đặn',
      Committed: 'Quyết tâm',
      Unstoppable: 'Không ngừng',
      Legend: 'Huyền thoại',
      Icon: 'Biểu tượng',
    },
    last7: '7 ngày qua',
    noRuns: 'Chưa có ván nào trong 7 ngày qua. Hôm nay là một ngày đẹp để bắt đầu.',
    noRun: 'chưa chơi',
  },

  account: {
    signedIn: 'Đã đăng nhập',
    notSignedIn: 'Chưa đăng nhập',
    guest: 'Đang chơi với tư cách khách trên thiết bị này.',
    displayName: 'Tên hiển thị',
    displayNameBody:
      'Đây là tên hiện trên bảng xếp hạng Solo. Bạn có thể đổi 30 ngày một lần; liên hệ quản trị viên nếu cần sớm hơn.',
    yourName: 'Tên của bạn',
    saveName: 'Lưu tên',
    cooldown: (date: string) =>
      `Bạn có thể đổi tên lại vào ${date}. Liên hệ quản trị viên nếu cần sớm hơn.`,
    thisDevice: 'Thiết bị này',
    unlocked: 'Đã mở khóa bản đầy đủ.',
    demo: 'Đang dùng bản dùng thử miễn phí.',
    purchases: 'Các gói đã mua',
    purchasedOn: (date: string) => `Đã mua ${date}`,
    purchased: 'Đã mua',
    owned: 'Sở hữu',
    planLifetime: 'Vĩnh viễn',
    planDaysLeft: (days: number) => `Còn ${days} ngày`,
    planExpired: 'Đã hết hạn — quay lại giới hạn bản demo. Gia hạn để dùng bản đầy đủ.',
    pending: 'Chuyển khoản đang chờ',
    refresh: 'Làm mới',
    pendingBody: 'Các giao dịch chưa khớp với đơn nào. Giữ mã bên dưới để được hỗ trợ.',
    expired: 'Đã hết hạn',
    awaiting: 'Đang chờ chuyển khoản',
    status: { paid: 'Đã trả', pending: 'Đang chờ', expired: 'Hết hạn' } as Record<string, string>,
    updated: 'Đã cập nhật tên hiển thị.',
    updateFailed: 'Không cập nhật được tên của bạn.',
  },

  admin: {
    revenue: 'Doanh thu',
    paidOrders: 'Đơn đã thanh toán',
    granted: 'Đã cấp',
    pending: 'Đang chờ',
    grant: 'Cấp quyền truy cập',
    grantBody:
      'Cấp bản quyền có thời hạn cho một email mà không cần thanh toán. Tài khoản sẽ nhận được ở lần đăng nhập tiếp theo trên bất kỳ thiết bị nào; hết hạn thì tự trở về bản miễn phí.',
    grantPlaceholder: 'student@example.com',
    working: 'Đang xử lý…',
    grantButton: 'Cấp',
    recentOrders: 'Đơn gần đây',
    refresh: 'Làm mới',
    noOrders: 'Chưa có đơn nào.',
    unknown: 'Tài khoản không xác định',
    revoke: 'Thu hồi',
    markPaid: 'Đánh dấu đã trả',
    grantDone: (email: string, key: string, until: string) =>
      `Đã cấp cho ${email} · ${key} · hết hạn ${until}`,
    grantFailed: 'Không cấp được quyền truy cập.',
    revokeAsk: (key: string) => `Thu hồi ${key}? Bản quyền sẽ ngừng mở khóa ngay lập tức.`,
    revokeLabel: 'Thu hồi',
    revoked: (key: string) => `Đã thu hồi ${key}.`,
    revokeFailed: 'Không thu hồi được bản quyền đó.',
    reconcileAsk: (code: string) =>
      `Đánh dấu ${code} là đã thanh toán và phát hành bản quyền? Chỉ làm khi tiền đã về tài khoản.`,
    reconcileLabel: 'Đánh dấu đã trả',
    alreadyPaid: (code: string) => `${code} đã được thanh toán trước đó.`,
    reconcileDone: (code: string, key: string) => `Đã đánh dấu ${code} là đã trả · ${key}`,
    reconcileFailed: 'Không cập nhật được đơn đó.',
  },
};
