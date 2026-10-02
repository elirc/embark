/**
 * Outgoing mail (SPEC 5.16: "Put delivery behind a `Mailer` interface"). Only password-reset
 * emails exist today.
 *
 * - `ConsoleMailer` prints the message to the server console. It is the default in
 *   development and test, and in production only when `HOIST_MAILER=console`.
 * - In production without a configured mailer, `NullMailer` drops the message and logs that it
 *   did so (without the link: a reset link in production logs would let anyone who can read
 *   the logs take over the account). A real provider implements `Mailer` and is returned by
 *   `getMailer()`.
 *
 * Development also keeps the last message per recipient in memory (`devOutbox`) so end-to-end
 * tests can open the reset link through the dev-only `GET /api/dev/outbox` route.
 */
export interface MailMessage {
  to: string;
  subject: string;
  text: string;
}

export interface Mailer {
  send(message: MailMessage): Promise<void>;
}

export class ConsoleMailer implements Mailer {
  constructor(private readonly log: (line: string) => void = (line) => console.info(line)) {}

  async send(message: MailMessage): Promise<void> {
    this.log(
      [`[mail] To: ${message.to}`, `[mail] Subject: ${message.subject}`, message.text]
        .join("\n")
        .trimEnd(),
    );
  }
}

export class NullMailer implements Mailer {
  constructor(private readonly log: (line: string) => void = (line) => console.warn(line)) {}

  async send(message: MailMessage): Promise<void> {
    this.log(`[mail] No mailer is configured; "${message.subject}" was not sent.`);
  }
}

/** Whether development conveniences (console mail, the outbox route) are on. */
export function devMailEnabled(env: Record<string, string | undefined> = process.env): boolean {
  return env.NODE_ENV !== "production" || env.HOIST_DEV_HARNESS === "1";
}

const globalForMail = globalThis as typeof globalThis & {
  __hoistMailer?: Mailer;
  __hoistOutbox?: Map<string, MailMessage & { sentAt: number }>;
};

/** The last message sent to each address (development only). */
export function devOutbox(): Map<string, MailMessage & { sentAt: number }> {
  globalForMail.__hoistOutbox ??= new Map();
  return globalForMail.__hoistOutbox;
}

/** Tests and future providers: replace the mailer. */
export function setMailer(mailer: Mailer | undefined): void {
  globalForMail.__hoistMailer = mailer;
}

export function getMailer(env: Record<string, string | undefined> = process.env): Mailer {
  if (globalForMail.__hoistMailer) return globalForMail.__hoistMailer;
  const base =
    env.NODE_ENV !== "production" || env.HOIST_MAILER === "console"
      ? new ConsoleMailer()
      : new NullMailer();
  if (!devMailEnabled(env)) return base;
  return {
    async send(message) {
      devOutbox().set(message.to.toLowerCase(), { ...message, sentAt: Date.now() });
      await base.send(message);
    },
  };
}
