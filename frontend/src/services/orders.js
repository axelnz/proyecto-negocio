// Reglas de los pedidos que comparten el inicio del panel y la pantalla de Pedidos.
const FINISHED = ['delivered', 'cancelled'];

export const isFinished = order => FINISHED.includes(order.status);

const minutesToPickup = order => order.pickup_at ? (new Date(order.pickup_at) - Date.now()) / 60000 : Infinity;
const toPrepare = order => ['pending', 'confirmed'].includes(order.status);

// Pasó la hora de retiro y todavía no está listo.
export const isLate = order => toPrepare(order) && minutesToPickup(order) < 0;
// Se retira en menos de 45 minutos: conviene prepararlo primero.
export const isSoon = order => toPrepare(order) && !isLate(order) && minutesToPickup(order) < 45;
// Ya está listo, pero el cliente no pasó a la hora que eligió.
export const isUncollected = order => order.status === 'ready' && minutesToPickup(order) < 0;
