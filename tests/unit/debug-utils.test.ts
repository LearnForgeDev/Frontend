import { afterEach, describe, expect, it, vi } from 'vitest';
import { createDebugger, DebugSeverity } from '../../src/Assets/debugUtils';

afterEach(() => {
  vi.unstubAllEnvs();
  window.history.replaceState(null, '', '/');
});

describe('Browser debug logging', () => {
  it('does not log production errors when a URL asks for debug output', () => {
    vi.stubEnv('NODE_ENV', 'production');
    window.history.replaceState(null, '', '/?debug=true');
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);

    createDebugger('auth').logEventForDebug(DebugSeverity.DANGER, 'Request failed', { private: 'example' });

    expect(log).not.toHaveBeenCalled();
  });

  it.each([
    [DebugSeverity.NEUTRAL, 'log'], [DebugSeverity.WARNING, 'warn'], [DebugSeverity.DANGER, 'error'],
  ] as const)('keeps development diagnostics at severity %s', (severity, method) => {
    vi.stubEnv('NODE_ENV', 'development');
    const log = vi.spyOn(console, method).mockImplementation(() => undefined);
    const detail = { error: 'example' };

    createDebugger('auth').logEventForDebug(severity, 'Request failed', detail);
    createDebugger('auth').logEventForDebug(severity, 'Status');

    expect(log).toHaveBeenCalledWith('%c[auth]', expect.any(String), 'Request failed', detail);
    expect(log).toHaveBeenCalledWith('%c[auth]', expect.any(String), 'Status');
  });
});
