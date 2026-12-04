// Read .env into process.env. A variable that is already set (terminal, hosting platform) wins.
try {
  process.loadEnvFile();
} catch {
  // No .env file: fine, the variables may come from the environment.
}
