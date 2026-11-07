export class Hello {
  message: string;

  constructor(data?: unknown) {
    if (data) {
      Object.assign(this, data);
    }
  }

  static greet(from: string) {
    return new Hello({
      message: `¡Hello from mi AWS Lambda server! (${from})`,
    });
  }
}
