import { createApp } from './app';
import { loadConfig } from './config';

async function main() {
  const config = loadConfig();
  const app = await createApp(config);
  await app.listen(config.port, config.host);
  console.log(`AppHardener em http://localhost:${config.port}`);
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
