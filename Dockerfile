# 餐谋家开放初始版本 —— 零依赖 Node 服务
FROM node:20-alpine

WORKDIR /app
COPY package.json server.js ./
COPY src ./src
COPY public ./public
COPY data/sample-dishes.csv ./data/sample-dishes.csv

ENV PORT=3000
ENV DATA_DIR=/app/data
EXPOSE 3000

CMD ["node", "server.js"]
