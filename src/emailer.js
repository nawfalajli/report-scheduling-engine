const fs = require("fs");
const net = require("net");
const path = require("path");
const tls = require("tls");
const { buildPlainTextReport } = require("./report-format");

function base64Lines(buffer) {
  return buffer.toString("base64").match(/.{1,76}/g) || [];
}

function buildMimeMessage({ from, to, cc = [], subject, textBody, attachmentPath }) {
  const boundary = `----report-boundary-${Date.now()}-${Math.random().toString(16).slice(2)}`;
  const attachmentName = path.basename(attachmentPath);
  const attachmentData = fs.readFileSync(attachmentPath);
  const toHeader = to.length ? to.join(", ") : "undisclosed-recipients:;";

  const headers = [
    `From: ${from}`,
    `To: ${toHeader}`,
    cc.length ? `Cc: ${cc.join(", ")}` : null,
    `Subject: ${subject}`,
    "MIME-Version: 1.0",
    `Content-Type: multipart/mixed; boundary="${boundary}"`
  ].filter(Boolean);

  const parts = [
    `--${boundary}`,
    'Content-Type: text/plain; charset="utf-8"',
    "Content-Transfer-Encoding: 7bit",
    "",
    textBody,
    "",
    `--${boundary}`,
    `Content-Type: application/pdf; name="${attachmentName}"`,
    "Content-Transfer-Encoding: base64",
    `Content-Disposition: attachment; filename="${attachmentName}"`,
    "",
    base64Lines(attachmentData).join("\r\n"),
    "",
    `--${boundary}--`,
    ""
  ];

  return `${headers.join("\r\n")}\r\n\r\n${parts.join("\r\n")}`;
}

function readResponse(socket) {
  return new Promise((resolve, reject) => {
    let buffer = "";
    const onData = (chunk) => {
      buffer += chunk.toString("utf8");
      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop();
      for (const line of lines) {
        if (/^\d{3}\s/.test(line)) {
          cleanup();
          resolve(line);
          return;
        }
      }
    };
    const onError = (error) => {
      cleanup();
      reject(error);
    };
    const onTimeout = () => {
      cleanup();
      reject(new Error("SMTP connection timed out."));
    };
    const cleanup = () => {
      socket.off("data", onData);
      socket.off("error", onError);
      socket.off("timeout", onTimeout);
    };

    socket.on("data", onData);
    socket.on("error", onError);
    socket.setTimeout(30000, onTimeout);
  });
}

async function sendCommand(socket, command) {
  socket.write(`${command}\r\n`);
  const response = await readResponse(socket);
  const code = Number(response.slice(0, 3));
  if (!Number.isFinite(code) || code >= 400) {
    throw new Error(`SMTP command failed: ${command} -> ${response}`);
  }
  return response;
}

async function connectSocket({ host, port, secure }) {
  return await new Promise((resolve, reject) => {
    const socket = secure
      ? tls.connect({ host, port, servername: host }, () => resolve(socket))
      : net.connect({ host, port }, () => resolve(socket));

    socket.once("error", reject);
  });
}

async function smtpSend({ mail, attachmentPath, body }) {
  if (!mail.host) {
    throw new Error("SMTP host is not configured.");
  }

  const socket = await connectSocket({
    host: mail.host,
    port: mail.port,
    secure: mail.secure
  });

  try {
    await readResponse(socket);
    await sendCommand(socket, `EHLO ${mail.host}`);

    if (mail.user && mail.pass) {
      await sendCommand(socket, "AUTH LOGIN");
      socket.write(`${Buffer.from(mail.user).toString("base64")}\r\n`);
      const userResponse = await readResponse(socket);
      if (!userResponse.startsWith("334")) {
        throw new Error(`SMTP username rejected: ${userResponse}`);
      }
      socket.write(`${Buffer.from(mail.pass).toString("base64")}\r\n`);
      const passResponse = await readResponse(socket);
      if (!passResponse.startsWith("235")) {
        throw new Error(`SMTP password rejected: ${passResponse}`);
      }
    }

    const recipients = [...mail.to, ...(mail.cc || [])];
    await sendCommand(socket, `MAIL FROM:<${mail.from}>`);
    for (const recipient of recipients) {
      await sendCommand(socket, `RCPT TO:<${recipient}>`);
    }

    socket.write("DATA\r\n");
    const dataStart = await readResponse(socket);
    if (!dataStart.startsWith("354")) {
      throw new Error(`SMTP DATA refused: ${dataStart}`);
    }

    const message = buildMimeMessage({
      from: mail.from,
      to: mail.to,
      cc: mail.cc || [],
      subject: mail.subject,
      textBody: body,
      attachmentPath
    });

    const dataPayload = message
      .replace(/\r?\n/g, "\r\n")
      .replace(/^\./gm, "..");

    socket.write(`${dataPayload}\r\n.\r\n`);
    const dataResponse = await readResponse(socket);
    if (!dataResponse.startsWith("250")) {
      throw new Error(`SMTP send failed: ${dataResponse}`);
    }

    await sendCommand(socket, "QUIT");
    return {
      transport: "smtp",
      response: dataResponse
    };
  } finally {
    socket.end();
  }
}

function saveOutboxMessage({ outputDir, mail, attachmentPath, body }) {
  const outboxDir = path.join(outputDir, "outbox");
  fs.mkdirSync(outboxDir, { recursive: true });

  const fileName = `mail-${Date.now()}.eml`;
  const filePath = path.join(outboxDir, fileName);
  const message = buildMimeMessage({
    from: mail.from,
    to: mail.to,
    cc: mail.cc || [],
    subject: mail.subject,
    textBody: body,
    attachmentPath
  });

  fs.writeFileSync(filePath, message, "utf8");
  return filePath;
}

async function sendReportEmail({ report, attachmentPath, config }) {
  const body = buildPlainTextReport(report);
  const recipients = [...config.mail.to, ...(config.mail.cc || [])];

  if (!recipients.length || config.noEmail) {
    return {
      transport: "disabled",
      message: "Email sending is disabled."
    };
  }

  if (!config.mail.host) {
    const outboxPath = saveOutboxMessage({
      outputDir: config.outputDir,
      mail: config.mail,
      attachmentPath,
      body
    });
    return {
      transport: "outbox",
      path: outboxPath
    };
  }

  return await smtpSend({
    mail: config.mail,
    attachmentPath,
    body
  });
}

module.exports = {
  sendReportEmail,
  buildMimeMessage,
  smtpSend,
  saveOutboxMessage
};
