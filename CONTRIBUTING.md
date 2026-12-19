# Contributing to LogLens

Thanks for checking out LogLens! Follow these steps to set up a local development environment cleanly.

## Local Setup

1. Clone the repository and install dependencies:
   ```bash
   npm run install:all
   ```
2. Copy environment configuration:
   ```bash
   cp server/.env.example server/.env
   ```
3. Ensure MongoDB is running locally, then seed demo data:
   ```bash
   npm run seed
   ```
4. Run both services:
   ```bash
   npm run dev:server
   npm run dev:client
   ```

## Before Opening a Pull Request

- Keep commits focused and descriptive using Conventional Commits (e.g. `feat:`, `fix:`, `test:`, `docs:`).
- Ensure `npm test` passes (all unit and API integration tests).
- Ensure `npm run build:client` completes without errors.
- Never commit `.env` files, raw API keys, or `node_modules/`.
