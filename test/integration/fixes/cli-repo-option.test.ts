import { describe, it, after } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { main } from '../../../src/cli/cli';
import { gitInit } from '../../../src/cli/workspace';

const dir: string = mkdtempSync(join(tmpdir(), 'alado-cli-repo-'));

describe('alado init --repo', () => {
  after(() => rmSync(dir, { recursive: true, force: true }));

  it('refuses a value starting with a dash, before anything is written', () => {
    for (const repo of [
      '--mirror=fetch',
      '-f',
      '   ',
    ]) {
      const lines: string[] = [];
      const target = join(dir, `p${Math.random().toString(16).slice(2)}`);
      const code = main(
        [
          'init',
          target,
          `--repo=${repo}`,
          '--no-install',
        ],
        dir,
        { log: (line: string) => lines.push(line) },
      );
      assert.equal(code, 1, repo);
      assert.match(lines.join('\n'), /is not a repository URL: nothing was written/, repo);
      assert.equal(existsSync(join(target, 'package.json')), false, repo);
    }
  });

  it('hands git the URL after --, so it is never read as an option', () => {
    const repo = join(dir, 'plain');
    mkdirSync(repo);
    gitInit(repo, '-odd-but-given');
    const url = execFileSync(
      'git',
      [
        'config',
        '--get',
        'remote.origin.url',
      ],
      { cwd: repo, encoding: 'utf8' },
    ).trim();
    assert.equal(url, '-odd-but-given');
  });
});
