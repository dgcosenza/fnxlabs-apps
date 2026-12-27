# Security Policy

Maintainer: **Daniel G. Cosenza from FNX Labs**.

## Architecture Safeguards

This repository powers the unified Cloudflare Worker, Static Assets, D1, and Cron platform for the FNX Labs web applications. Key runtime controls include:

- Strict Content Security Policy (`script-src 'self'`, `connect-src 'self'`, `frame-ancestors 'none'`, zero inline scripts, zero inline event handlers, and zero external CDNs).
- Strict RFC 1123 SSRF domain validation on `/api/check` blocking IP literals (IPv4, IPv6, octal, hex, decimal), private/reserved suffixes (`.local`, `.internal`, `.lan`, `.home`, `.arpa`, `.ts.net`, `.onion`), `localhost`, cloud metadata hosts, and unsafe redirect targets.
- Privacy-preserving SHA-256 IP hashing via Web Crypto (`crypto.subtle.digest`); raw IP addresses are never written to Cloudflare D1.
- Bounded response stream reads (`limitReadText`) and bounded JSON body parsing (`readJsonBody`) to prevent unbounded memory buffering.
- D1-backed sliding/fixed-window rate limiting and honeypot anti-spam validation on public write endpoints.

## Reporting a Vulnerability

Please report security vulnerabilities privately via GitHub Security Advisories at <https://github.com/dgcosenza/fnxlabs-apps/security/advisories/new> or by email at <mailto:contacto@fnxlabs.net.ar>.
