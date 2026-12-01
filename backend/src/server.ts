import { createApp } from './app';
import { DatabaseConnection } from './config/DatabaseConnection';
import { env } from './config/env';
import { LibraryFacade } from './patterns/facade/LibraryFacade';

const app = createApp();
const facade = LibraryFacade.getInstance();

const server = app.listen(env.port, () => {
  console.log(`Library Subscription API running on http://localhost:${env.port}/api`);
  void facade.checkOverdueLoans().catch((err) => {
    console.error('Initial overdue check failed:', err);
  });
});

const intervalMs = Math.max(1, env.overdueCheckIntervalMin) * 60_000;
const timer = setInterval(() => {
  void facade.checkOverdueLoans().catch((err) => {
    console.error('Scheduled overdue check failed:', err);
  });
}, intervalMs);
timer.unref();

async function shutdown() {
  clearInterval(timer);
  server.close(async () => {
    await DatabaseConnection.getInstance().disconnect();
    process.exit(0);
  });
}

process.on('SIGINT', () => void shutdown());
process.on('SIGTERM', () => void shutdown());
