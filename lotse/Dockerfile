# Lotse: one small Node server, no dependencies. Works on Render, Railway, Fly.io, Cloud Run.
FROM node:22-alpine
ENV NODE_ENV=production PORT=3000
WORKDIR /app
COPY package.json ./
COPY *.js ./
COPY prompts ./prompts
COPY data/demo-trip.json ./data/demo-trip.json
COPY web ./web
COPY fixtures ./fixtures
COPY tools ./tools
RUN mkdir -p data/sessions data/memory && chown -R node:node /app
USER node
EXPOSE 3000
HEALTHCHECK CMD wget -qO- http://localhost:3000/healthz || exit 1
CMD ["node", "server.js"]
