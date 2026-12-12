/**
 * Bản dịch tiếng Việt cho game Gắp từ vựng hai người chơi: màn hình máy chiếu, tay cầm
 * trên điện thoại và thẻ mở phòng trong mục Luyện từ.
 */
export const claw = {
  card: {
    badge: '2 người · trực tiếp',
    title: 'Gắp từ vựng',
    body: 'Hai điện thoại quét mã QR để điều khiển hai cần gắp — một từ thanh trên, một từ thanh dưới — cùng gắp đúng từ tiếng Anh khớp với nghĩa tiếng Việt.',
    meta: ['Vào bằng QR · Android + iOS', 'Cần gắp trên và dưới', 'Nghĩa tiếng Việt'],
    play: 'Mở phòng',
  },

  host: {
    title: 'Gắp từ vựng',
    subtitle: 'Hai điện thoại, một màn hình. Quét mã, căn cần và gắp đúng từ.',
    liveBadge: '2 người · trực tiếp',
    lobbyTitle: 'Quét mã để gắp',
    lobbyBody:
      'Người chơi 1 quét mã màu xanh, người chơi 2 quét mã màu cam. Giữ màn hình này trên máy chiếu.',
    scanHint: 'Dùng camera điện thoại — không cần cài app.',
    roomCode: 'Mã phòng',
    meaningLabel: 'Nghĩa tiếng Việt',
    player1: 'Người chơi 1',
    player2: 'Người chơi 2',
    waiting: 'Đang chờ điện thoại…',
    joined: 'Đã kết nối',
    start: 'Bắt đầu',
    startWaiting: 'Chờ cả hai điện thoại',
    roundLabel: (round: number, total: number) => `Vòng ${round} / ${total}`,
    roundOnly: (round: number) => `Vòng ${round}`,
    totalLeft: (clock: string) => `còn ${clock}`,
    points: 'điểm',
    exit: 'Về mục Luyện từ',
    closeRoom: 'Đóng phòng',
    hint: 'Giữ nút trái/phải trên điện thoại để di chuyển cần, thả ra rồi bấm GẮP.',
    roundOver: 'Chuẩn bị vòng tiếp theo…',
    correct: (player: string) => `${player} gắp đúng từ! +100`,
    wrong: (player: string) => `${player} gắp trúng từ nhiễu. −30`,
    timeout: (answer: string) => `Hết giờ! Đáp án là “${answer}”.`,
    finalTitle: 'Kết quả chung cuộc',
    winner: (player: string) => `${player} thắng!`,
    tie: 'Hai người hoà nhau!',
    again: 'Chơi lại',
    answerLabel: 'Đáp án',
    connecting: 'Đang mở phòng…',
    firebaseMissing:
      'Phòng trực tiếp cần cấu hình Firebase. Thêm các giá trị VITE_FIREBASE_* rồi build lại.',
    createFailed: 'Không mở được phòng. Kiểm tra kết nối và thử lại.',
    unreachable:
      'Điện thoại không mở được địa chỉ này. Hãy chạy game trên địa chỉ https công khai trước khi quét mã.',
    localhostHint:
      'Bạn đang chạy localhost — điện thoại không mở được liên kết này. Hãy dùng địa chỉ đã deploy.',
    noRounds: 'Không tìm thấy dữ liệu từ vựng — hãy build lại ứng dụng.',
  },

  controller: {
    player: (number: number) => `Người chơi ${number}`,
    connecting: 'Đang kết nối…',
    notFound: 'Không tìm thấy phòng. Hỏi host để lấy mã QR mới.',
    closed: 'Host đã đóng phòng.',
    lobby: 'Đã vào phòng. Chờ host bắt đầu.',
    playing: 'Căn cần gắp ngay dưới bong bóng rồi gắp!',
    ended: 'Hết ván — cảm ơn bạn đã chơi!',
    waiting: 'Đang chờ host…',
    score: 'Điểm',
    moveLeft: 'Trái',
    moveRight: 'Phải',
    grab: 'GẮP',
    hint: 'Giữ nút hai bên để di chuyển cần. Thả ra rồi bấm GẮP.',
    offline: 'Mất kết nối — đang thử lại…',
    firebaseMissing: 'Trang này không kết nối được phòng. Kiểm tra mạng.',
    winner: (player: string) => `${player} thắng`,
    tie: 'Hai người hoà nhau',
  },

  settings: {
    title: 'Cài đặt trò chơi',
    subtitle: 'Chỉnh trước khi gắp — cả ván sẽ dùng đúng những lựa chọn này.',
    roundTime: 'Thời gian tối đa mỗi vòng',
    seconds: (seconds: number) => `${seconds} giây`,
    totalTime: 'Tổng thời gian chơi',
    minutes: (minutes: number) => `${minutes} phút`,
    music: 'Nhạc nền',
    sfx: 'Hiệu ứng âm thanh',
    colors: 'Màu hai người chơi',
    reset: 'Khôi phục mặc định',
  },
};
