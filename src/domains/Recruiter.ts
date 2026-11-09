export class Recruiter {
  name: string;
  linkProfile: string;

  constructor(data?: unknown) {
    if (data) {
      Object.assign(this, data);
    }
  }
}
