# Lotse: the Node server, plus the Python call agent (Mazed Percept-1 on LiveKit) for real phone calls.
# Debian, not Alpine: LiveKit's Python wheels need glibc.
FROM node:22-bookworm-slim
ENV NODE_ENV=production PORT=3000 LOTSE_PYTHON=/app/agent/.venv/bin/python
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends python3 python3-venv ca-certificates curl && rm -rf /var/lib/apt/lists/*
COPY agent/requirements.txt ./agent/requirements.txt
RUN python3 -m venv agent/.venv && agent/.venv/bin/pip install --no-cache-dir --timeout 120 --retries 8 -r agent/requirements.txt
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY *.js ./
COPY agent/call.py ./agent/call.py
COPY prompts ./prompts
COPY data/demo-trip.json ./data/demo-trip.json
COPY web ./web
COPY fixtures ./fixtures
COPY tools ./tools
RUN mkdir -p data/sessions data/memory && chown -R node:node /app
USER node
EXPOSE 3000
HEALTHCHECK CMD curl -fs http://localhost:3000/healthz || exit 1
CMD ["node", "server.js"]
