FROM node:24-alpine
WORKDIR /shop
RUN mkdir -p /shop/data && chown node:node /shop/data
COPY package.json server.js ./
COPY lib ./lib
COPY public ./public
USER node
ENV HOST=0.0.0.0
CMD ["node","server.js"]
