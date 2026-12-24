/**
 * The synthetic question set: Chinese (about 250), the complex Chinese
 * questions over full-length policies (about 100), and the English sample.
 */
import { CORPUS_VERSION } from '../corpus/index.js';
import { QuestionSet } from '../schema.js';
import { EN_QUESTIONS } from './en.js';
import { ZH_COMPLEX_QUESTIONS } from './zh-complex.js';
import { ZH_QUESTIONS } from './zh.js';

export const QUESTION_SET_VERSION = 'synthetic-2026-12-24';

export function buildQuestionSet(): QuestionSet {
  return QuestionSet.parse({
    version: QUESTION_SET_VERSION,
    corpus: CORPUS_VERSION,
    questions: [...ZH_QUESTIONS, ...ZH_COMPLEX_QUESTIONS, ...EN_QUESTIONS],
  });
}
