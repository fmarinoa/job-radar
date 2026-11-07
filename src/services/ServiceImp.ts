import { Hello } from '../domains/Hello';
import type { Service } from './Service';

export class ServiceImp implements Service {
  hello = (from: string) => Hello.greet(from);
}
