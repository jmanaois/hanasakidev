// Emails a new store request to the store owner through Cloudflare Email Routing.
// The NOTIFY_EMAIL binding (wrangler.jsonc) may only send to its verified destination address.
import { EmailMessage } from 'cloudflare:email';

const FROM = 'store@hanasaki.dev';
const FROM_NAME = 'hanasaki store';
const ADMIN_URL = 'https://hanasaki.dev/store-admin';

const encoder = new TextEncoder();

function base64(text) {
  const bytes = encoder.encode(text);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary);
}

// RFC 2047 encoded word, so names and the "×" survive in the subject line.
const encodeHeader = text => /^[\x20-\x7e]*$/.test(text) ? text : `=?UTF-8?B?${base64(text)}?=`;
// Header values must never carry line breaks.
const oneLine = text => String(text ?? '').replace(/[\r\n]+/g, ' ').trim();

export async function notifyNewRequest(env, item, request) {
  if (!env.NOTIFY_EMAIL || !env.NOTIFY_TO) return;
  const contact = request.contactMethod === 'email'
    ? 'email'
    : `${request.contactMethod}: ${request.contactHandle}`;
  const lines = [
    `new request for ${item.name}`,
    '',
    `item:      ${item.name}${request.option ? ` — ${request.option}` : ''}`,
    `quantity:  ${request.quantity}`,
    `name:      ${request.name}`,
    `email:     ${request.email}`,
    `contact:   ${contact}`,
    `region:    ${request.region}`,
    `note:      ${request.note || '—'}`,
    '',
    item.stock != null ? `${request.remaining} of ${item.stock} left after this request.` : '',
    '',
    `manage requests: ${ADMIN_URL}`,
    'reply to this email to write to the buyer.',
  ];
  const body = base64(lines.join('\r\n')).replace(/.{1,76}/g, '$&\r\n');
  const domain = FROM.split('@')[1];
  const raw = [
    `From: ${FROM_NAME} <${FROM}>`,
    `To: <${env.NOTIFY_TO}>`,
    `Reply-To: ${encodeHeader(oneLine(request.name))} <${oneLine(request.email)}>`,
    `Subject: ${encodeHeader(oneLine(`new request: ${item.name} ×${request.quantity} from ${request.name}`))}`,
    `Date: ${new Date().toUTCString()}`,
    `Message-ID: <${crypto.randomUUID()}@${domain}>`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset=utf-8',
    'Content-Transfer-Encoding: base64',
    '',
    body,
  ].join('\r\n');
  await env.NOTIFY_EMAIL.send(new EmailMessage(FROM, env.NOTIFY_TO, raw));
}
