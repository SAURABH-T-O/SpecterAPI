const express = require('express');
const specter = require('specterapi');

const app = express();
app.use(express.json());

const monitor = specter({
  apiKey: process.env.SPECTER_API_KEY,
  endpoint: process.env.SPECTER_API_URL || 'http://localhost:4000',
  flushInterval: 30000,
});
app.use(monitor);

const router = express.Router();
router.get('/:id', (req, res) => res.json({ id: req.params.id }));
app.use('/users', router);

const server = app.listen(5000, () => console.log('Sample API on :5000'));

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, async () => {
    await monitor.close();
    server.close();
  });
}
