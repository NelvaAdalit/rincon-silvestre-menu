// Datos del negocio. Si cambia el teléfono o el horario, se edita solo aquí
// (el horario visible también está escrito en index.html).
export const BUSINESS = Object.freeze({
  whatsapp: '59173418452',
  timeZone: 'America/La_Paz',
  openDays: [5, 6, 0], // viernes, sábado, domingo (0 = domingo)
  openTime: '11:30',
  closeTime: '15:30'
});

export const CATEGORIES = Object.freeze({
  cortes: 'Cortes Especiales',
  guarniciones: 'Guarniciones',
  bebidas: 'Bebidas'
});

export const CHANNELS = Object.freeze({
  mesa: 'Consumir en Mesa',
  llevar: 'Para Llevar / Recoger',
  delivery: 'Delivery a Domicilio'
});

export const LOW_STOCK = 5;
