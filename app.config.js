/**
 * app.json holds the app's settings. This file only adds what depends on the
 * build: DINPANJI_BASE_URL serves the web app from a sub-path, such as
 * /dinpanji on GitHub Pages.
 */
module.exports = ({ config }) => {
  const baseUrl = process.env.DINPANJI_BASE_URL;
  if (!baseUrl) return config;
  return { ...config, experiments: { ...config.experiments, baseUrl } };
};
