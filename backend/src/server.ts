import app from "./app";
import { PORT } from "./utils/assertEnv";

const server = app.listen(PORT, () => {
  console.log(`Backend listening on port ${PORT}`);
});

function shutdown() {
  server.close();
  setTimeout(() => server.closeAllConnections(), 12_000).unref();
}

process.once("SIGTERM", shutdown);
process.once("SIGINT", shutdown);
