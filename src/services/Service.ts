import type { Hello } from '../domains/Hello';

export interface Service {
  hello(from: string): Hello;
}
