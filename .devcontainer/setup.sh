#!/usr/bin/env bash
# Installs what PocketBlood needs in a new codespace, and builds it.
set -euo pipefail
sudo apt-get update
sudo apt-get install -y clang
curl -fsSL https://blood-lang.org/install.sh | BLOOD_VERSION=0.0.26 sh
"$HOME/.blood/bin/blood" build pocketblood.main --opt 1 -o pocketblood
