// Avisa al celular cuando entra un pedido. La tienda llama a esta función con el identificador del pedido;
// la base confirma que exista, que sea reciente y que no se haya avisado antes (mont_claim_alert).
import { createClient } from '@aws-amplifygen3/backend-client-js';
import { fromNodeProviderChain } from '@aws-sdk/credential-providers';
import * as webpush from 'web-push';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const price = new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', trailingZeroDisplay: 'stripIfInteger' });
const pickup = new Intl.DateTimeFormat('es-AR', {
  weekday: 'long', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'America/Argentina/Buenos_Aires'
});

// Siempre la misma respuesta: quien llama no puede averiguar si un pedido existe.
const DONE = { statusCode: 204 };

export function requestIdFrom(event) {
  try {
    const raw = event.isBase64Encoded ? Buffer.from(event.body, 'base64').toString() : event.body;
    if (typeof raw !== 'string' || raw.length > 200) return null;
    const id = JSON.parse(raw)?.request_id;
    return typeof id === 'string' && UUID.test(id) ? id : null;
  } catch {
    return null;
  }
}

// Sin el nombre del cliente: el aviso se puede leer con el celular bloqueado.
export function messageFor(order) {
  const when = order.pickup_at ? ` · Retira ${pickup.format(new Date(order.pickup_at))}` : '';
  return { title: `Pedido nuevo #${order.id}`, body: `${price.format(order.total)}${when}`, tag: `pedido-${order.id}` };
}

export async function notify(order, send) {
  const payload = JSON.stringify(messageFor(order));
  const gone = [];
  await Promise.all(order.subscriptions.map(async subscription => {
    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        await send(subscription, payload);
        return;
      } catch (error) {
        if ([404, 410].includes(error.statusCode)) return void gone.push(subscription.endpoint);
        if (attempt === 2) console.error('No salió un aviso', error.statusCode ?? error.message);
      }
    }
  }));
  return gone;
}

let admin;

async function call(name, args) {
  admin ??= createClient(process.env.AMPLIFY_BACKEND_URL, { awsCredentialsProvider: fromNodeProviderChain() });
  const { data, error } = await admin.rpc(name, args);
  if (error) throw new Error(`${name}: ${error.code ?? ''} ${error.message}`);
  return data;
}

const sendPush = (subscription, payload) => webpush.sendNotification(subscription, payload, {
  vapidDetails: { subject: process.env.SITE_URL, publicKey: process.env.PUSH_PUBLIC_KEY, privateKey: process.env.PUSH_PRIVATE_KEY },
  TTL: 4 * 60 * 60, urgency: 'high', timeout: 5000
});

export const handler = async event => {
  const requestId = requestIdFrom(event);
  if (!requestId) return DONE;
  try {
    const order = await call('mont_claim_alert', { p_request: requestId });
    if (!order) return DONE;
    const gone = await notify(order, sendPush);
    if (gone.length) await call('mont_drop_alerts', { p_endpoints: gone });
  } catch (error) {
    console.error(error.message);
  }
  return DONE;
};
