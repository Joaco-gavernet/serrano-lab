#!/bin/sh
# Deploy only a committed store snapshot. Never copy credentials or fixtures.
set -eu
cd "$(git rev-parse --show-toplevel)"
revision=$(git rev-parse --verify HEAD)
destination="/opt/serrano-lab/releases/$revision"
git archive "$revision" -- public lib package.json server.js Dockerfile .dockerignore compose.yaml |
  ssh -T server-83 "set -eu
  mkdir -p '$destination'
  cd '$destination'
  tar xf -
  docker compose -p serrano-lab build shop
  docker compose -p serrano-lab up -d --wait --wait-timeout 90 shop
  curl -fsS http://127.0.0.1:4184/health
  docker compose -p serrano-lab ps --format '{{.Name}} {{.Health}} {{.Ports}}'
  ln -sfn '$destination' /opt/serrano-lab/current"
