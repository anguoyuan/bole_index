FROM node:24-alpine
WORKDIR /app
COPY package.json package-lock.json ./
COPY packages/core/package.json packages/core/
COPY server/package.json server/
COPY verifier/package.json verifier/
COPY web/package.json web/
COPY contracts/package.json contracts/
RUN npm ci --workspace @bole/core --workspace @bole/server --workspace @bole/verifier --workspace @bole/web --include-workspace-root
COPY packages packages
COPY server server
COPY verifier verifier
COPY web web
RUN npm run build -w @bole/web
ENV NODE_ENV=production DATA_DIR=/data
VOLUME /data
EXPOSE 8787
USER node
CMD ["node", "server/src/main.ts"]
