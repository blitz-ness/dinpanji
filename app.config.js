/**
 * app.json holds the app's settings. This file only adds what depends on the
 * build: SIREL_BASE_URL serves the web app from a sub-path, such as
 * /dinpanji on GitHub Pages.
 */
module.exports = ({ config }) => {
  const baseUrl = process.env.SIREL_BASE_URL;
  if (!baseUrl) return config;
  return { ...config, experiments: { ...config.experiments, baseUrl } };
};
