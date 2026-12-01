import type { TeachingBook, TeachingLesson } from '../services/teachingMaterials';
import { CAMBRIDGE_BOOK } from './cambridge-guide-ielts/book';
import { GRAMMAR_BOOK } from './grammar-grade-9/book';
import { HSG_BOOK } from './hsg-grade-9/book';

type LessonModule = { default: TeachingLesson };

/** Every coursebook shown in the teaching-materials library, in shelf order. */
export const TEACHING_BOOKS: TeachingBook[] = [CAMBRIDGE_BOOK, GRAMMAR_BOOK, HSG_BOOK];

/**
 * Decks are code-split per file: the library only loads the lesson the teacher
 * opens, which keeps the panel light as more courses are added.
 */
const lessonModules = import.meta.glob<LessonModule>([
  './cambridge-guide-ielts/lessons/**/*.ts',
  './grammar-grade-9/lessons/**/*.ts',
  './hsg-grade-9/lessons/**/*.ts',
]);

export const loadBookLesson = async (
  bookSlug: string,
  file: string,
): Promise<TeachingLesson | null> => {
  if (!file) return null;
  const loader = lessonModules[`./${bookSlug}/lessons/${file}.ts`];
  if (!loader) return null;
  const module = await loader();
  return module.default;
};
