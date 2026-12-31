set -e
mkdir -p out
npm i --silent --prefix /tmp/pw playwright-core@1.57.0 >/dev/null 2>&1
export PWC=/tmp/pw/node_modules/playwright-core
export CHROME="$(find /ms-playwright -maxdepth 3 -type f -name chrome -path '*chromium-*' | head -1)"
node tools/jobs.mjs . > out/jobs.json
node tools/check.mjs . out/jobs.json out/report.json
