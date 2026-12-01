# Design Log #5: `lab init --base`

## Background

- [`lab init`](src/Classes/Command/ProjectInitCommand.ts) clones `projectInit.boilerplateRepository` ([`DefaultConfig.ts`](src/Classes/Core/Configuration/DefaultConfig.ts), `docker-base-images-v2`), finds every `lab.boilerplate.json` and copies the chosen boilerplate into `./app`.
- [`docker-base-images-v3`](https://github.com/labor-digital/docker-base-images-v3) ships new boilerplates, one per stack: `PHP`, `PHP - no mysql`, `Node` (its design log, decision D3).

## Problem

The team must be able to try the v3 boilerplates before v3 becomes the default. Changing the default now would move every new project to v3 before it is approved.

## Questions and Answers

### Q1. Change the default repository to v3?

**Answer:** No (decided by the user). The default stays v2 until the whole team has tested and approved v3. v3 is opt-in per call.

### Q2. A generic option or a `--v3` shortcut?

**Answer:** One option, `--base <base>` (decided by the user): `v2` or `v3` name the two base image repositories, any other value is a git url or local path (forks, testing a local checkout). A first draft had `-r, --repository <url>`; it was never released and is replaced by `--base`.

## Design

- `--base <base>` on `init` ([`DefaultCommands.ts`](src/Classes/Core/Command/DefaultCommands.ts)): `v2` → `https://github.com/labor-digital/docker-base-images-v2.git`, `v3` → `https://github.com/labor-digital/docker-base-images-v3.git` (`ProjectInitCommand.BASES`), anything else is cloned as given. Without `--base`, `projectInit.boilerplateRepository` is used as before (default v2, unchanged).
- **No shell:** the url now comes from the command line, so [`Git.clone()`](src/Classes/Api/Git.ts) runs `execFileSync('git', ['clone', '--', url, target])` instead of building a shell string. `--` stops a url starting with `-` from being read as a git option.
- **Clone and find first:** the repository is cloned into a temp directory (`os.tmpdir()/lab-init-*`) and searched for boilerplates **before** the target directory is flushed. A wrong `--base` with `--force` then fails without deleting anything. The temp clone is removed on success, abort and error.
- **Errors:** a failed clone, a repository without boilerplates and a missing git reject with a `UserError` (clear message, exit code 1) instead of continuing or rejecting with nothing.

```
✅ lab init --base v3 --boilerplate "PHP"
✅ lab init --base ~/Work/Labor/docker-base-images-v3 --boilerplate "PHP"   # test a local checkout (its HEAD)
✅ lab init                      # unchanged: v2, interactive selection
❌ lab init --base <wrong-url> -f    # before: target flushed, then clone failed. Now: "Could not clone <url>", nothing deleted
```

## Trade-offs

- The clone now happens before the "directory is not empty" question, so a user who answers "no" has waited for the clone. Accepted: deleting the directory first is the worse failure.

## Implementation Results

- Implemented as designed. Tests: 31/31 passing (new: `--base` v2/v3/url/path mapping, clone failure and empty repository leave the target untouched and remove the temp clone, missing git stops early, `Git.clone` passes a url with spaces and `;` as one argument).
- Manually: `lab init --base "/nonexistent/repo; touch <dir>/pwned" --force` in a directory with a file exits 1 with "Could not clone …", keeps the file and creates nothing; the same with the local docker-base-images-v3 checkout and `--boilerplate PHP` creates `app/` with the project name replaced. No temp clone is left behind.
- Also fixed: `.github/workflows/main.yml` used `u@master`, restored to `labor-digital/conventional-release-action@master` (the value before `205e0c1`).
