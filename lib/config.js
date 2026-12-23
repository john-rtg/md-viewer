function loadConfig(env = process.env) {
  return {
    port: Number(env.PORT) || 7417,
    host: env.HOST || '127.0.0.1',
    websRoot: env.WEBS_ROOT || '/webs',
    stateDir: env.STATE_DIR || '/appstate',
  };
}

module.exports = { loadConfig };
