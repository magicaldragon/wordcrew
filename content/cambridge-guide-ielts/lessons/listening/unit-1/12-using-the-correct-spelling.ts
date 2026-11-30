import { teachingAsset, type TeachingLesson } from '../../../../../services/teachingMaterials';

const BOOK = 'cambridge-guide-ielts';
const track = (file: string): string => teachingAsset(BOOK, `audio/${file}`);

const lesson: TeachingLesson = {
  id: 'cambridge-listening-u1-2',
  title: '1.2 Using the correct spelling',
  subtitle: 'Names and places you hear only once',
  source: 'Cambridge Guide to IELTS',
  level: 'B2',
  pages: '16',
  duration: '25–30 min',
  createdAt: Date.UTC(2026, 10, 30),
  builtIn: true,
  slides: [
    {
      id: 'cover',
      kicker: 'Unit 1.2 · Listening',
      title: 'Using the correct spelling',
      lead: 'Page 16 · Tracks 3–4 · names spelled inside a conversation',
      blocks: [
        {
          kind: 'cards',
          items: [
            { title: 'One chance', body: 'The spelling is never repeated.' },
            { title: 'Spelling counts', body: 'A misspelt answer is marked wrong.' },
            { title: 'Disguised letters', body: '“Double E”, “lower case”, “like the flower”.' },
          ],
        },
        {
          kind: 'callout',
          tone: 'example',
          title: 'Today’s goal',
          body: 'Write the first letter immediately, then complete the word from the conversation around it.',
        },
      ],
      notes:
        'Quick alphabet drill before the deck: say B/V, M/N, G/J and let students write the letter they hear. This is the skill the whole lesson depends on.',
      pageLabel: 'Page 16',
      audio: [],
    },
    {
      id: 'why',
      kicker: 'Strategy',
      title: 'Spelling you hear only once',
      lead: 'In Section 1 you often have to write the name of a person or a place.',
      blocks: [
        {
          kind: 'bullets',
          items: [
            'The name is usually spelled out — but you hear the spelling only once.',
            'Spellings arrive inside a normal conversation, mixed with ordinary words and numbers.',
            'You must know the letter names well enough to write them at speaking speed.',
          ],
        },
        {
          kind: 'callout',
          tone: 'tip',
          title: 'Test Tip',
          body: 'Always check your spelling. If you make a spelling mistake, your answer will be marked wrong.',
        },
        {
          kind: 'callout',
          tone: 'remember',
          title: 'The three confusions',
          body: 'B/V, M/N and G/J sound alike in fast speech. Drill these before the exercise, not after.',
        },
      ],
      notes:
        'Write B/V, M/N and G/J on the board. Say one letter from each pair in random order and have students hold up the letter they heard.',
      pageLabel: 'Page 16',
      audio: [],
    },
    {
      id: 'exercise-2-1',
      kicker: 'Exercise 2.1',
      title: 'Write the letters you hear',
      lead: 'Five short lines, one letter or letter pair each.',
      blocks: [
        {
          kind: 'exercise',
          instructions: 'Track 3 · listen and write the letters you hear.',
          questions: [
            { id: '1', prompt: '1', answer: 'F', explanation: '“I think it starts with an F.”' },
            { id: '2', prompt: '2', answer: 'LL', explanation: '“I’m pretty sure it’s double L.”' },
            { id: '3', prompt: '3', answer: 'M', explanation: '“Is that M for Mary?”' },
            { id: '4', prompt: '4', answer: 'T', explanation: '“Was that last letter a T or a C?”' },
            {
              id: '5',
              prompt: '5',
              answer: 'CH, SH',
              explanation: '“Do you know if it’s spelt with a C-H or S-H?”',
            },
          ],
        },
        {
          kind: 'callout',
          tone: 'tip',
          title: 'Write, do not wait',
          body: 'Put the first letter on the page as soon as you hear it. You can finish the word from the sentence.',
        },
      ],
      notes:
        'Play Track 3 once. Students compare in pairs, then you replay. The point is speed, not accuracy on the first attempt.',
      pageLabel: 'Page 16',
      audio: [
        { id: 'track-3', label: 'Track 3 · Letters you hear (0:39)', src: track('Cam03.mp3') },
      ],
    },
    {
      id: 'exercise-2-2',
      kicker: 'Exercise 2.2',
      title: 'Complete the notes',
      lead: 'Five short conversations, five pieces of information.',
      blocks: [
        {
          kind: 'exercise',
          instructions:
            'Track 4 · complete notes 1–5 with NO MORE THAN ONE WORD AND/OR A NUMBER.',
          questions: [
            {
              id: '1',
              prompt: 'Name: Mr Andrew ___',
              answer: 'Browne',
              explanation:
                '“Andrew Browne … spelt the same as the colour … with an E at the end.”',
            },
            {
              id: '2',
              prompt: 'Address: 63 ___ Road, Birmingham',
              answer: 'Beeton',
              explanation: '“B-double E-T-O-N … N for November.”',
            },
            {
              id: '3',
              prompt: 'Website address: www.___.com',
              answer: 'kickers',
              explanation: '“K-I-C-K-E-R-S … all one word and all lower case.”',
            },
            {
              id: '4',
              prompt: 'Meet at the ___ Hotel',
              answer: 'Rose',
              explanation: '“the Rose Hotel, like the flower.”',
            },
            {
              id: '5',
              prompt: 'Registration number: ___',
              answer: 'HLP 528',
              explanation: '“three letters and three numbers. It’s H-L-P 528.”',
            },
          ],
        },
        {
          kind: 'callout',
          tone: 'example',
          title: 'Watch the word limit',
          body: '“NO MORE THAN ONE WORD AND/OR A NUMBER” means “HLP 528” is acceptable — three letters and three numbers count as one number plate.',
        },
      ],
      notes:
        'Pause after each conversation on the first play; play the whole track again for fluency. Ask which item was hardest and why.',
      pageLabel: 'Page 16',
      audio: [
        {
          id: 'track-4',
          label: 'Track 4 · Five short conversations (1:55)',
          src: track('Cam04.mp3'),
        },
      ],
    },
    {
      id: 'exercise-2-3',
      kicker: 'Exercise 2.3',
      title: 'The lines that give the spelling',
      lead: 'Listen again and complete the extracts a–f.',
      blocks: [
        {
          kind: 'exercise',
          instructions: 'Track 4 · listen again and complete the extracts from the conversations.',
          questions: [
            {
              id: 'a',
              prompt: 'a · Is that ___ colour?',
              answer: 'spelt the same as the',
              explanation: 'Conversation 1 — checking the spelling of “Browne”.',
            },
            {
              id: 'b',
              prompt: 'b · Yes, but ___.',
              answer: 'with an E at the end',
              explanation: 'The speaker turns “Brown” into “Browne”.',
            },
            {
              id: 'c',
              prompt: 'c · Sorry, ___ N or M?',
              answer: 'was that last letter',
              explanation: 'Conversation 2 — the two letters that sound alike.',
            },
            {
              id: 'd',
              prompt: 'd · That’s right, ___ lower case.',
              answer: 'all one word and all',
              explanation: 'Conversation 3 — a website address, all lower case.',
            },
            {
              id: 'e',
              prompt: 'e · Oh, it’s the Rose Hotel, ___.',
              answer: 'like the flower',
              explanation: 'Conversation 4 — the speaker fixes the spelling with a comparison.',
            },
            {
              id: 'f',
              prompt: 'f · It’s just ___. It’s HLP 528.',
              answer: 'three letters and three numbers',
              explanation: 'Conversation 5 — a registration number.',
            },
          ],
        },
      ],
      notes:
        'This exercise teaches the language of spelling, not just the answers. Highlight “double E”, “all one word”, “lower case” and “like the flower” on the board.',
      pageLabel: 'Page 16',
      audio: [
        {
          id: 'track-4b',
          label: 'Track 4 · replay for 2.3 (1:55)',
          src: track('Cam04.mp3'),
        },
      ],
    },
    {
      id: 'script-3',
      kicker: 'Recording script',
      title: 'Track 3 · five short lines',
      lead: 'Notice how little context each line gives — the letters are the answer.',
      blocks: [
        {
          kind: 'transcript',
          title: 'Track 3',
          source: 'Recording script · page 333',
          lines: [
            { heading: '1', text: 'I’m not sure, but I think it starts with an F.' },
            { heading: '2', text: 'No, I’m pretty sure it’s double L.' },
            { heading: '3', text: 'Is that M for Mary?' },
            { heading: '4', text: 'Sorry, was that last letter a T or a C?' },
            { heading: '5', text: 'Do you know if it’s spelt with a C-H or S-H?' },
          ],
        },
      ],
      notes:
        'Read the lines aloud and ask students to write the letters as they listen — without looking at the answers.',
      pageLabel: 'Recording script · page 333',
      audio: [],
    },
    {
      id: 'script-4a',
      kicker: 'Recording script',
      title: 'Track 4 · conversations 1–3',
      lead: 'Every spelling is hidden inside an ordinary exchange.',
      blocks: [
        {
          kind: 'transcript',
          title: 'Track 4 · part 1',
          source: 'Recording script · page 333',
          lines: [
            {
              heading: 'Conversation 1',
              speaker: 'A',
              text: 'And can I have your name, please?',
            },
            { speaker: 'B', text: 'Yes, it’s Andrew Browne.' },
            { speaker: 'A', text: 'Is that spelt the same as the colour?' },
            { speaker: 'B', text: 'Yes, but with an E at the end.' },
            {
              heading: 'Conversation 2',
              speaker: 'A',
              text: 'And what’s your address, in case we need to post any information out to you?',
            },
            {
              speaker: 'B',
              text: 'Oh, OK, I live at 63, Beeton Road. That’s B-double E-T-O-N.',
            },
            { speaker: 'A', text: 'Sorry, was that last letter N or M?' },
            { speaker: 'B', text: 'N for November.' },
            {
              heading: 'Conversation 3',
              speaker: 'A',
              text: 'Do you have a website I can go to?',
            },
            { speaker: 'B', text: 'Yes, just go to www.kickers.com.' },
            { speaker: 'A', text: 'Is that K-I-C-K-E-R-S?' },
            { speaker: 'B', text: 'That’s right, all one word and all lower case.' },
          ],
        },
      ],
      notes:
        'Pause on “B-double E-T-O-N” and ask what “double E” means. Then ask why the speaker says “N for November”.',
      pageLabel: 'Recording script · page 333',
      audio: [],
    },
    {
      id: 'script-4b',
      kicker: 'Recording script',
      title: 'Track 4 · conversations 4–5',
      lead: 'The spelling is rarely the only thing happening in the line.',
      blocks: [
        {
          kind: 'transcript',
          title: 'Track 4 · part 2',
          source: 'Recording script · page 333',
          lines: [
            {
              heading: 'Conversation 4',
              speaker: 'A',
              text: 'Where shall we meet then? Somewhere in the city?',
            },
            {
              speaker: 'B',
              text: 'That’s a good idea. What about at that hotel on the corner of Queen Street and Mary Street? What’s it called?',
            },
            { speaker: 'A', text: 'Oh, it’s the Rose Hotel, like the flower.' },
            { speaker: 'B', text: 'Yes, that’s the one, I’ll see you there at seven.' },
            { speaker: 'A', text: 'Uhuh.' },
            {
              heading: 'Conversation 5',
              speaker: 'A',
              text: 'Right, and can I get your car registration number? Have you got a normal one or is it one of those specially made ones that’s a word or a name?',
            },
            {
              speaker: 'B',
              text: 'No, I haven’t got the money for a personalised plate. It’s just three letters and three numbers. It’s H-L-P 528.',
            },
          ],
        },
        {
          kind: 'callout',
          tone: 'tip',
          title: 'Spelling in disguise',
          body: '“Double E”, “all one word”, “lower case”, “like the flower” — each phrase is a spelling instruction without a single letter name.',
        },
      ],
      notes:
        'Ask students to underline every phrase in the script that tells you how to write the word. That list becomes their checklist for Section 1.',
      pageLabel: 'Recording script · page 334',
      audio: [],
    },
    {
      id: 'wrap',
      kicker: 'Wrap-up',
      title: 'The spelling checklist',
      lead: 'Four moves that take ten seconds and save the mark.',
      blocks: [
        {
          kind: 'bullets',
          items: [
            'Write the first letter immediately.',
            'Repeat the spelling silently while the conversation continues.',
            'Check the word looks like a real name or place.',
            'Never leave a spelling blank — a guess can still be right.',
          ],
        },
        {
          kind: 'callout',
          tone: 'remember',
          title: 'Study Tip',
          body: 'Practise saying the letters of the English alphabet. Spell words out for a friend to write down.',
        },
      ],
      notes:
        'Exit ticket: spell your surname aloud while a partner writes it. Compare. Then move to Lesson 1.3 — numbers.',
      pageLabel: 'Page 16',
      audio: [],
    },
  ],
};

export default lesson;
