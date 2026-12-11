const { createApp } = require('./app');

const port = process.env.PORT || 3000;

createApp().listen(port, () => {
  console.log(`My Garage API listening on http://localhost:${port}`);
});
