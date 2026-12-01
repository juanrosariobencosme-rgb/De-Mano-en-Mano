import { Driver, Order, PublicDriver } from '../types';

export const MAX_ACTIVE_TRIPS_PER_DRIVER = 5;

export function countActiveDriverTrips(
  orders: Order[],
  driverPhone: string,
  excludeOrderId?: string
): number {
  const phone = driverPhone.trim();
  if (!phone) return 0;
  return orders.filter(
    (order) =>
      order.id !== excludeOrderId &&
      order.deliveryMethod === 'domicilio' &&
      order.status !== 'completado' &&
      order.status !== 'cancelado' &&
      order.tracking?.driverPhone === phone
  ).length;
}

export function toPublicDrivers(drivers?: Driver[]): PublicDriver[] {
  return (drivers || [])
    .filter((driver) => driver.name.trim() && driver.phone.trim())
    .map(({ id, name, phone, relationship }) => ({
      id,
      name,
      phone,
      relationship: relationship || 'producer',
    }));
}

export function isValidDominicanCedula(value: string): boolean {
  return value.replace(/\D/g, '').length === 11;
}
