import { describe, it, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { main } from '../../../src/cli/cli';
import { packageName, packageTitle } from '../../../src/cli/names';

const dir: string = mkdtempSync(join(tmpdir(), 'alado-cli-name-'));

describe('the package name alado init gives a project', () => {
  after(() => rmSync(dir, { recursive: true, force: true }));

  it('is derived from any folder name, as npm allows it', () => {
    assert.equal(packageName('My Project'), 'my-project');
    assert.equal(packageName('api.v2'), 'api.v2');
    assert.equal(packageName('2024-api'), '2024-api');
    assert.equal(packageName('Über API!!'), 'ber-api');
    assert.equal(packageName('@acme/Billing Service'), 'billing-service');
    assert.equal(packageName('...'), 'alado-api');
    assert.equal(packageTitle('api.v2'), 'ApiV2');
    assert.equal(packageTitle('2024-api'), '2024Api');
  });

  for (const folder of [
    'My Project',
    'api.v2',
    '2024-api',
  ]) {
    it(`creates a project in a folder named "${folder}"`, () => {
      const target = join(dir, folder);
      mkdirSync(target);
      const lines: string[] = [];
      const code = main(
        [
          'init',
          '--no-install',
        ],
        target,
        { log: (line: string) => lines.push(line) },
      );
      assert.equal(code, 0, lines.join('\n'));
      const pkg = JSON.parse(readFileSync(join(target, 'package.json'), 'utf8'));
      assert.equal(pkg.name, packageName(folder));
      const options = readFileSync(join(target, 'src', 'config', 'server.options.ts'), 'utf8');
      assert.match(options, new RegExp(`title: '${packageTitle(packageName(folder))} API'`));
    });
  }
});
