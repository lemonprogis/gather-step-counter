# Releasing

The bot ships as a Docker image on GitHub Container Registry: `ghcr.io/lemonprogis/gather-step-counter`. The **docker** workflow (`.github/workflows/docker.yml`) runs the tests, then builds the image for `linux/amd64` and `linux/arm64` and pushes it.

| You push | Image tags published |
| --- | --- |
| a commit to `main` | `:main` (for testing; not meant for admins) |
| a tag like `v1.2.0` | `:1.2.0`, `:1.2`, `:1` and `:latest` |

So `:latest` only ever moves on a release.

## One-time setup: make the image public

GitHub makes new container packages **private**, even from a public repo. Until you change that, `docker pull` fails for everyone but you.

1. Push to `main` once, so the workflow creates the package. Check the run in the repo's **Actions** tab.
2. On GitHub, open your profile → **Packages** → **gather-step-counter**.
3. **Package settings** → **Danger Zone** → **Change visibility** → **Public**.

## Cutting a release

```bash
npm version patch   # or minor / major: bumps package.json, commits and tags vX.Y.Z
git push --follow-tags
```

When the workflow finishes, check it from a clean machine (or after `docker logout ghcr.io`):

```bash
docker pull ghcr.io/lemonprogis/gather-step-counter:latest
```

## Before each release

- The image is built on `alpine:3.25` with Alpine's Node.js package, so the Node version follows Alpine (currently Node 26). When moving to a newer Alpine, update both `FROM` lines in the `Dockerfile` and the Node version in `docker.yml`'s test job.
- Run `npm audit --omit=dev`. If the Gather client still pins vulnerable dependencies, update the `overrides` in `package.json`.

## Workflow action pins

Every action the workflows use is pinned to an exact commit in `.github/workflows/actions.lock` ([GitHub docs](https://docs.github.com/actions/concepts/security/workflow-dependency-lockfiles)). The **lockfile** workflow fails any PR where the lockfile is out of date.

- Dependabot proposes action updates weekly, 7 days after each release, and updates the lockfile in the same PR.
- If you change a `uses:` line yourself, relock and commit the result:

  ```bash
  gh extension install github/gh-actions-lock --pin v0.5.1   # once
  gh actions-lock
  ```
