import type { Dictionary } from '../types';
import { admin } from './admin';
import { auth } from './auth';
import { claw } from './claw';
import { common } from './common';
import { dashboard } from './dashboard';
import { errors } from './errors';
import { examMixer } from './examMixer';
import { game } from './game';
import { myClass } from './myClass';
import { shell } from './shell';
import { solo } from './solo';
import { teacher } from './teacher';

export const vi: Dictionary = {
  common,
  errors,
  shell,
  dashboard,
  teacher,
  myClass,
  examMixer,
  solo,
  auth,
  game,
  admin,
  claw,
};
