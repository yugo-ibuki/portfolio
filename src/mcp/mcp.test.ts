import { expect, test } from 'bun:test'

// Happy DOM replaces the HTTP globals; exercise the real SDK in a native Bun process.
test('MCP integration in the native HTTP runtime', () => {
  const result = Bun.spawnSync([process.execPath, '--no-env-file', 'run', 'src/mcp/verify.ts'], {
    cwd: process.cwd(),
    timeout: 20000,
    stdout: 'pipe',
    stderr: 'pipe',
  })
  if (result.exitCode !== 0) {
    throw new Error(new TextDecoder().decode(result.stderr))
  }
  expect(result.exitCode).toBe(0)
}, 25000)
