#!/bin/bash

set -euo pipefail

VERSION_FILE="deploy-versions.txt"
REPO_URL="${REPO_URL:-192.168.1.245:32000}"
IMAGE_NAME="morris-app-log-viewer"

CURRENT_VERSION=$(sed -n '1p' "$VERSION_FILE")
NEW_VERSION=$(echo "$CURRENT_VERSION" | awk -F. '{$NF = $NF + 1;} 1' | sed 's/ /./g')
FULL_IMAGE="$REPO_URL/$IMAGE_NAME:$NEW_VERSION"

echo "Building Docker image $FULL_IMAGE"
docker build --tag "$IMAGE_NAME:$NEW_VERSION" --tag "$FULL_IMAGE" .

echo "Pushing Docker image $FULL_IMAGE"
docker push "$FULL_IMAGE"

echo "$NEW_VERSION" > "$VERSION_FILE"
echo "Deployment completed with image $FULL_IMAGE"