import { teachingAsset, type TeachingLesson } from '../../../../../services/teachingMaterials';

const BOOK = 'cambridge-guide-ielts';
const track = (file: string): string => teachingAsset(BOOK, `audio/${file}`);

const lesson: TeachingLesson = {
  id: 'cambridge-listening-u1-3',
  title: '1.3 Writing numbers',
  subtitle: 'Prices, dates and details that sound alike',
  source: 'Cambridge Guide to IELTS',
  level: 'B2',
  pages: '17',
  duration: '30 min',
  createdAt: Date.UTC(2026, 10, 30),
  builtIn: true,
  slides: [
    {
      id: 'cover',
      kicker: 'Unit 1.3 · Listening',
      title: 'Writing numbers',
      lead: 'Page 17 · Tracks 5–7 · the specific details Section 1 tests',
      blocks: [
        {
          kind: 'cards',
          items: [
            { title: 'Prices', body: '£95, $15, $55 — and the numbers near them.' },
            { title: 'Dates & times', body: '14 July, 1 August, the 29th.' },
            { title: 'Measurements', body: '3.5 metres wide, 2.5 metres high.' },
          ],
        },
        {
          kind: 'callout',
          tone: 'example',
          title: 'Today’s goal',
          body: 'Match the number to the fact in the question — not to the first number you hear.',
        },
      ],
      notes:
        'Warm-up: write 15 and 50 on the board and say one of them. Most classes hear both. That is the problem this lesson solves.',
      pageLabel: 'Page 17',
      audio: [],
    },
    {
      id: 'why',
      kicker: 'Strategy',
      title: 'Numbers are specific details',
      lead: 'Section 1 asks for exact information: a price, a date, a room number, a registration number.',
      blocks: [
        {
          kind: 'bullets',
          items: [
            'The wrong number is often in the recording too — close to the right one.',
            'The question tells you which fact you need: paid, costs, width, date.',
            'You must match the number to the fact, not just to the sound.',
          ],
        },
        {
          kind: 'callout',
          tone: 'tip',
          title: 'Wait for the whole phrase',
          body: 'Do not write the first number you hear. Listen for the words around it: last time, full price, extra, at least.',
        },
      ],
      notes:
        'Ask students to predict the kind of number before each exercise: a price (currency), a date (ordinal), a measurement (decimal). Prediction narrows what they listen for.',
      pageLabel: 'Page 17',
      audio: [],
    },
    {
      id: 'exercise-3-1',
      kicker: 'Exercise 3.1',
      title: 'Circle the number you hear',
      lead: 'Ten pairs that are easy to confuse — one is in the recording, one is the trap.',
      blocks: [
        {
          kind: 'exercise',
          instructions: 'Track 5 · listen and circle the number you hear in each pair (a–j).',
          questions: [
            { id: 'a', prompt: '1st / 3rd', answer: '3rd' },
            { id: 'b', prompt: '$10.50 / $10.15', answer: '$10.50' },
            { id: 'c', prompt: '6th / 5th', answer: '6th' },
            { id: 'd', prompt: '17 / 70', answer: '70' },
            { id: 'e', prompt: '19 / 90', answer: '19' },
            { id: 'f', prompt: '15 / 50', answer: '15' },
            { id: 'g', prompt: '52 / 62', answer: '62' },
            { id: 'h', prompt: '£110 / £810', answer: '£110' },
            { id: 'i', prompt: '31st / 33rd', answer: '31st' },
            { id: 'j', prompt: '22nd / 27th', answer: '27th' },
          ],
        },
        {
          kind: 'callout',
          tone: 'tip',
          title: 'Answer key',
          body: 'a 3rd · b $10.50 · c 6th · d 70 · e 19 · f 15 · g 62 · h £110 · i 31st · j 27th',
        },
      ],
      notes:
        'Play Track 5 once straight through, then again with pauses. Ask which pair caused the most disagreement — usually 15/50 and 31st/33rd.',
      pageLabel: 'Page 17',
      audio: [
        {
          id: 'track-5',
          label: 'Track 5 · Circle the number (0:49)',
          src: track('Cam05.mp3'),
        },
      ],
    },
    {
      id: 'practice',
      kicker: 'Exercise 3.2',
      title: 'Say them aloud',
      lead: 'You cannot hear a difference you have never produced.',
      blocks: [
        {
          kind: 'bullets',
          items: [
            '1st / 3rd — /f/ versus /θ/ at the end.',
            '15 / 50 — stress: fif-TEEN versus FIF-ty.',
            '$10.50 / $10.15 — fifty cents versus fifteen cents.',
            '£110 / £810 — one hundred and ten versus eight hundred and ten.',
            '31st / 33rd — thirty-first versus thirty-third.',
          ],
        },
        {
          kind: 'callout',
          tone: 'example',
          title: 'Pair dictation',
          body: 'Student A says one number from each pair; Student B writes it. Swap after five.',
        },
      ],
      notes:
        'Keep this slide short but do it. Two minutes of pair dictation is worth more than another listening replay.',
      pageLabel: 'Page 17',
      audio: [],
    },
    {
      id: 'exercise-3-3',
      kicker: 'Exercise 3.3',
      title: 'Complete the information',
      lead: 'Five details from five different recordings.',
      blocks: [
        {
          kind: 'exercise',
          instructions: 'Track 6 · listen and complete the information below.',
          questions: [
            {
              id: '1',
              prompt: 'How much does the woman pay for her room? £___',
              answer: '95',
              explanation:
                '“I had to pay £95.” £80 was last time and £105 is the full price.',
            },
            {
              id: '2',
              prompt: 'New students need to bring $___',
              answer: '15',
              explanation:
                '“the cost for them is $15” — $10 is the regular-student price.',
            },
            {
              id: '3',
              prompt: 'Garage width: ___ m · height: ___ m',
              answer: '3.5 · 2.5',
              explanation: '“it’s 3.5 metres across … it’s two and a half metres.”',
            },
            {
              id: '4',
              prompt: 'How much does the woman pay for the bus tickets? A $25 B $55 C $75',
              answer: 'B · $55',
              explanation:
                '“a family ticket … it’ll be $55 altogether” — $25 is a child’s fare, $45 an adult’s.',
            },
            {
              id: '5',
              prompt: 'Party date: ___',
              answer: '29th July',
              explanation:
                '“the Saturday before [1st August] … So, that’s the 29th?”',
            },
          ],
        },
        {
          kind: 'callout',
          tone: 'tip',
          title: 'Write the unit',
          body: 'If the question already prints £ or m, do not repeat it. Write only the number.',
        },
      ],
      notes:
        'Pause after each item on the first play. Students compare, then replay the track straight through. Point out the distractors as you reveal each answer.',
      pageLabel: 'Page 17',
      audio: [
        {
          id: 'track-6',
          label: 'Track 6 · Complete the information (3:36)',
          src: track('Cam06.mp3'),
        },
      ],
    },
    {
      id: 'exercise-3-4',
      kicker: 'Exercise 3.4',
      title: 'The other numbers — and why they are wrong',
      lead: 'Every distractor has a job in the conversation. Name the job and you will not fall for it.',
      blocks: [
        {
          kind: 'exercise',
          instructions:
            'Listen again and write the other numbers you hear, with the reason they are incorrect.',
          questions: [
            {
              id: '1',
              prompt: '£95 — what other prices did you hear?',
              answer: '£80 · £105',
              explanation: '£80 is what she paid last time; £105 is the full price.',
            },
            {
              id: '2',
              prompt: '$15 — and what else?',
              answer: '$10 · $5',
              explanation: 'Regular students pay $10; $5 is the extra fee for equipment.',
            },
            {
              id: '3',
              prompt: '3.5 m wide · 2.5 m high — and what else?',
              answer: '1.5 m · 1 m · 3 m',
              explanation:
                'Width of his car · space needed between cars · height he would prefer.',
            },
            {
              id: '4',
              prompt: 'B $55 — and what else?',
              answer: '$25 · $45',
              explanation: 'A child’s fare is $25; an adult’s fare is $45.',
            },
            {
              id: '5',
              prompt: '29th July — and what else?',
              answer: '14th July · 1st August',
              explanation:
                '14 July is the first available date; 1 August is the father’s birthday.',
            },
          ],
        },
        {
          kind: 'callout',
          tone: 'remember',
          title: 'Distractor patterns',
          body: 'Old price / new price · child / adult · car / garage · first available / actual date. The wrong number is always attached to a different fact.',
        },
      ],
      notes:
        'This is the most valuable slide in the unit. Do not skip it: students who can explain the distractor stop choosing it.',
      pageLabel: 'Page 17',
      audio: [
        {
          id: 'track-6b',
          label: 'Track 6 · replay for 3.4 (3:36)',
          src: track('Cam06.mp3'),
        },
      ],
    },
    {
      id: 'exercise-3-5',
      kicker: 'Exercise 3.5',
      title: 'Choose A, B or C',
      lead: 'Four short talks. The numbers carry the whole argument.',
      blocks: [
        {
          kind: 'exercise',
          instructions: 'Track 7 · listen to extracts from four different talks and choose A, B or C.',
          questions: [
            {
              id: '1',
              prompt:
                'The survey found that the majority of students drink… A water. B coffee. C tea.',
              answer: 'B · coffee',
              explanation: '“80% of our students drink coffee, only 15% drink tea.”',
            },
            {
              id: '2',
              prompt:
                'What point does the speaker make about skiing? A A small percentage of the US is suitable for skiing. B A surprisingly large number of Americans like skiing. C A relatively small proportion of Americans have tried skiing.',
              answer: 'C',
              explanation:
                '“800,000 people … just over 0.26% of the total population of 300 million … surprisingly small.”',
            },
            {
              id: '3',
              prompt:
                'The number of wild elephants in Africa is estimated to be at least… A 53,000. B 470,000. C 690,000.',
              answer: 'B · 470,000',
              explanation:
                '“Africa has between 470,000 and 690,000” — so the minimum is 470,000.',
            },
            {
              id: '4',
              prompt:
                'According to the speaker, which two can weigh the same? A the tongue of a blue whale and an elephant B an elephant and a blue whale C a bus and an elephant',
              answer: 'A',
              explanation:
                'An elephant weighs 2.5–5 tonnes; a blue whale’s tongue alone can weigh 2.7 tonnes.',
            },
          ],
        },
        {
          kind: 'callout',
          tone: 'tip',
          title: 'Read the numbers in the options first',
          body: 'Underline them before the audio starts. Then you only have to decide which number belongs to which fact.',
        },
      ],
      notes:
        'Play Track 7 once. For each item, ask which option is the distractor and which phrase rules it out.',
      pageLabel: 'Page 17',
      audio: [
        {
          id: 'track-7',
          label: 'Track 7 · Choose A, B or C (1:32)',
          src: track('Cam07.mp3'),
        },
      ],
    },
    {
      id: 'script-6',
      kicker: 'Recording script',
      title: 'Track 6 · five recordings',
      lead: 'Find the sentence that carries each answer — and the sentence that carries the trap.',
      blocks: [
        {
          kind: 'transcript',
          title: 'Track 6',
          source: 'Recording script · page 333–334',
          lines: [
            {
              heading: '1',
              speaker: 'A',
              text: 'I hope you’ve enjoyed your stay with us.',
            },
            {
              speaker: 'B',
              text: 'Yes, it was lovely, but I had to pay £95, which seems a bit expensive. Last time I stayed here, I only paid £80.',
            },
            {
              speaker: 'A',
              text: 'Yes, I’m sorry, madam. We had to increase our prices considerably this year. But that is actually a discounted price as you’re a regular guest. It would normally be £105.',
            },
            { speaker: 'B', text: 'Oh!' },
            {
              heading: '2',
              text: 'Now, on Thursday, there will be a special class, which will be given by a wonderful local artist. As this isn’t included in your fees, you will need to pay for this on the day. We’ve kept the costs low, it’s only $10 for our regular students here. If you want to bring along anyone else who hasn’t studied with us before, the cost for them is $15. We charge them an extra $5 for the use of equipment, which old students have already paid for.',
            },
            {
              heading: '3',
              speaker: 'A',
              text: 'Can you tell me how big the garage is? I just want to make sure our cars will fit.',
            },
            { speaker: 'B', text: 'Let me have a look. How big are your cars?' },
            {
              speaker: 'A',
              text: 'Mine’s about 1.5 metres wide and my wife’s is almost the same.',
            },
            {
              speaker: 'B',
              text: 'Hmm, I don’t think it’s wide enough, I’m afraid. It says here that it’s 3.5 metres across, and you need at least a metre between the cars to be able to open the doors.',
            },
            {
              speaker: 'A',
              text: 'You’re right. What about the height? Mine’s a van I use for work and I carry a lot of equipment on top.',
            },
            {
              speaker: 'B',
              text: 'Let me see. It’s two and a half metres. Would that be tall enough?',
            },
            {
              speaker: 'A',
              text: 'Oh, not for my big ladders, no. I’d like three metres at least.',
            },
            {
              heading: '4',
              speaker: 'A',
              text: 'I’m thinking of taking my children to the Gold Coast in the holidays. Can you tell me how much it would cost on the bus? I don’t want to drive all that way.',
            },
            {
              speaker: 'B',
              text: 'Right, you’d qualify for a family ticket, which is the cheapest way to do it. It’ll be $55 altogether, normally a child’s fare is $25 and an adult is $45.',
            },
            { speaker: 'A', text: 'Oh, that’s a good deal!' },
          ],
        },
      ],
      notes:
        'Track 6 continues on the next slide. Read the transcript only after the exercise — otherwise students read instead of listen.',
      pageLabel: 'Recording script · page 333',
      audio: [],
    },
    {
      id: 'script-6b',
      kicker: 'Recording script',
      title: 'Track 6 · item 5',
      lead: 'Two dates, one decision.',
      blocks: [
        {
          kind: 'transcript',
          title: 'Track 6 · continued',
          source: 'Recording script · page 334',
          lines: [
            {
              heading: '5',
              speaker: 'A',
              text: 'I’m trying to organise a party and I wondered if your hotel had a room we could use?',
            },
            {
              speaker: 'B',
              text: 'We do have several function rooms, what date did you have in mind for the party? I’ll just warn you we’re already fully booked for most of June, the first available date I have is 14 July.',
            },
            {
              speaker: 'A',
              text: 'Oh, that’s not a problem. It’s for my dad’s birthday, which isn’t until 1st August.',
            },
            { speaker: 'B', text: 'That’s a Tuesday.' },
            {
              speaker: 'A',
              text: 'Yes, so I’d like to hold it at the end of July, on the Saturday before.',
            },
            { speaker: 'B', text: 'So, that’s the 29th?' },
            { speaker: 'A', text: 'Yes, that’s right.' },
          ],
        },
        {
          kind: 'callout',
          tone: 'example',
          title: 'Track 7 · four short talks',
          body: 'The next slide holds the script for Exercise 3.5.',
        },
      ],
      notes:
        'Highlight “first available date” and “isn’t until”. Those two phrases decide between 14 July, 1 August and 29 July.',
      pageLabel: 'Recording script · page 334',
      audio: [],
    },
    {
      id: 'script-7',
      kicker: 'Recording script',
      title: 'Track 7 · four short talks',
      lead: 'Each talk is one or two sentences — the numbers do all the work.',
      blocks: [
        {
          kind: 'transcript',
          title: 'Track 7',
          source: 'Recording script · page 334',
          lines: [
            {
              heading: '1',
              text: 'We had a good response to our survey and we found that, while 80% of our students drink coffee, only 15% drink tea, with the rest preferring water.',
            },
            {
              heading: '2',
              text: 'Over 800,000 people in the US are estimated to have tried skiing. This may seem a large number but it represents just over 0.26% of the total population of 300 million. So, per capita, it is surprisingly small.',
            },
            {
              heading: '3',
              text: 'It’s estimated that India is home to between 38,000 and 53,000 wild elephants, while Africa has between 470,000 and 690,000. Exact figures are difficult to determine.',
            },
            {
              heading: '4',
              text: 'An elephant can weigh between 2.5 and 5 tonnes. This is comparable to the tongue of the blue whale, which alone can weigh 2.7 tonnes. In fact, a blue whale can weigh 15 times more than an elephant, and can grow to about 10 times the size of a standard bus.',
            },
          ],
        },
      ],
      notes:
        'For item 3, stress “at least”: 470,000 is the minimum for Africa. Students who choose 690,000 have read the top of the range, not the minimum.',
      pageLabel: 'Recording script · page 334',
      audio: [],
    },
    {
      id: 'wrap',
      kicker: 'Wrap-up',
      title: 'Numbers in three moves',
      lead: 'Predict the kind of number, wait for the whole phrase, match it to the fact.',
      blocks: [
        {
          kind: 'cards',
          items: [
            { title: 'Predict', body: 'Price? Date? Measurement? Ordinal?' },
            { title: 'Wait', body: 'The first number is often the distractor.' },
            { title: 'Match', body: 'Attach the number to the fact in the question.' },
          ],
        },
        {
          kind: 'callout',
          tone: 'remember',
          title: 'Homework',
          body: 'Write five number pairs from Exercise 3.1 and dictate them to a partner. Then preview Unit 2 — Following a conversation.',
        },
      ],
      notes:
        'Exit ticket: “Which number in Track 6 was the hardest to reject, and why?” Then close the unit.',
      pageLabel: 'Recap',
      audio: [],
    },
  ],
};

export default lesson;
