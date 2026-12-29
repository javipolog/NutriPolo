import { describe, it, expect } from 'vitest';
import { isPlanInForce, deliverPlan } from './planStatus';

describe('isPlanInForce', () => {
  it('needs to be active and not past its end', () => {
    expect(isPlanInForce({ estado: 'activo', fechaFin: '' }, '2026-10-20')).toBe(true);
    expect(isPlanInForce({ estado: 'activo', fechaFin: '2026-10-20' }, '2026-10-20')).toBe(true);
    expect(isPlanInForce({ estado: 'activo', fechaFin: '2026-10-19' }, '2026-10-20')).toBe(false);
    expect(isPlanInForce({ estado: 'borrador' }, '2026-10-20')).toBe(false);
  });
});

describe('deliverPlan', () => {
  const plans = [
    { id: 'old', clienteId: 'c1', estado: 'activo' },
    { id: 'sport', clienteId: 'c1', estado: 'activo', tipo: 'deportiva' },
    { id: 'other', clienteId: 'c2', estado: 'activo' },
    { id: 'new', clienteId: 'c1', estado: 'borrador' },
    { id: 'done', clienteId: 'c1', estado: 'completado' },
  ];

  it('activates a draft and closes the previous one of the same kind', () => {
    expect(deliverPlan(plans, 'new')).toEqual({ new: 'activo', old: 'completado' });
  });

  it('leaves a plan that is not a draft as it is', () => {
    expect(deliverPlan(plans, 'old')).toBeNull();
    expect(deliverPlan(plans, 'done')).toBeNull();
    expect(deliverPlan(plans, 'missing')).toBeNull();
  });

  it('a plan without client touches no other', () => {
    expect(deliverPlan([{ id: 'a', clienteId: '' }, { id: 'b', clienteId: '', estado: 'activo' }], 'a')).toEqual({ a: 'activo' });
  });
});
