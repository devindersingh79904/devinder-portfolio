/**
 * Central application logger.
 *
 * Industry-standard leveled logging with a single choke point so every log line
 * has a consistent shape (timestamp · level · scope · message · context) and can
 * be globally silenced or, later, shipped to a backend/Sentry from one place.
 *
 * Level is resolved from `VITE_LOG_LEVEL` (debug | info | warn | error | silent).
 * When unset it defaults to `debug` in dev and `warn` in production builds, so
 * verbose request/response tracing never leaks into a prod bundle by accident.
 */

export type LogLevel = 'debug' | 'info' | 'warn' | 'error' | 'silent'

const LEVEL_WEIGHT: Record<LogLevel, number> = {
  debug: 10,
  info: 20,
  warn: 30,
  error: 40,
  silent: 100,
}

function resolveLevel(): LogLevel {
  const fromEnv = (import.meta.env.VITE_LOG_LEVEL as string | undefined)?.toLowerCase()
  if (fromEnv && fromEnv in LEVEL_WEIGHT) return fromEnv as LogLevel
  return import.meta.env.DEV ? 'debug' : 'warn'
}

const activeLevel = resolveLevel()

const LEVEL_STYLE: Record<Exclude<LogLevel, 'silent'>, string> = {
  debug: 'color:#8f8c84',
  info: 'color:#7dd3fc',
  warn: 'color:#fbbf24',
  error: 'color:#fb7185',
}

const CONSOLE_METHOD: Record<Exclude<LogLevel, 'silent'>, 'debug' | 'info' | 'warn' | 'error'> = {
  debug: 'debug',
  info: 'info',
  warn: 'warn',
  error: 'error',
}

function shouldLog(level: Exclude<LogLevel, 'silent'>): boolean {
  return LEVEL_WEIGHT[level] >= LEVEL_WEIGHT[activeLevel]
}

function emit(
  level: Exclude<LogLevel, 'silent'>,
  scope: string,
  message: string,
  context?: unknown,
): void {
  if (!shouldLog(level)) return
  const ts = new Date().toISOString().slice(11, 23) // HH:MM:SS.mmm
  const label = `%c${ts} ${level.toUpperCase().padEnd(5)} [${scope}]`
  const args: unknown[] = [label, LEVEL_STYLE[level], message]
  if (context !== undefined) args.push(context)
  // eslint-disable-next-line no-console
  console[CONSOLE_METHOD[level]](...args)
}

export interface Logger {
  debug: (message: string, context?: unknown) => void
  info: (message: string, context?: unknown) => void
  warn: (message: string, context?: unknown) => void
  error: (message: string, context?: unknown) => void
  /** Derive a logger with a nested scope, e.g. `logger.child('api')`. */
  child: (scope: string) => Logger
}

export function createLogger(scope = 'app'): Logger {
  return {
    debug: (message, context) => emit('debug', scope, message, context),
    info: (message, context) => emit('info', scope, message, context),
    warn: (message, context) => emit('warn', scope, message, context),
    error: (message, context) => emit('error', scope, message, context),
    child: (child) => createLogger(`${scope}:${child}`),
  }
}

/** Default application-wide logger. Prefer `logger.child('feature')` per module. */
export const logger = createLogger('app')
