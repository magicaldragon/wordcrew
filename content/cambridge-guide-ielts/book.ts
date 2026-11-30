import type { TeachingBook } from '../../services/teachingMaterials';

/**
 * Table of contents for the Cambridge Guide to IELTS.
 *
 * Only lessons that have been digitised are listed as `ready`; the rest of the
 * book stays visible as a roadmap so the next unit can be added in one place.
 * Add a lesson by dropping a deck in `lessons/<skill>/<unit>/` and listing it here.
 */
export const CAMBRIDGE_BOOK: TeachingBook = {
  id: 'cambridge-guide-ielts',
  slug: 'cambridge-guide-ielts',
  title: 'Cambridge Guide to IELTS',
  subtitle: 'Digitised unit by unit — teach, practise, check answers in place.',
  level: 'B2',
  skills: [
    {
      id: 'listening',
      title: 'Listening',
      pages: '13–41',
      units: [
        {
          id: 'listening-1',
          title: 'Unit 1 · Getting ready to listen',
          pages: '15–17',
          lessons: [
            {
              id: 'cambridge-listening-u1-overview',
              file: 'listening/unit-1/01-unit-overview',
              title: 'Unit 1 · Getting ready to listen',
              subtitle: 'Unit overview & exam strategy',
              pages: '15–17',
              status: 'ready',
            },
            {
              id: 'cambridge-listening-u1-1',
              file: 'listening/unit-1/11-understanding-the-context',
              title: '1.1 Understanding the context',
              subtitle: 'Who is speaking, what about, and why',
              pages: '15',
              status: 'ready',
            },
            {
              id: 'cambridge-listening-u1-2',
              file: 'listening/unit-1/12-using-the-correct-spelling',
              title: '1.2 Using the correct spelling',
              subtitle: 'Names and places you hear only once',
              pages: '16',
              status: 'ready',
            },
            {
              id: 'cambridge-listening-u1-3',
              file: 'listening/unit-1/13-writing-numbers',
              title: '1.3 Writing numbers',
              subtitle: 'Prices, dates and details that sound alike',
              pages: '17',
              status: 'ready',
            },
          ],
        },
        {
          id: 'listening-2',
          title: 'Unit 2 · Following a conversation',
          lessons: [
            {
              id: 'cambridge-listening-u2',
              file: '',
              title: 'Unit 2 · Following a conversation',
              subtitle: 'Next in the queue',
              pages: '18',
              status: 'planned',
            },
          ],
        },
      ],
    },
    { id: 'reading', title: 'Reading', pages: '42–90', units: [] },
    { id: 'writing', title: 'Writing', pages: '91–133', units: [] },
    { id: 'speaking', title: 'Speaking', pages: '134–153', units: [] },
  ],
};
