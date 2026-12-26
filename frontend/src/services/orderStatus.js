import { CheckCircleIcon, FaceSmileIcon, ShoppingBagIcon, XCircleIcon } from '@heroicons/vue/24/outline';

// Cómo se le cuenta al cliente el estado de su pedido, igual en el inicio, en la lista y en el detalle.
const messages = {
  pending: { title: 'Recibimos tu pedido', text: 'En breve lo confirmamos.', short: 'Recibido', icon: ShoppingBagIcon, tone: 'bg-primary-50 text-primary-900' },
  confirmed: { title: 'Lo estamos preparando', text: 'Te avisamos acá cuando esté listo.', short: 'En preparación', icon: ShoppingBagIcon, tone: 'bg-primary-50 text-primary-900' },
  ready: { title: '¡Ya podés venir a buscarlo!', text: 'Tu pedido está listo.', short: 'Listo para retirar', icon: CheckCircleIcon, tone: 'bg-green-700 text-white' },
  delivered: { title: '¡Gracias por tu compra!', text: 'El pedido ya fue entregado.', short: 'Entregado', icon: FaceSmileIcon, tone: 'bg-gray-50 text-gray-900' },
  cancelled: { title: 'Tu pedido fue cancelado', text: 'Si tenés dudas, consultá con la tienda.', short: 'Cancelado', icon: XCircleIcon, tone: 'bg-red-50 text-red-900' }
};

export const orderMessage = status => messages[status] ?? messages.pending;
