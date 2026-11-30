import { teachingAsset, type TeachingLesson } from '../../../../../services/teachingMaterials';

const BOOK = 'cambridge-guide-ielts';
const track = (file: string): string => teachingAsset(BOOK, `audio/${file}`);

const lesson: TeachingLesson = {
  id: 'cambridge-listening-u1-1',
  title: '1.1 Understanding the context',
  subtitle: 'Who is speaking, what about, and why',
  source: 'Cambridge Guide to IELTS',
  level: 'B2',
  pages: '15',
  duration: '20–25 min',
  createdAt: Date.UTC(2026, 10, 30),
  builtIn: true,
  slides: [
    {
      id: 'cover',
      kicker: 'Unit 1.1 · Listening',
      title: 'Understanding the context',
      lead: 'Page 15 · Track 2 · one recording, four test introductions',
      blocks: [
        {
          kind: 'cards',
          items: [
            { title: 'Who', body: 'Two speakers, three speakers, or one voice?' },
            { title: 'What', body: 'A conversation, a broadcast or a lecture?' },
            { title: 'Why', body: 'What is the purpose of the exchange?' },
          ],
        },
        {
          kind: 'callout',
          tone: 'goal',
          title: 'Today’s goal',
          body: 'Use the introduction — not the questions — to predict the situation before the first word.',
        },
      ],
      notes:
        'Do not hand out the questions yet. Play the first introduction only and ask: “Where are we? Who is talking?” Then reveal the task.',
      pageLabel: 'Page 15',
      audio: [],
    },
    {
      id: 'what',
      kicker: 'Strategy',
      title: 'The introduction is free information',
      lead: 'Every section starts by telling you who is speaking, what they are talking about and why.',
      blocks: [
        {
          kind: 'bullets',
          items: [
            'The introduction tells you the context: the people, the topic and the purpose.',
            'That information is not written on the question paper — you only hear it.',
            'It also tells you what kind of English to expect: a conversation or a monologue, everyday or academic.',
          ],
        },
        {
          kind: 'callout',
          tone: 'tip',
          title: 'Test Tip · 30–45 seconds',
          body: 'Before each section you get 30–45 seconds to look at the questions. Use it to predict what you might hear.',
        },
      ],
      notes:
        'Ask students to name the four IELTS Listening sections and their formats. The context task depends on knowing that Sections 1 and 3 are conversations and 2 and 4 are monologues.',
      pageLabel: 'Page 15',
      audio: [],
    },
    {
      id: 'exercise-1-1',
      kicker: 'Exercise 1.1',
      title: 'Choose the context for each section',
      lead: 'Listen to the introductions to four sections and write the correct letter, A–F.',
      blocks: [
        {
          kind: 'exercise',
          instructions:
            'Track 2 · listen once. Choose FOUR answers from the box A–F. Section 1 is given as the example.',
          note: 'Contexts: A shopping for food · B discussing an assignment · C organising a party · D describing a research project · E buying presents · F explaining how something works',
          questions: [
            {
              id: '1',
              prompt: 'Section 1 · Total number of guests; Susie will organise invitations and ___',
              answer: 'C · organising a party',
              explanation:
                'Example: “a telephone conversation between a man and his daughter Susie about a birthday party they need to organise.”',
            },
            {
              id: '2',
              prompt: 'Section 2 · What type of gift does the speaker recommend for a child’s birthday?',
              answer: 'E · buying presents',
              explanation:
                '“a woman speaking on the radio about buying presents for people of different ages.”',
            },
            {
              id: '3',
              prompt:
                'Section 3 · The students chose this topic because… (A they have a lot of information about it / B they would like to learn more about it / C they think they will get a higher mark)',
              answer: 'B · discussing an assignment',
              explanation:
                '“two biology students explaining their research ideas to their university lecturer” — an academic discussion.',
            },
            {
              id: '4',
              prompt:
                'Section 4 · Aim: to assess the impact of loss of habitat on native animals. Methods: calculate numbers of native species; study their movements by attaching…',
              answer: 'D · describing a research project',
              explanation:
                '“an ecology student giving a presentation about a recent field trip to Canada.”',
            },
          ],
        },
        {
          kind: 'audio',
          trackIds: ['track-2'],
        },
        {
          kind: 'transcript',
          title: 'Track 2 · full script',
          source: 'Recording script · page 333',
          lines: [
            {
              heading: '1',
              text: 'You will hear a telephone conversation between a man and his daughter Susie about a birthday party they need to organise.',
            },
            {
              heading: '2',
              text: 'You will hear a woman speaking on the radio about buying presents for people of different ages.',
            },
            {
              heading: '3',
              text: 'You will hear two biology students explaining their research ideas to their university lecturer.',
            },
            {
              heading: '4',
              text: 'You will hear an ecology student giving a presentation about a recent field trip to Canada.',
            },
          ],
        },
        {
          kind: 'callout',
          tone: 'tip',
          title: 'Listen for the nouns',
          body: 'The context is usually named in one phrase: “birthday party”, “buying presents”, “research ideas”, “field trip”.',
        },
      ],
      notes:
        'Play Track 2 once without pausing. Students compare answers in pairs before you press A. Ask them to quote the phrase that decided each answer.',
      pageLabel: 'Page 15',
      audio: [
        {
          id: 'track-2',
          label: 'Track 2 · Four test introductions (0:45)',
          src: track('Cam02.mp3'),
        },
      ],
    },
    {
      id: 'contexts',
      kicker: 'Reference',
      title: 'The six contexts',
      lead: 'The box always has more options than answers — two of these are never used.',
      blocks: [
        {
          kind: 'cards',
          items: [
            { title: 'A', body: 'Shopping for food' },
            { title: 'B', body: 'Discussing an assignment' },
            { title: 'C', body: 'Organising a party' },
            { title: 'D', body: 'Describing a research project' },
            { title: 'E', body: 'Buying presents' },
            { title: 'F', body: 'Explaining how something works' },
          ],
        },
        {
          kind: 'callout',
          tone: 'remember',
          title: 'Two distractors',
          body: 'A and F are not used in Exercise 1.1. In IELTS matching tasks, expect options that fit the topic but not the recording.',
        },
      ],
      notes:
        'Ask why a distractor is tempting: “shopping for food” and “buying presents” share the shopping frame, but only one matches what the speaker actually does.',
      pageLabel: 'Page 15',
      audio: [],
    },
    {
      id: 'check',
      kicker: 'Check & explain',
      title: 'Which phrase gave it away?',
      lead: 'The answer key with the line of the introduction that proves it.',
      blocks: [
        {
          kind: 'table',
          headers: ['Section', 'Context', 'The clue you heard'],
          rows: [
            [
              '1',
              'C · organising a party',
              '“a birthday party they need to organise”',
            ],
            ['2', 'E · buying presents', '“buying presents for people of different ages”'],
            [
              '3',
              'B · discussing an assignment',
              '“two biology students explaining their research ideas to their university lecturer”',
            ],
            [
              '4',
              'D · describing a research project',
              '“an ecology student giving a presentation about a recent field trip to Canada”',
            ],
          ],
          caption: 'Answer key: 1 C · 2 E · 3 B · 4 D',
        },
        {
          kind: 'callout',
          tone: 'example',
          title: 'Exam habit',
          body: 'Write the context in the margin before you answer the questions. It keeps you oriented when the topic shifts.',
        },
      ],
      notes:
        'This is the reveal slide. Keep the exercise slide on screen while students answer; navigate here only after they have committed to an answer.',
      pageLabel: 'Answer key · page 366',
      audio: [],
    },
    {
      id: 'speakers',
      kicker: 'Exercise 1.2',
      title: 'How many speakers — and who?',
      lead: 'Listen to Track 2 again and decide how many voices you will hear in each section.',
      blocks: [
        {
          kind: 'exercise',
          instructions: 'Track 2 · listen again. Write the number of speakers and who they are.',
          questions: [
            {
              id: '1',
              prompt: 'Section 1',
              answer: 'Two — a man and his daughter (Susie)',
              explanation:
                '“a telephone conversation between a man and his daughter Susie.”',
            },
            {
              id: '2',
              prompt: 'Section 2',
              answer: 'One — a woman speaking on the radio',
              explanation:
                'A monologue: “a woman speaking on the radio about buying presents.”',
            },
            {
              id: '3',
              prompt: 'Section 3',
              answer: 'Three — two biology students and their lecturer',
              explanation:
                '“two biology students explaining their research ideas to their university lecturer.”',
            },
            {
              id: '4',
              prompt: 'Section 4',
              answer: 'One — an ecology student',
              explanation:
                'A presentation: “an ecology student giving a presentation about a recent field trip.”',
            },
          ],
        },
        {
          kind: 'audio',
          trackIds: ['track-2b'],
        },
        {
          kind: 'transcript',
          title: 'Track 2 · full script',
          source: 'Recording script · page 333',
          lines: [
            {
              heading: '1',
              text: 'You will hear a telephone conversation between a man and his daughter Susie about a birthday party they need to organise.',
            },
            {
              heading: '2',
              text: 'You will hear a woman speaking on the radio about buying presents for people of different ages.',
            },
            {
              heading: '3',
              text: 'You will hear two biology students explaining their research ideas to their university lecturer.',
            },
            {
              heading: '4',
              text: 'You will hear an ecology student giving a presentation about a recent field trip to Canada.',
            },
          ],
        },
        {
          kind: 'callout',
          tone: 'example',
          title: 'Pattern',
          body: 'Sections 1 and 3 are conversations; Sections 2 and 4 are monologues. The section number alone gives you the speaker count.',
        },
      ],
      notes:
        'Play Track 2 a second time. Students often miss the lecturer because the students speak first — point out that a third voice arrives mid-section.',
      pageLabel: 'Page 15',
      audio: [
        {
          id: 'track-2b',
          label: 'Track 2 · replay for 1.2 (0:45)',
          src: track('Cam02.mp3'),
        },
      ],
    },
    {
      id: 'wrap',
      kicker: 'Wrap-up',
      title: 'Context in one habit',
      lead: 'Before the first word, name the situation.',
      blocks: [
        {
          kind: 'cards',
          items: [
            { title: 'Who', body: 'Count the voices you expect.' },
            { title: 'What', body: 'Name the topic in one phrase.' },
            { title: 'Why', body: 'Decide the purpose: inform, persuade, explain.' },
          ],
        },
        {
          kind: 'callout',
          tone: 'remember',
          title: 'Homework',
          body: 'Take any IELTS Listening Section 1. Read the questions for 30 seconds and write the predicted context before you play the audio.',
        },
      ],
      notes:
        'Exit ticket: “Say the context of Section 2 in three words.” Then move to Lesson 1.2 — spelling.',
      pageLabel: 'Recap',
      audio: [],
    },
  ],
};

export default lesson;
