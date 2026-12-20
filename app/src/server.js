import { createApp, openDb } from './app.js';

const port = Number(process.env.PORT ?? 3000);
createApp(openDb(process.env.DB_PATH ?? 'notes.db')).listen(port, () =>
  console.log(`listening on ${port}`),
);
