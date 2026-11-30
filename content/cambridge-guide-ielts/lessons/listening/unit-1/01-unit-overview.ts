import type { TeachingLesson } from '../../../../../services/teachingMaterials';

const lesson: TeachingLesson = {
  id: 'cambridge-listening-u1-overview',
  title: 'Unit 1 · Getting ready to listen',
  subtitle: 'Unit overview & exam strategy',
  source: 'Cambridge Guide to IELTS',
  level: 'B2',
  pages: '15–17',
  duration: '20 min',
  createdAt: Date.UTC(2026, 10, 30),
  builtIn: true,
  slides: [
    {
      id: 'cover',
      kicker: 'Cambridge Guide to IELTS · Listening',
      title: 'Getting ready to listen',
      lead: 'Unit 1 · Pages 15–17 · three lesson decks, seven recordings',
      blocks: [
        {
          kind: 'cards',
          items: [
            { title: 'Context', body: 'Predict who is speaking, what about, and why.' },
            { title: 'Spelling', body: 'Write a name or place you hear only once.' },
            { title: 'Specific details', body: 'Catch the exact fact the question asks for.' },
            { title: 'Numbers', body: 'Hear the difference between 15 and 50.' },
          ],
        },
        {
          kind: 'callout',
          tone: 'remember',
          title: 'In this unit you will practise',
          body: 'Understanding the context, using correct spelling, listening for specific details and understanding numbers.',
        },
      ],
      notes:
        'Two-minute warm-up: “What happens in the IELTS Listening paper, and how many times do you hear each recording?” Keep the answers on the board — the unit comes back to them.',
      pageLabel: 'Page 15',
      audio: [],
    },
    {
      id: 'paper',
      kicker: 'IELTS Listening · Overview',
      title: 'The paper at a glance',
      lead: 'About 30 minutes of listening, then 10 minutes to transfer your answers.',
      blocks: [
        {
          kind: 'cards',
          items: [
            { title: '4 sections', body: '10 questions in each one.' },
            { title: '40 questions', body: 'One mark per correct answer.' },
            { title: 'Heard once', body: 'The recording is never repeated.' },
            { title: '30 + 10 min', body: 'Listen, then transfer to the answer sheet.' },
          ],
        },
        {
          kind: 'table',
          headers: ['Section', 'Format', 'What you hear'],
          rows: [
            ['1', 'Conversation', 'Everyday context — two speakers'],
            ['2', 'Monologue', 'General topic — e.g. a radio broadcast'],
            ['3', 'Conversation', 'Academic context — two or three speakers'],
            ['4', 'Monologue', 'Academic lecture'],
          ],
        },
        {
          kind: 'callout',
          tone: 'tip',
          title: 'Read ahead',
          body: 'Every section opens with an introduction and a short pause. That is your planning time — not a rest.',
        },
      ],
      notes:
        'Check understanding: “How many times will you hear the recording?” (Once.) “How long is the transfer time?” (10 minutes.) Sections get progressively harder and use a range of English-speaking accents.',
      pageLabel: 'Listening paper · introduction',
      audio: [],
    },
    {
      id: 'map',
      kicker: 'Unit map',
      title: 'Three lessons, seven recordings',
      lead: 'Each deck takes one skill, then checks it against the answer key and the recording script.',
      blocks: [
        {
          kind: 'table',
          headers: ['Lesson', 'Focus', 'Tracks', 'Page'],
          rows: [
            ['1.1 Understanding the context', 'Who is speaking and why', '2', '15'],
            ['1.2 Using the correct spelling', 'Letters heard only once', '3, 4', '16'],
            ['1.3 Writing numbers', 'Details that sound alike', '5, 6, 7', '17'],
          ],
          caption: 'Each deck is 20–30 minutes and ends with a check-and-explain slide.',
        },
        {
          kind: 'callout',
          tone: 'example',
          title: 'How the decks are built',
          body: 'Every exercise keeps its answer, its explanation and the matching line of the recording script on the same slide.',
        },
      ],
      notes:
        'Show the map before starting. Point out that in the app the answers stay hidden until you reveal them, so the same deck works for teaching and for self-study.',
      pageLabel: 'Unit 1 · Pages 15–17',
      audio: [],
    },
    {
      id: 'test-tips',
      kicker: 'Test Tips',
      title: 'What the book tells you to do',
      lead: 'Three habits that apply to every section of the paper.',
      blocks: [
        {
          kind: 'steps',
          items: [
            {
              title: 'Predict before you listen',
              body: 'Use the 30–45 seconds before a section to predict the topic, the speakers and the words you might hear.',
            },
            {
              title: 'Check your spelling',
              body: 'A misspelt name or place is marked wrong, even if you heard it correctly.',
            },
            {
              title: 'Listen for specific details',
              body: 'Section 1 tests prices, dates, times and numbers — details, not the general idea.',
            },
          ],
        },
        {
          kind: 'callout',
          tone: 'tip',
          title: 'One habit per exercise',
          body: 'Do not learn the tips as a list. Apply one of them in the next exercise, then review what happened.',
        },
      ],
      notes:
        'Ask which habit students already use and which one they will start this week. Write the two answers on the board and revisit them at the end of the unit.',
      pageLabel: 'Pages 15–17',
      audio: [],
    },
    {
      id: 'study-tips',
      kicker: 'Study Tips',
      title: 'Practice outside the test',
      lead: 'Listening improves between lessons, not during them.',
      blocks: [
        {
          kind: 'bullets',
          items: [
            'Practise the alphabet: spell your name and address aloud until the letter names are automatic.',
            'Listen to national radio stations from English-speaking countries — talk and current-affairs programmes match the test.',
            'Review every mistake: replay the track, find the line that cued the answer, and say why you missed it.',
          ],
        },
        {
          kind: 'callout',
          tone: 'remember',
          title: 'Little and often',
          body: 'Ten minutes a day beats one long session before the test.',
        },
      ],
      notes:
        'Students often only practise test questions. Point out that the book’s Study Tips are about accent exposure — British, American, Canadian, Australian and New Zealand voices.',
      pageLabel: 'Pages 15–16',
      audio: [],
    },
    {
      id: 'wrap',
      kicker: 'Wrap-up',
      title: 'Ready for Lesson 1.1',
      lead: 'Context comes first: the introduction tells you who is speaking and why.',
      blocks: [
        {
          kind: 'cards',
          items: [
            { title: 'Context', body: 'Predict the situation from the introduction.' },
            { title: 'Spelling', body: 'Write the letters as you hear them.' },
            { title: 'Numbers', body: 'Wait for the whole phrase before you write.' },
          ],
        },
        {
          kind: 'callout',
          tone: 'remember',
          title: 'Homework',
          body: 'Spell your full name and address aloud. Practise ten number pairs. Then open Lesson 1.1 — Understanding the context.',
        },
        {
          kind: 'callout',
          tone: 'example',
          title: 'Exit ticket',
          body: 'What will you do in the 30–45 seconds before a section starts?',
        },
      ],
      notes:
        'Close the loop with the warm-up question. Two or three students answer the exit ticket before the class leaves.',
      pageLabel: 'Recap',
      audio: [],
    },
  ],
};

export default lesson;
