FROM node:20-alpine AS base

WORKDIR /app
RUN apk add --no-cache openssl

COPY package*.json ./
RUN npm install

COPY . .
RUN npx prisma generate
RUN npm run build

EXPOSE 3000
CMD ["sh", "-c", "npx next start -p ${PORT:-3000}"]
