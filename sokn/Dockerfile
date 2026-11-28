FROM node:24-alpine
WORKDIR /app
ENV NODE_ENV=production DEV_LOGIN=0 APP_DIR=/app/app SHELL_DIR=/shell/app CHESS_DIR=/chess/app
COPY sokn/api/package*.json /app/
RUN npm ci --omit=dev
COPY sokn/api /app
COPY sokn/app /app/app
COPY shell/app /shell/app
COPY chess/app /chess/app
EXPOSE 3000
CMD ["node","src/server.js"]
