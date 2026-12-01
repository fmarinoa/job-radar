import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { createDbRepository } from '../../src/repository/DbRepositoryFactory';
import { DynamoRepositoryImp } from '../../src/repository/DynamoRepositoryImp';
import { FileRepositoryImp } from '../../src/repository/FileRepositoryImp';

describe('createDbRepository', () => {
  it('file -> FileRepositoryImp', () =>
    assert.ok(
      createDbRepository({ provider: 'file', tableName: 't' }) instanceof
        FileRepositoryImp,
    ));

  it('dynamo -> DynamoRepositoryImp', () =>
    assert.ok(
      createDbRepository({ provider: 'dynamo', tableName: 't' }) instanceof
        DynamoRepositoryImp,
    ));

  it('provider desconocido lanza', () =>
    assert.throws(
      () => createDbRepository({ provider: 'x' as 'file', tableName: 't' }),
      /Unsupported provider: x/,
    ));
});
