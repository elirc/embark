class SettingsError extends Error {
  constructor(message, options) {
    super(message, options);
    this.name = "SettingsError";
  }
}

function parseSettings(text) {
  let data;
  try {
    data = JSON.parse(text);
  } catch (error) {
    throw new SettingsError("The settings are not valid JSON.", { cause: error });
  }
  if (typeof data !== "object" || data === null) {
    throw new SettingsError("The settings are not an object.");
  }
  return data;
}

for (const text of ['{ "theme": "dark" }', "{ theme: dark }", "42"]) {
  try {
    console.log(parseSettings(text));
  } catch (error) {
    if (!(error instanceof SettingsError)) {
      throw error;
    }
    console.log(`${error.name}: ${error.message}`);
    console.log("  caused by:", error.cause?.name ?? "nothing");
  }
}
