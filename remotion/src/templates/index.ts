import { cloudTemplates } from './cloud';
import { flipTemplates } from './flip';
import { retroTemplates } from './retro';
import { simpleTemplates } from './simple';
import { specialTemplates } from './special';
import { stackTemplates } from './stacks';
import type { Template } from './types';

export const templates: Template[] = [...flipTemplates, ...cloudTemplates, ...stackTemplates, ...retroTemplates, ...specialTemplates, ...simpleTemplates].sort(
  (a, b) => a.id.localeCompare(b.id),
);
export type { Template };
