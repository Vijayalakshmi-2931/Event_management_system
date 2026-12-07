const validModes = ["disabled", "test", "smtp"];

function parseBoolean(value, name) {
  if (value === undefined || value === "") return undefined;
  if (value === true || value === "true") return true;
  if (value === false || value === "false") return false;
  throw new Error(`${name} must be true or false.`);
}

function emailFromAddress(value) {
  const match = String(value || "").match(/<([^<>]+)>\s*$/);
  return (match ? match[1] : String(value || "")).trim();
}

function validateNotificationConfig(config) {
  if (!validModes.includes(config.mode)) {
    throw new Error(`NOTIFICATION_MODE must be one of: ${validModes.join(", ")}.`);
  }
  if (config.mode !== "smtp") return config;

  const missing = [];
  if (!config.smtpAllowDelivery) missing.push("SMTP_ALLOW_DELIVERY must be true after safe SMTP test verification");
  if (!config.smtpHost || /\s/.test(config.smtpHost)) missing.push("SMTP_HOST");
  if (!Number.isInteger(config.smtpPort) || config.smtpPort < 1 || config.smtpPort > 65535) missing.push("SMTP_PORT");
  const from = emailFromAddress(config.smtpFrom);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(from)
    || /[\r\n]/.test(config.smtpFrom)
    || from.toLowerCase().endsWith(".test")) missing.push("SMTP_FROM must be a real sender address, not a .test placeholder");
  if (Boolean(config.smtpUser) !== Boolean(config.smtpPass)) missing.push("SMTP_USER and SMTP_PASS must both be set or both be empty");
  if (!Array.isArray(config.smtpAllowedRecipients) || config.smtpAllowedRecipients.length === 0) {
    missing.push("SMTP_ALLOWED_RECIPIENTS must include a verified test mailbox");
  }
  if (config.smtpAllowedRecipients?.some((address) => !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address) || address.endsWith(".test"))) {
    missing.push("SMTP_ALLOWED_RECIPIENTS contains an invalid email address");
  }
  if (missing.length) {
    throw new Error(`Invalid SMTP configuration: ${missing.join(", ")}.`);
  }
  return config;
}

function loadNotificationConfig(env = process.env) {
  const mode = String(env.NOTIFICATION_MODE || "test").trim().toLowerCase();
  const rawPort = env.SMTP_PORT;
  const smtpPort = rawPort === undefined || rawPort === "" ? undefined : Number(rawPort);
  const config = {
    mode,
    smtpHost: String(env.SMTP_HOST || "").trim(),
    smtpPort,
    smtpSecure: parseBoolean(env.SMTP_SECURE, "SMTP_SECURE") ?? smtpPort === 465,
    smtpUser: String(env.SMTP_USER || ""),
    smtpPass: String(env.SMTP_PASS || ""),
    smtpFrom: String(env.SMTP_FROM || (mode === "test" ? "EventSphere <no-reply@eventsphere.test>" : "")).trim(),
    smtpAllowDelivery: parseBoolean(env.SMTP_ALLOW_DELIVERY, "SMTP_ALLOW_DELIVERY") ?? false,
    smtpAllowedRecipients: String(env.SMTP_ALLOWED_RECIPIENTS || "")
      .split(",").map((address) => address.trim().toLowerCase()).filter(Boolean),
  };
  return validateNotificationConfig(config);
}

module.exports = { loadNotificationConfig, validateNotificationConfig, emailFromAddress };
