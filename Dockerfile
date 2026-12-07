FROM node:22-alpine

WORKDIR /app
COPY . .

RUN cd ms-backend && npm install && cd ../ms-frontend && npm install && npm run build

CMD ["node", "ms-backend/server.js"]