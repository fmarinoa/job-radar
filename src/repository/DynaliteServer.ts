import { createRequire } from 'node:module';

import { DYNALITE_PORT, IS_DYNALITE_ENABLED } from '..';

export interface DynaliteServerProps {
  tableName: string;
}

export const startDynaliteServer = ({
  tableName,
}: DynaliteServerProps): Promise<void> => {
  if (!IS_DYNALITE_ENABLED || !DYNALITE_PORT) return Promise.resolve();

  const port = DYNALITE_PORT;
  const require = createRequire(import.meta.url);

  const dynalite = require('dynalite') as (options: {
    path: string;
    createTableMs: number;
  }) => {
    listen(port: number, callback: (err?: Error) => void): void;
  };

  const server = dynalite({
    path: `./data/dynalite/${tableName}`,
    createTableMs: 0,
  });

  return new Promise((resolve, reject) => {
    server.listen(port, (err) => {
      if (err) {
        reject(err);
        return;
      }
      console.log(`Dynalite started on port ${port}`);
      resolve();
    });
  });
};

export const dynaliteConfig = {
  region: 'local',
  endpoint: `http://localhost:${DYNALITE_PORT}`,
  credentials: {
    accessKeyId: 'fake',
    secretAccessKey: 'fake',
  },
};
