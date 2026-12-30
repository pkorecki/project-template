# Workflow

How changes move from an idea to `main`.

## Spec-driven changes

- Every new feature, and every change to specified behavior, starts as an OpenSpec change in `openspec/changes/<name>/`. This includes bug fixes that change specified behavior.
- Agree on the change with the user before writing feature code.
- Run `openspec validate <name>` before implementing and before archiving.
- Refactoring without a behavior change needs no OpenSpec change.

## Git

- Never commit to `main`. Start each piece of work on a new branch from an updated `main`, using `feat/`, `fix/`, `docs/` or `chore/` and a short description.
- Propose the work as a pull request, with its OpenSpec change included. Merge only when the user asks.
- Never force-push `main` or bypass its protection.

## Checks

Run the relevant local checks before proposing a change. CI is a safety net, not a replacement for running them locally.

Website, from `site/`:

```sh
npm run check
npm test
npm run build
```

Infrastructure, from `infra/`:

```sh
terraform fmt -check -recursive
terraform validate
terraform test
```

**Terraform tests must be run locally whenever possible** before proposing or finishing an infrastructure change. See [infrastructure.md](infrastructure.md#checks) for the full infrastructure rules and static analysers, and [website.md](website.md#checks) for the site details.

## Pull request checks

- `Deploy site` validates the site on pull requests and deploys on `main`.
- `Terraform validate` runs read-only Terraform checks on pull requests and pushes to `main`. It never applies Terraform.
- A first push to a fresh template fails the deploy job with the list of missing GitHub variables until the runbook is followed. That is expected.
