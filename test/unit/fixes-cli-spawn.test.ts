import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { spawnCommand } from '../../src/cli/workspace';

describe('spawnCommand', () => {
  it('quotes every part of the command line for cmd.exe on Windows, without separate arguments', () => {
    const spawned = spawnCommand(
      'C:\\Users\\Jane Doe\\api\\node_modules\\.bin\\prettier.cmd',
      [
        '--write',
        'C:\\Users\\Jane Doe\\api\\src\\main.ts',
        'say "hi" & more',
        'plain',
      ],
      'win32',
    );
    assert.equal(spawned.shell, true);
    assert.deepEqual(spawned.args, []);
    assert.equal(
      spawned.command,
      '"C:\\Users\\Jane Doe\\api\\node_modules\\.bin\\prettier.cmd" --write "C:\\Users\\Jane Doe\\api\\src\\main.ts" ' +
        '"say ""hi"" & more" plain',
    );
  });

  it('quotes an empty argument instead of dropping it', () => {
    assert.equal(
      spawnCommand(
        'npm',
        [
          'run',
          '',
        ],
        'win32',
      ).command,
      'npm run ""',
    );
  });

  it('uses no shell elsewhere: the arguments go as they are', () => {
    assert.deepEqual(
      spawnCommand(
        'npm',
        [
          'install',
          '--save-dev',
          'a b',
        ],
        'linux',
      ),
      {
        command: 'npm',
        args: [
          'install',
          '--save-dev',
          'a b',
        ],
        shell: false,
      },
    );
  });
});
