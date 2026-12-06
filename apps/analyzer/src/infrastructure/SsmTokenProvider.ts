import { GetParameterCommand, type SSMClient } from '@aws-sdk/client-ssm';

import { TokenError } from '../errors';

interface SsmTokenProviderProps {
  client: Pick<SSMClient, 'send'>;
  paramName: string;
}

export class SsmTokenProvider {
  readonly paramName: string;
  private token?: string;

  constructor(private readonly props: SsmTokenProviderProps) {
    this.paramName = props.paramName;
  }

  // Se cachea el string ya resuelto: si la llamada falla no queda nada cacheado.
  async getToken(): Promise<string> {
    if (this.token) return this.token;
    const res = await this.props.client.send(
      new GetParameterCommand({ Name: this.paramName, WithDecryption: true }),
    );
    const value = res.Parameter?.Value;
    if (!value) throw new TokenError({ detail: { paramName: this.paramName } });
    this.token = value;
    return value;
  }
}
