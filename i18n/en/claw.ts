/**
 * Copy for the dual-player Claw Words game: the projector host, the phone controllers,
 * and the card that opens a room from the Word practice shelf.
 */
export const claw = {
  card: {
    badge: '2 players · live',
    title: 'Claw Words',
    body: 'Two phones join by QR code and steer a claw each — one from the top rail, one from the bottom — to grab the English word that matches the Vietnamese meaning.',
    meta: ['QR join · Android + iOS', 'Top and bottom claws', 'Vietnamese meanings'],
    play: 'Open a room',
  },

  host: {
    title: 'Claw Words',
    subtitle: 'Two phones, one screen. Scan, aim and grab the right word.',
    liveBadge: '2 players · live',
    lobbyTitle: 'Scan to grab',
    lobbyBody:
      'Player 1 scans the blue code, Player 2 the orange code. Keep this screen on the projector.',
    scanHint: 'Use the phone camera — no app needed.',
    roomCode: 'Room code',
    meaningLabel: 'Vietnamese meaning',
    player1: 'Player 1',
    player2: 'Player 2',
    waiting: 'Waiting for the phone…',
    joined: 'Connected',
    start: 'Start game',
    startWaiting: 'Waiting for both phones',
    roundLabel: (round: number, total: number) => `Round ${round} / ${total}`,
    points: 'pts',
    exit: 'Back to practice',
    closeRoom: 'Close room',
    hint: 'Hold a side button on the phone to slide the claw, release, then tap GRAB.',
    roundOver: 'Next round…',
    correct: (player: string) => `${player} grabbed the right word! +100`,
    wrong: (player: string) => `${player} grabbed a decoy. −30`,
    timeout: (answer: string) => `Time’s up! The answer is “${answer}”.`,
    finalTitle: 'Final score',
    winner: (player: string) => `${player} wins!`,
    tie: 'It’s a tie!',
    again: 'Play again',
    answerLabel: 'Answer',
    connecting: 'Opening a room…',
    firebaseMissing:
      'Live rooms need the Firebase configuration. Add the VITE_FIREBASE_* values and rebuild.',
    createFailed: 'Could not open a room. Check the connection and try again.',
    unreachable:
      'Phones cannot reach this address. Open the game on its public https address before scanning.',
    localhostHint:
      'You are on localhost — phones cannot open this link. Use the deployed address instead.',
    noRounds: 'No word data was found — rebuild the app.',
  },

  controller: {
    player: (number: number) => `Player ${number}`,
    connecting: 'Connecting…',
    notFound: 'Room not found. Ask the host for a fresh QR code.',
    closed: 'The host closed the room.',
    lobby: 'You are in. Wait for the host to start.',
    playing: 'Line the claw up under a bubble and grab!',
    ended: 'Game over — thanks for playing!',
    waiting: 'Waiting for the host…',
    score: 'Score',
    moveLeft: 'Left',
    moveRight: 'Right',
    grab: 'GRAB',
    hint: 'Hold a side button to slide the claw. Release, then tap GRAB.',
    offline: 'Connection lost — retrying…',
    firebaseMissing: 'This page cannot reach the live room. Check the connection.',
    winner: (player: string) => `${player} wins`,
    tie: 'It’s a tie',
  },
};
