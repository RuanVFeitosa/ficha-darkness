const { spawn } = require("child_process");

const isWindows = process.platform === "win32";

const run = (command, args, options = {}) =>
  spawn(command, args, {
    cwd: process.cwd(),
    stdio: "inherit",
    ...options,
  });

const runNpmStart = () => {
  const options = process.argv.includes("--desktop")
    ? { env: { ...process.env, BROWSER: "none" } }
    : {};
  if (isWindows) {
    return run("cmd.exe", ["/d", "/s", "/c", "npm run frontend"], options);
  }

  return run("npm", ["run", "frontend"], options);
};

const processes = [
  run(process.execPath, ["--watch", "backend/server.js"]),
  runNpmStart(),
];

const stopAll = () => {
  for (const child of processes) {
    if (!child.killed) {
      child.kill();
    }
  }
};

for (const child of processes) {
  child.on("exit", (code) => {
    if (code && code !== 0) {
      stopAll();
      process.exit(code);
    }
  });
}

process.on("SIGINT", () => {
  stopAll();
  process.exit(0);
});

process.on("SIGTERM", () => {
  stopAll();
  process.exit(0);
});
