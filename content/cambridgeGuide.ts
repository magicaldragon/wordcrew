import type { TeachingLesson } from '../services/teachingMaterials';

export { CAMBRIDGE_BOOK } from './cambridge-guide-ielts/book';

type LessonModule = { default: TeachingLesson };

/**
 * Decks are code-split per file: the library only loads the deck the teacher
 * opens, which keeps the panel light as the rest of the book is digitised.
 */
const lessonModules = import.meta.glob<LessonModule>('./cambridge-guide-ielts/lessons/**/*.ts');

export const loadBookLesson = async (file: string): Promise<TeachingLesson | null> => {
  if (!file) return null;
  const loader = lessonModules[`./cambridge-guide-ielts/lessons/${file}.ts`];
  if (!loader) return null;
  const module = await loader();
  return module.default;
};
