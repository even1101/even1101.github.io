# Dev container for even1101.github.io — works on Apple Silicon (arm64) and Intel (amd64).
# The base image is multi-arch, so Docker on an M1/M2/M3 Mac pulls the arm64 build automatically.
FROM mcr.microsoft.com/devcontainers/javascript-node:6-24-bookworm

# Tools used by this repo:
#   gh        GitHub CLI (issues, Actions logs, Pages status)
#   wrangler  Cloudflare Workers CLI (run / deploy workers/sushi-relay)
#   ffmpeg    encode voice clips and covers for games
#   python3   quick scripts
#   jq, curl  inspect the GitHub API and the Worker
RUN apt-get update \
 && apt-get install -y --no-install-recommends ffmpeg jq curl python3 ca-certificates gnupg \
 && mkdir -p -m 755 /etc/apt/keyrings \
 && curl -fsSL https://cli.github.com/packages/githubcli-archive-keyring.gpg -o /etc/apt/keyrings/githubcli-archive-keyring.gpg \
 && chmod go+r /etc/apt/keyrings/githubcli-archive-keyring.gpg \
 && echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/githubcli-archive-keyring.gpg] https://cli.github.com/packages stable main" > /etc/apt/sources.list.d/github-cli.list \
 && apt-get update && apt-get install -y --no-install-recommends gh \
 && rm -rf /var/lib/apt/lists/*

RUN npm install -g wrangler && npm cache clean --force

USER node
WORKDIR /workspaces
