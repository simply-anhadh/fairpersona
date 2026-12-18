# Build from the repo root: docker build -f server/Dockerfile -t fairpersona-grading .
# The server copies the question bank and grader from ../src at build time.
FROM node:22-slim AS build
WORKDIR /app
COPY src ./src
COPY server/package.json server/package-lock.json ./server/
RUN npm --prefix server ci
COPY server ./server
RUN npm --prefix server run build && npm --prefix server prune --omit=dev

FROM node:22-slim
WORKDIR /app/server
ENV NODE_ENV=production PORT=8787
COPY --from=build /app/server/package.json ./
COPY --from=build /app/server/node_modules ./node_modules
COPY --from=build /app/server/lib ./lib
USER node
EXPOSE 8787
CMD ["node", "lib/server.js"]
