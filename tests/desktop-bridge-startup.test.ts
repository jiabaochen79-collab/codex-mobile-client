import { spawnSync, execFileSync } from 'node:child_process';
import { copyFileSync, cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { createRequire } from 'node:module';
import { expect, it } from 'vitest';
import { buildDesktopBridge } from '../scripts/build-desktop-bridge.js';

it.skipIf(process.platform !== 'win32')('passes startup reads and sign-outs through without opening a desktop control session', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'codex-mobile-bridge-startup-'));
  try {
    const base = join(directory, 'CodexMobile', 'bridge'), cli = join(base, 'cli', 'fixture', 'codex.exe');
    mkdirSync(dirname(cli), { recursive: true });
    execFileSync('C:/Windows/Microsoft.NET/Framework64/v4.0.30319/csc.exe', ['/nologo', '/reference:System.Web.Extensions.dll', '/out:' + cli, resolve('tests/desktop-startup-fixture.cs')], { windowsHide: true });
    copyFileSync(cli, join(directory, 'RemoteCompanion.exe'));
    writeFileSync(join(base, 'cli-source.json'), JSON.stringify({ executable: cli }));
    const descriptor = join(base, 'session-29344.dpapi'); writeFileSync(descriptor, 'existing-desktop-descriptor');
    const require = createRequire(import.meta.url);
    cpSync(dirname(require.resolve('ws/package.json')), join(directory, 'node_modules/ws'), { recursive: true });
    const bundle = join(directory, 'desktop-bridge.mjs'); await buildDesktopBridge(bundle);
    for (const signOut of [false, true]) {
      const args = ['-c', 'features.code_mode_host=true', 'app-server', '--analytics-default-enabled', '--print-startup-config', '--startup-client-info', JSON.stringify({ name: 'codex_desktop', title: 'Codex Desktop', version: 'test' }), ...(signOut ? ['--startup-sign-out'] : [])];
      const result = spawnSync(process.execPath, [bundle, ...args], {
        input: '', encoding: 'utf8', windowsHide: true, timeout: 10000,
        env: { ...process.env, LOCALAPPDATA: directory, CODEX_CLI_PATH: 'must-not-recurse', CODEX_MOBILE_DESKTOP_PID: '29344', CODEX_MOBILE_DESKTOP_EXE: '' },
      });
      expect(result.error).toBeUndefined();
      expect(result.status).toBe(signOut ? 9 : 0);
      expect(JSON.parse(result.stdout)).toEqual({ appServerVersion: 'fixture-version', configRequirements: { requirements: { managed: true } }, args, cliOverride: null });
      expect(result.stderr).toBe('startup diagnostic');
      expect(readFileSync(descriptor, 'utf8')).toBe('existing-desktop-descriptor');
    }
  } finally {
    if (dirname(resolve(directory)) !== resolve(tmpdir()) || !basename(directory).startsWith('codex-mobile-bridge-startup-')) throw new Error('Unexpected startup check directory');
    rmSync(directory, { recursive: true, force: true });
  }
});
