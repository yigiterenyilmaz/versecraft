import { cloudTemplates } from './cloud';
import { flipTemplates } from './flip';
import { retroTemplates } from './retro';
import { set2Templates } from './set2';
import { phoneTemplates } from './phone';
import { simpleTemplates } from './simple';
import { specialTemplates } from './special';
import { stackTemplates } from './stacks';
import type { Template } from './types';

export const templates: Template[] = [...flipTemplates, ...cloudTemplates, ...stackTemplates, ...retroTemplates, ...specialTemplates, ...simpleTemplates, ...set2Templates, ...phoneTemplates].sort(
  (a, b) => a.id.localeCompare(b.id),
);
export type { Template };
