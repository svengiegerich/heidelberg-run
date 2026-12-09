# AGENTS.md

Guidance for AI coding agents working in this repository.

## Language

- The website content is German.
- Everything else is English: code, comments, commit messages, branch names, pull requests, issues and review comments on GitHub.

## Content

- Events, running groups, shops and other listings come from a Google Sheet, not from this repository. Do not add listing data to the repo.

## Deployment

- `.github/workflows/publish.yml` builds the site and deploys it to GitHub Pages on push to `main`, on manual dispatch and daily via cron.
- Secrets used by the build: `SHEET_ID`, `GOOGLE_API_KEY`.

## Pull requests

- Agents open a pull request for every change and merge it themselves once CI is green. No review is required.
