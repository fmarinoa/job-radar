export interface Digest {
  subject: string;
  html: string;
  text: string;
}

export interface Mailer {
  send(digest: Digest): Promise<void>;
}
