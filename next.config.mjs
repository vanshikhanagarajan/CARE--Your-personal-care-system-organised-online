// Keep one-time email callback codes out of development request logs.
export default {
  devIndicators:false,
  logging: { serverFunctions: false, incomingRequests: { ignore: [/\/auth\/callback/, /\/api\/catalogue/] } },
};
