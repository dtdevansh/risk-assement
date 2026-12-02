import "server-only";

import { RateLimitError } from "./apiResponseHelpers";

const WINDOW_MS = 15 * 60 * 1000;
const MAX_PER_EMAIL = 5;
const MAX_PER_IP = 20;

const emailFailures = new Map<string, number[]>();
const ipFailures = new Map<string, number[]>();

function prune(timestamps: number[], now: number): number[] {
  const cutoff = now - WINDOW_MS;
  return timestamps.filter((t) => t > cutoff);
}

export function checkLoginRateLimit(email: string, ip: string): void {
  const now = Date.now();
  const recentEmail = prune(emailFailures.get(email) ?? [], now);
  emailFailures.set(email, recentEmail);
  if (recentEmail.length >= MAX_PER_EMAIL) {
    throw new RateLimitError(
      "Too many failed login attempts for this email. Please wait 15 minutes."
    );
  }

  const recentIp = prune(ipFailures.get(ip) ?? [], now);
  ipFailures.set(ip, recentIp);
  if (recentIp.length >= MAX_PER_IP) {
    throw new RateLimitError(
      "Too many failed login attempts from this IP. Please wait 15 minutes."
    );
  }
}

export function recordLoginFailure(email: string, ip: string): void {
  const now = Date.now();
  const recentEmail = prune(emailFailures.get(email) ?? [], now);
  recentEmail.push(now);
  emailFailures.set(email, recentEmail);

  const recentIp = prune(ipFailures.get(ip) ?? [], now);
  recentIp.push(now);
  ipFailures.set(ip, recentIp);
}

export function clearLoginFailuresForEmail(email: string): void {
  emailFailures.delete(email);
}
