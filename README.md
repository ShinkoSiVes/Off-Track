# Off-Track

A phone web app that helps blind people understand an unfamiliar room. The user stands still and turns the phone around. The app maps the space and guides them with speech, beeps and vibration. It is used together with a white cane and does not replace it.

Built for GenHacks by ShinkoSiVes (head dev) and PaulR-1.

**Status:** setup. The app only has a starter page so far.

## Planned Tech Stack

- **App:** Vite and TypeScript, as one static website with no server
- **Depth:** Depth Anything V2 Small through Transformers.js, running on the phone
- **Dot map:** three.js
- **Sound:** Web Audio, Speech Synthesis and the Vibration API

## Getting Started

You need Node 22.12 or newer.

```bash
npm install
npm run dev
```

To open it on a phone, connect the phone to the same Wi-Fi and go to the `https://` Network address that the command prints. The certificate is only for testing, so the browser shows a warning the first time.

Before writing code, read [AGENTS.md](AGENTS.md) and the files in `docs/steering`.

## How We Split the Work

ShinkoSiVes does everything camera and PaulR-1 does everything sound. We work at the same time and only wait for each other in the three places listed in [tasks.md](docs/steering/tasks.md).

## Roles

- The head dev (ShinkoSiVes) reviews and approves every pull request (PR) from the partner, and does every merge into `main`.
- The partner (PaulR-1) works on a branch, pushes it and opens a PR.
- The head dev also uses PRs, and the partner approves those.

## Naming Conventions

| What     | Format                       | Example                   |
|----------|------------------------------|---------------------------|
| Branch   | `<type>/<short-description>` | `feat/echo-distance`      |
| Commit   | `<type>: <description>`      | `feat: add echo distance` |
| PR title | `<type>: <description>`      | `feat: add echo distance` |

- Types are `feat`, `fix`, `docs`, `style`, `refactor`, `test` and `chore`.
- Branch names are lowercase, with words separated by hyphens.
- Commit messages and PR titles are short, lowercase after the type, in the imperative mood ("add", not "added"), and have no period at the end.

## Rules on `main`

- Nobody pushes to `main` directly, admins included. Every change goes through a PR.
- Each PR needs 1 approval from the other person. You cannot approve your own PR, and whoever pushed last cannot approve.
- New commits on a PR dismiss earlier approvals.
- All review conversations must be resolved before merging.
- Merge with **Squash**. The PR title becomes the commit on `main`.
- Force pushes to `main` and deleting `main` are blocked.
- A branch is deleted automatically after its PR merges.

## Contributing Workflow

1. Start from an up to date `main` and make a branch:

   ```bash
   git switch main
   git pull
   git switch -c <type>/<short-description>
   ```

2. Commit in small steps and push the branch:

   ```bash
   git add <specific files>
   git commit -m "feat: add echo distance"
   git push -u origin <type>/<short-description>
   ```

3. Open a PR to `main` and fill in the template. The person who wrote the change opens the PR.
4. Ask the other person to review. They try it on a phone before approving.
5. Fix comments with new commits, then resolve each conversation.
6. After approval, the head dev merges with **Squash**.

### Keep PRs small

- Aim for about 400 handwritten lines at most. Generated files do not count.
- Each PR should change something real. Do not open a PR with only tests, types or docs for later work. Add them to the PR that uses them.
- Put cleanups on their own branch.

### Stacked PRs

Use a stack only when one big change is easier to review as several small PRs.

```
main <- feat/scan-main <- feat/scan-camera <- feat/scan-screen
```

1. Cut the parent branch `feat/<name>-main` from `main`. It is the only branch that targets `main`.
2. Cut each next branch from the one before it. Each PR targets the branch below it.
3. Merge from the bottom up with **Squash**. Then merge the parent into the next branch and change that PR's base to the parent.
4. Do not force push or rewrite commits that are already pushed.
5. Merge the parent into `main` last, after the author tests it and the other person tries it.
