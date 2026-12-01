#!/usr/bin/env sh
set -eu

cd "$(dirname "$0")"

echo "Construyendo imagen..."
docker compose build

echo "Aplicando migraciones y seed..."
docker compose --profile seed run --rm seed
