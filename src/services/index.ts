import { dbRepository } from '../repository';
import { ServiceImp } from './ServiceImp';

export const service = new ServiceImp({ db: dbRepository });
