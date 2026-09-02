module.exports = {
  apps: [{
    name: 'foundrs-indexer',
    script: 'daemon.mjs',
    cwd: __dirname,
    interpreter: 'node',
    interpreter_args: '--env-file=.env',
    instances: 1,
    exec_mode: 'fork',
    autorestart: true,
    restart_delay: 15000,
    max_memory_restart: '700M',
    out_file: 'logs/indexer.out.log',
    error_file: 'logs/indexer.err.log',
    merge_logs: true,
    time: true
  }]
};
