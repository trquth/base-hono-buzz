# Spec Delta

## Purpose

Cuts a release safely from a developer's machine: only from an up-to-date main, only a new higher version, and the tag and the commit it points at are pushed together.

## ADDED Requirements

### Requirement: Release only from a clean, current main
The system SHALL refuse to release unless the current branch is `main`, the working tree has no changes other than an edited `version` in `package.json`, and `main` is not behind or diverged from `origin/main`, and SHALL make these checks before changing anything.

#### Scenario: Wrong branch
- **WHEN** the current branch is not `main`
- **THEN** the command fails and nothing is committed, tagged or pushed

#### Scenario: Uncommitted changes
- **WHEN** the working tree has uncommitted changes other than the `version` field of `package.json`
- **THEN** the command fails and nothing is committed, tagged or pushed

#### Scenario: Behind or diverged
- **WHEN** `main` is behind or has diverged from `origin/main`
- **THEN** the command fails and nothing is committed, tagged or pushed

#### Scenario: Local commits only
- **WHEN** `main` is ahead of `origin/main`
- **THEN** those commits are listed and pushed together with the release

### Requirement: Versions only go up
The system SHALL accept `x.y.z` (a leading `v` allowed), `patch`, `minor`, `major` or `current`, SHALL count a bump from the higher of the `package.json` version and the last `vX.Y.Z` tag, and SHALL refuse a version that is not above the last release, is below the `package.json` version, or whose tag already exists locally or on the remote.

#### Scenario: Patch bump
- **WHEN** the last tag is `v1.2.3` and `patch` is requested
- **THEN** the release is `v1.2.4`

#### Scenario: Version already released
- **WHEN** the requested tag exists on the remote
- **THEN** the command fails and nothing is changed

#### Scenario: Malformed version
- **WHEN** the argument is `1.2` or `v1.2.3-rc1`
- **THEN** the command exits with status 2 and nothing is changed

#### Scenario: No argument
- **WHEN** no version is given
- **THEN** `current` is used if `package.json` is ahead of the last tag, otherwise `patch`

### Requirement: Checks before the release
The system SHALL run `pnpm install --frozen-lockfile`, `pnpm typecheck`, `pnpm test` and `pnpm build` in that order before committing anything, unless `--skip-checks` is given, and SHALL stop at the first failure.

#### Scenario: A test fails
- **WHEN** `pnpm test` fails
- **THEN** the command fails and nothing is committed, tagged or pushed

### Requirement: Confirm, then commit, tag and push together
The system SHALL ask for confirmation (or require `--yes`) before changing anything, SHALL refuse without a terminal when `--yes` is absent, SHALL commit the version as `chore(release): vX.Y.Z` when it changed, and SHALL push `main` and the tag in one atomic push.

#### Scenario: Release
- **WHEN** the checks pass and the release is confirmed
- **THEN** `package.json` has the new version, the release commit exists, and `main` and the tag are on the remote at the same commit

#### Scenario: No terminal
- **WHEN** there is no terminal and `--yes` is not given
- **THEN** the command exits with status 2 and nothing is changed

#### Scenario: Push rejected
- **WHEN** the remote rejects the push
- **THEN** the local tag and the release commit are removed
- **AND** a version edited by hand stays in the working tree

### Requirement: Dry run changes nothing
The system SHALL, with `--dry-run`, run the checks and print what it would do, and SHALL NOT commit, tag, push or modify `package.json`.

#### Scenario: Dry run
- **WHEN** `pnpm release minor --dry-run` runs
- **THEN** no commit, tag or push happens and `package.json` is unchanged
