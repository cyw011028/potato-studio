# Security & Privacy Policy

**Zaojing Studio** is designed as a **100% local-first** creative workbench:

- All 10 local microservices bind strictly to `127.0.0.1` by default.
- Your API keys, model endpoints, browser sessions, SQLite databases, and generated media stay strictly inside your local `./data/` and `./exports/` directories and are never uploaded to third-party servers by Zaojing Studio.
- Removing an account in `/accounts` performs a strict 5-table cascading SQLite delete so zero orphaned works or statistics remain on disk.

## Reporting a Vulnerability

If you discover a security issue, please open a private security advisory on GitHub or report it responsibly via the repository's [Security tab](https://github.com/cyw011028/zaojing-studio/security). Do not include real API keys or session cookies in public issues.
