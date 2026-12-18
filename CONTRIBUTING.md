# Contributing to Zaojing Studio

Thank you for your interest in improving **Zaojing Studio**!

## Development Setup

```bash
git clone https://github.com/cyw011028/zaojing-studio.git
cd zaojing-studio
npm install
pip install -r requirements.txt
```

- **Frontend dev server**: `cd apps/web && npm run dev`
- **Production build**: `cd apps/web && npm run build`
- **Windows local cluster**: `powershell -ExecutionPolicy Bypass -File .\scripts\windows\start-windows.ps1`
- **macOS / Linux local cluster**: `./scripts/macos/start-mac.sh`

## Guidelines

1. **Zero secrets or personal data**: Never commit API keys, cookies, SQLite databases, personal account profiles, or hardcoded machine paths (`data/`, `logs/`, `exports/`, and `.env` are gitignored).
2. **Verify both Light & Dark themes**: All UI changes in `apps/web/src` should preserve clean contrast in both light and dark modes.
3. **Keep commits focused**: Open an Issue first for large architectural changes; run `npm run build` before submitting a Pull Request.
