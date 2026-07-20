---
name: container-release
description: Use when changing Dockerfile, .dockerignore, deploy.sh, deploy-versions.txt, runtime environment configuration, container health behavior, registry publishing, or Kubernetes/PVC deployment documentation.
---

# Container Release

## Scope and authorization

- Treat editing release files, building an image, pushing an image, and deploying it as separate actions.
- Do not push to a registry, increment the committed version, or deploy unless the user explicitly requests that external action.
- Preserve unrelated local changes in release and version files.

## Image invariants

- Use a multi-stage build with the same pinned Node LTS major in build and runtime stages.
- Install locked dependencies with `npm ci`.
- Run the Nuxt production build in the build stage and copy only `.output` into the runtime stage.
- Run the application as a non-root user.
- Do not copy `.env`, logs, Tracy snapshots, credentials, registry configuration, or development artifacts into the runtime image.
- Keep port `3000` and `/api/health` compatible with deployment probes unless the deployment contract changes explicitly.

## Runtime invariants

- Mount `LOG_DIRECTORY` from the PVC read-only.
- Keep configuration in environment variables and synchronize changes across `server/config.ts`, `.env.example`, and `README.md`.
- Do not expose the application publicly without an explicit authentication or trusted-network decision.

## Release workflow

1. Run `npm test`.
2. Run `npm run typecheck`.
3. Run `npm run build`.
4. Build the container image when requested.
5. Push the fully qualified image only when requested.
6. Update `deploy-versions.txt` only after a successful push.
7. Report the exact published image reference.

Keep `deploy.sh` fail-fast. A failed build or push must leave the stored version unchanged.

## Verification

- For Dockerfile changes, verify the image builds and the container runs as non-root when local Docker execution is in scope.
- For configuration changes, verify documented defaults match application defaults.
- For release-script changes, inspect failure ordering so version state cannot advance before a successful push.
